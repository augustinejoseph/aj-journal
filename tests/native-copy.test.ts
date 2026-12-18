import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import { connectionReady } from "@/lib/native-page";

async function copyFixture(writeText?: (text: string) => Promise<void>) {
  const response = connectionReady("a".repeat(43), "b".repeat(43));
  const html = await response.text();
  const script = html.match(/<script>([\s\S]*?)<\/script>/)![1];
  let click!: () => Promise<void>;
  const copy = {
    disabled: false,
    textContent: "Copy code",
    setAttribute: vi.fn(),
    removeAttribute: vi.fn(),
    addEventListener: (_: string, handler: () => Promise<void>) => {
      click = handler;
    },
  };
  const code = { textContent: "a".repeat(43), focus: vi.fn() };
  const status = { textContent: "" };
  const selectNodeContents = vi.fn();
  const selection = { removeAllRanges: vi.fn(), addRange: vi.fn() };
  runInNewContext(script, {
    navigator: { clipboard: writeText ? { writeText } : undefined },
    document: {
      querySelector: (selector: string) =>
        (
          ({
            "[data-copy-code]": copy,
            "#authorization-code": code,
            "[data-copy-status]": status,
          }) as Record<string, unknown>
        )[selector],
      createRange: () => ({ selectNodeContents }),
      addEventListener: vi.fn(),
    },
    window: { addEventListener: vi.fn(), getSelection: () => selection },
  });
  return {
    response,
    html,
    script,
    click,
    copy,
    code,
    status,
    selectNodeContents,
    selection,
  };
}

it("copies only the displayed authorization code and announces success", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  const fixture = await copyFixture(writeText);
  await fixture.click();
  expect(writeText).toHaveBeenCalledExactlyOnceWith(fixture.code.textContent);
  expect(fixture.copy.textContent).toBe("Copied");
  expect(fixture.status.textContent).toBe(
    "Code copied. Paste it in the Android app.",
  );
  expect(fixture.copy.disabled).toBe(false);
  expect(fixture.response.headers.get("Cache-Control")).toBe(
    "private, no-store",
  );
  expect(fixture.response.headers.get("Referrer-Policy")).toBe("no-referrer");
  const hash = createHash("sha256").update(fixture.script).digest("base64");
  expect(fixture.response.headers.get("Content-Security-Policy")).toContain(
    `script-src 'sha256-${hash}'`,
  );
  expect(fixture.html).toContain('aria-controls="authorization-code"');
});

it.each(["missing", "denied"])(
  "keeps manual copy usable when clipboard access is %s",
  async (mode) => {
    const fixture = await copyFixture(
      mode === "denied"
        ? vi.fn().mockRejectedValue(new Error("denied"))
        : undefined,
    );
    await fixture.click();
    expect(fixture.copy.textContent).toBe("Copy code");
    expect(fixture.copy.disabled).toBe(false);
    expect(fixture.selectNodeContents).toHaveBeenCalledWith(fixture.code);
    expect(fixture.selection.addRange).toHaveBeenCalledOnce();
    expect(fixture.code.focus).toHaveBeenCalledOnce();
    expect(fixture.status.textContent).toContain("Clipboard unavailable");
  },
);

import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const form = vi.hoisted(() => ({ pending: false }));
vi.mock("react-dom", () => ({ useFormStatus: () => form }));
import { GoogleSignInButton } from "@/components/google-sign-in-button";
beforeEach(() => {
  form.pending = false;
});
it("disables Google sign-in and announces progress during the server action", () => {
  form.pending = true;
  const html = renderToStaticMarkup(<GoogleSignInButton configured />);
  expect(html).toContain('disabled=""');
  expect(html).toContain('aria-busy="true"');
  expect(html).toContain("Signing in…");
  expect(html).toContain("Opening Google sign-in…");
});
it("allows configured sign-in and retains the missing-configuration guard", () => {
  expect(renderToStaticMarkup(<GoogleSignInButton configured />)).not.toContain(
    'disabled=""',
  );
  expect(
    renderToStaticMarkup(<GoogleSignInButton configured={false} />),
  ).toContain('disabled=""');
});

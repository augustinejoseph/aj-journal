import { createHash } from "node:crypto";

const styles = `
:root{color-scheme:light dark;--paper:#faf8f3;--ink:#343b32;--muted:#666d60;--green:#52654a;--line:#e6e5da;--card:#f0f0e5;--button-ink:#fffdf8}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.6 Arial,Helvetica,sans-serif}main{width:min(100% - 40px,480px);margin:clamp(32px,10vh,96px) auto}.wordmark{font:22px Georgia,serif;margin-bottom:32px}section{border:1px solid var(--line);border-radius:12px;padding:28px}h1{font:normal 30px/1.2 Georgia,serif;margin:0 0 20px}p{margin:0 0 20px}.muted,small{color:var(--muted)}ul{margin:0 0 20px;padding-left:22px}li+li{margin-top:8px}.actions{display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:24px}button,.primary{display:inline-flex;justify-content:center;align-items:center;min-height:48px;padding:12px 20px;border:0;border-radius:7px;background:var(--green);color:var(--button-ink);font:inherit;text-decoration:none;cursor:pointer}.secondary{display:inline-flex;align-items:center;min-height:48px;padding:12px;color:var(--ink)}a:focus-visible,button:focus-visible,summary:focus-visible,code:focus-visible{outline:2px solid var(--green);outline-offset:4px}small{display:block;font-size:13px}details{margin-top:24px}summary{cursor:pointer;padding:8px 0}code{display:block;overflow-wrap:anywhere;background:var(--card);border:1px solid var(--line);border-radius:7px;padding:16px;margin:16px 0;font-size:15px;user-select:all}details p{font-size:14px;margin-top:12px}section>p:last-child{margin-bottom:0}
[hidden]{display:none!important}.spinner{display:none;width:18px;height:18px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:spin .8s linear infinite;flex-shrink:0}.is-pending .spinner{display:inline-block}button,.primary{gap:10px}button:disabled{cursor:wait;opacity:.8}.status{font-size:14px;color:var(--muted);margin:12px 0 0}.status:empty{display:none}@keyframes spin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.spinner{animation:none}}
@media(max-width:400px){section{padding:22px}.actions>*{width:100%}}
@media(prefers-color-scheme:dark){:root{--paper:#20241f;--ink:#e5e8df;--muted:#b3baab;--green:#bdcfa7;--line:#42493d;--card:#2b3128;--button-ink:#24301e}}
`;
const script = `
(() => {
  const form = document.querySelector('form[data-authorize]');
  const link = document.querySelector('[data-return]');
  const status = document.querySelector('[role="status"]');
  const copy = document.querySelector('[data-copy-code]');
  const code = document.querySelector('#authorization-code');
  const copyStatus = document.querySelector('[data-copy-status]');
  if (copy && code && copyStatus) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      if (copy.disabled) return;
      copy.disabled = true;
      copy.setAttribute('aria-busy', 'true');
      copy.textContent = 'Copying…';
      copyStatus.textContent = '';
      try {
        await navigator.clipboard.writeText(code.textContent);
        copy.textContent = 'Copied';
        copyStatus.textContent = 'Code copied. Paste it in the Android app.';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        if (selection) { selection.removeAllRanges(); selection.addRange(range); }
        code.focus();
        copy.textContent = 'Copy code';
        copyStatus.textContent = 'Clipboard unavailable. Select the code and use your browser’s Copy action.';
      } finally {
        copy.disabled = false;
        copy.removeAttribute('aria-busy');
      }
    });
  }
  let timer;
  function reset() {
    clearTimeout(timer);
    for (const control of [form && form.querySelector('button'), link]) {
      if (!control) continue;
      control.classList.remove('is-pending');
      control.removeAttribute('aria-busy');
      if (control.tagName === 'BUTTON') control.disabled = false;
      control.querySelector('[data-label]').textContent = control.dataset.idle;
    }
    if (form) form.removeAttribute('aria-busy');
    if (status) status.textContent = '';
  }
  if (form) form.addEventListener('submit', event => {
    if (form.getAttribute('aria-busy') === 'true') { event.preventDefault(); return; }
    form.setAttribute('aria-busy', 'true');
    const button = form.querySelector('button');
    button.disabled = true;
    button.setAttribute('aria-busy', 'true');
    button.classList.add('is-pending');
    button.querySelector('[data-label]').textContent = 'Authorizing…';
    if (status) status.textContent = 'Connecting your Android app…';
  });
  if (link) link.addEventListener('click', () => {
    reset();
    link.setAttribute('aria-busy', 'true');
    link.classList.add('is-pending');
    link.querySelector('[data-label]').textContent = 'Opening app…';
    if (status) status.textContent = 'Opening Journal on Android…';
    timer = setTimeout(() => {
      reset();
      if (status) status.textContent = 'If the app did not open, use the instructions below.';
      const details = document.querySelector('details');
      if (details) details.open = true;
    }, 6000);
  });
  window.addEventListener('pageshow', reset);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && link) reset(); });
})();
`;
const styleHash = createHash("sha256").update(styles).digest("base64");

const scriptHash = createHash("sha256").update(script).digest("base64");

// Callers supply static markup or strictly validated base64url codes/state only.
export function nativePage(
  title: string,
  body: string,
  status = 200,
  referrerPolicy = "no-referrer",
) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · AJ Journal</title><style>${styles}</style></head><body><main><header class="wordmark">AJ Journal</header><section aria-labelledby="title"><h1 id="title">${title}</h1>${body}</section></main><script>${script}</script></body></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Referrer-Policy": referrerPolicy,
        "Content-Security-Policy": `default-src 'none'; style-src 'sha256-${styleHash}'; script-src 'sha256-${scriptHash}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
      },
    },
  );
}

export function connectionReady(code: string, state: string) {
  return nativePage(
    "Return to Journal",
    `<p>Your Android connection is ready. Return to the app to finish signing in.</p><div class="actions"><a class="primary" data-return data-idle="Return to Android app" href="intent://journal/native/callback?code=${code}&amp;state=${state}#Intent;scheme=ajjournal;end"><span class="spinner" aria-hidden="true"></span><span data-label>Return to Android app</span></a></div><p class="status" role="status" aria-live="polite"></p><details><summary>App didn’t open?</summary><p>Check that the latest AJ Apps version is installed, then try the link again. Or open <strong>Having trouble signing in?</strong> in the app and paste this code:</p><code id="authorization-code" tabindex="0" aria-label="Single-use authorization code">${code}</code><button type="button" data-copy-code hidden aria-controls="authorization-code">Copy code</button><small data-copy-status role="status" aria-live="polite"></small><small>This code expires in five minutes. Keep it private.</small></details>`,
  );
}

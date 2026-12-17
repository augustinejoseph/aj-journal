"use client";

import { useFormStatus } from "react-dom";
import { LoaderCircle } from "lucide-react";

export function GoogleSignInButton({ configured }: { configured: boolean }) {
  const { pending } = useFormStatus();
  return (
    <>
      <button
        className="button primary"
        disabled={!configured || pending}
        aria-busy={pending}
      >
        {pending && (
          <LoaderCircle size={18} className="spin" aria-hidden="true" />
        )}
        {pending ? "Signing in…" : "Continue with Google"}
        {!pending && <span aria-hidden="true">↗</span>}
      </button>
      <span className="sr-only" role="status">
        {pending ? "Opening Google sign-in…" : ""}
      </span>
    </>
  );
}

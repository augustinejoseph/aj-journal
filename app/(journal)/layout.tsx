import { auth, signIn, signOut } from "@/auth";
import { allowed } from "@/lib/access";
import { GoogleSignInButton } from "@/components/google-sign-in-button";
import Diary from "@/components/diary";
export const dynamic = "force-dynamic";
export default async function JournalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const missingConfig = [
    ["AUTH_GOOGLE_ID", process.env.AUTH_GOOGLE_ID],
    ["AUTH_GOOGLE_SECRET", process.env.AUTH_GOOGLE_SECRET],
    ["AUTH_SECRET", process.env.AUTH_SECRET],
    ["ALLOWED_EMAIL", process.env.ALLOWED_EMAIL],
  ]
    .filter(([, value]) => !value?.trim())
    .map(([name]) => name);
  const configured = missingConfig.length === 0;
  const session = configured ? await auth() : null;
  if (!allowed(session?.user?.email, process.env.ALLOWED_EMAIL))
    return (
      <main className="login">
        <div className="wordmark">AJ Journal</div>
        <div className="login-card">
          <h1>AJ Journal</h1>
          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/" });
            }}
          >
            <GoogleSignInButton configured={configured} />
          </form>
          <small>
            {configured
              ? "Only your configured Google account can enter."
              : `Set ${missingConfig.join(", ")} in APP_CONFIG to open your private diary.`}
          </small>
        </div>
      </main>
    );
  return (
    <>
      <Diary
        email={session?.user?.email || ""}
        name={session?.user?.name}
        image={session?.user?.image}
        logout={async () => {
          "use server";
          await signOut({ redirectTo: "/" });
        }}
      />
      {children}
    </>
  );
}

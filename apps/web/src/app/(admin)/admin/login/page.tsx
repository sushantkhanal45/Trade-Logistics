import Image from "next/image";
import { LOGO_SRC } from "@/components/layout/Logo";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/dal";
import { site } from "@/config/site";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata = { title: "Sign in | Admin" };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Image src={LOGO_SRC} alt="" width={256} height={256} preload className="mb-5 size-20" />
        <p className="text-sm font-medium uppercase tracking-wider text-primary">Admin</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{site.name.en}</h1>
        <div className="mt-8 rounded-lg border border-border bg-card p-6">
          {/* The form is part of the static page, so it can be used at once; only the
              signed-in check below waits for the request. */}
          <LoginForm />
          <Suspense fallback={null}>
            <RedirectIfSignedIn />
          </Suspense>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Forgot your password? Ask whoever looks after the website to reset it.
        </p>
      </div>
    </main>
  );
}

async function RedirectIfSignedIn() {
  if (await getCurrentAdmin()) redirect("/admin");
  return null;
}

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth/dal";
import { site } from "@/config/site";
import { LoginForm } from "@/components/admin/LoginForm";

export const metadata = { title: "Sign in | Admin" };

export default function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-12">
      <div className="w-full max-w-sm">
        <p className="text-sm font-medium uppercase tracking-wider text-primary">Admin</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">{site.name.en}</h1>
        <div className="mt-8 rounded-lg border border-border bg-card p-6">
          {/* ?next= is request data, so the form streams in behind the static heading. */}
          <Suspense fallback={<LoginForm />}>
            <LoginFormWithNext searchParams={searchParams} />
          </Suspense>
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Staff accounts are created by the owner. Forgot your password? Ask the owner to reset it.
        </p>
      </div>
    </main>
  );
}

async function LoginFormWithNext({ searchParams }: Pick<PageProps<"/admin/login">, "searchParams">) {
  if (await getCurrentAdmin()) redirect("/admin");
  const { next } = await searchParams;
  return <LoginForm next={typeof next === "string" ? next : undefined} />;
}

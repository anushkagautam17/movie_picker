import { LoginForm } from "@/components/LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Movie Picker</h1>
      <p className="mt-2 mb-8 text-muted">This one&apos;s private. Enter the password.</p>
      <LoginForm />
    </main>
  );
}

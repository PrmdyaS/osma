import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { createAuthClient } from "better-auth/react";
import { useState } from "react";
import { Button } from "@/components/ui/button-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { getMe, needsSetup } from "@/functions/account";

const authClient = createAuthClient();

export const Route = createFileRoute("/login")({
  beforeLoad: async () => {
    if (await needsSetup()) {
      throw redirect({ to: "/setup" });
    }
    if (await getMe()) {
      throw redirect({ to: "/" });
    }
  },
  component: Login,
});

function Login() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const result = await authClient.signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setPending(false);
    if (result.error) {
      setError(result.error.message ?? "Sign in failed. Try again.");
      return;
    }
    await router.navigate({ to: "/" });
  };

  return (
    <main className="center">
      <form className="panel auth stack" method="post" onSubmit={submit}>
        <img alt="OSMA Osmanthus Tea" src="/osma-logo.jpg" />
        <h1>Sign in to POSPERAM</h1>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <TextField
          autoComplete="username"
          label="Email"
          name="email"
          required
          type="email"
        />
        <TextField
          autoComplete="current-password"
          label="Password"
          name="password"
          required
          type="password"
        />
        <Button loading={pending} size="lg" type="submit">
          Sign in
        </Button>
      </form>
    </main>
  );
}

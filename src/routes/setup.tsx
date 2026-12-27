import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { formValues, useAction } from "@/components/use-action";
import { NAME_HINT } from "@/domain/login";
import { needsSetup, setupOwner } from "@/functions/account";

export const Route = createFileRoute("/setup")({
  beforeLoad: async () => {
    if (!(await needsSetup())) {
      throw redirect({ to: "/login" });
    }
  },
  component: Setup,
});

function Setup() {
  const router = useRouter();
  const { run, pending, error } = useAction();

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const data = formValues(event);
    const done = await run(() =>
      setupOwner({
        data: {
          name: data.name,
          password: data.password,
          token: data.token,
        },
      })
    );
    if (done) {
      await router.navigate({ to: "/login" });
    }
  };

  return (
    <main className="center">
      <form className="panel auth stack" method="post" onSubmit={submit}>
        <img alt="OSMA Osmanthus Tea" src="/osma-logo.jpg" />
        <h1>Create the Owner account</h1>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <TextField
          autoComplete="username"
          hint={`You sign in with this. ${NAME_HINT}`}
          label="Your name"
          name="name"
          required
        />
        <TextField
          hint="At least 8 characters"
          label="Password"
          minLength={8}
          name="password"
          required
          type="password"
        />
        <TextField
          hint="The SETUP_TOKEN secret of this deployment"
          label="Setup token"
          name="token"
          required
          type="password"
        />
        <Button loading={pending} size="lg" type="submit">
          Create account
        </Button>
      </form>
    </main>
  );
}

import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { Button } from "@/components/ui/button-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { formValues, useAction } from "@/components/use-action";
import { CHANNEL_LABEL, CHANNELS } from "@/domain/types";
import {
  createCashier,
  listCashiers,
  resetCashierPassword,
  setCashierActive,
} from "@/functions/account";
import { saveCommission } from "@/functions/store";

export const Route = createFileRoute("/_app/team")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "owner") {
      throw redirect({ to: "/" });
    }
  },
  loader: () => listCashiers(),
  component: Team,
});
const app = getRouteApi("/_app");

function Team() {
  const cashiers = Route.useLoaderData();
  const { catalog } = app.useLoaderData();
  const { run, pending, error } = useAction();

  const add = async (event: React.FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const data = formValues(event);
    if (
      await run(() =>
        createCashier({
          data: { name: data.name, email: data.email, password: data.password },
        })
      )
    ) {
      form.reset();
    }
  };
  const reset = async (event: React.FormEvent<HTMLFormElement>, id: string) => {
    const form = event.currentTarget;
    const data = formValues(event);
    if (
      await run(() =>
        resetCashierPassword({ data: { id, password: data.password } })
      )
    ) {
      form.reset();
    }
  };
  const commission = async (event: React.FormEvent<HTMLFormElement>) => {
    const data = formValues(event);
    await run(() =>
      saveCommission({
        data: {
          booth: 0,
          gofood: Number(data.gofood),
          grabfood: Number(data.grabfood),
          shopeefood: Number(data.shopeefood),
        },
      })
    );
  };

  return (
    <>
      <h1>Team and settings</h1>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="panel stack">
        <h2>Cashier accounts</h2>
        <form className="row end" method="post" onSubmit={add}>
          <TextField label="Cashier name" name="name" required />
          <TextField label="Cashier email" name="email" required type="email" />
          <TextField
            label="Cashier password"
            minLength={8}
            name="password"
            required
            type="password"
          />
          <Button loading={pending} type="submit">
            Add cashier
          </Button>
        </form>
        {cashiers.length === 0 ? (
          <EmptyState bare title="No cashiers yet" />
        ) : (
          <div className="scroll">
            <table>
              <tbody>
                {cashiers.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.name}
                      <div className="muted">
                        {item.email}
                        {item.active ? "" : " · disabled"}
                      </div>
                    </td>
                    <td>
                      <form
                        className="row end"
                        method="post"
                        onSubmit={(event) => reset(event, item.id)}
                      >
                        <TextField
                          label={`New password for ${item.name}`}
                          minLength={8}
                          name="password"
                          required
                          type="password"
                        />
                        <Button type="submit" variant="secondary">
                          Set password
                        </Button>
                      </form>
                    </td>
                    <td>
                      <Button
                        onClick={() =>
                          run(() =>
                            setCashierActive({
                              data: { id: item.id, active: !item.active },
                            })
                          )
                        }
                        variant={item.active ? "destructive" : "secondary"}
                      >
                        {item.active ? "Disable" : "Enable"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className="panel stack">
        <h2>Delivery app commission</h2>
        <form className="row end" method="post" onSubmit={commission}>
          {CHANNELS.filter((channel) => channel !== "booth").map((channel) => (
            <TextField
              defaultValue={catalog.commission[channel]}
              key={channel}
              label={`${CHANNEL_LABEL[channel]} %`}
              max={100}
              min={0}
              name={channel}
              required
              step="any"
              type="number"
            />
          ))}
          <Button loading={pending} type="submit">
            Save commission
          </Button>
        </form>
      </section>
    </>
  );
}

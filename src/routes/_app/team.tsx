import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { createAuthClient } from "better-auth/react";
import { useState } from "react";
import { ownerOnly } from "@/components/owner-only";
import { Button } from "@/components/ui/button-clean";
import { Dialog } from "@/components/ui/dialog-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { formValues, useAction } from "@/components/use-action";
import { CHANNEL_LABEL, CHANNELS } from "@/domain/types";
import {
  createCashier,
  listCashiers,
  renameAccount,
  resetCashierPassword,
  setCashierActive,
} from "@/functions/account";
import { saveCommission } from "@/functions/store";

const authClient = createAuthClient();

export const Route = createFileRoute("/_app/team")({
  beforeLoad: ownerOnly,
  loader: () => listCashiers(),
  component: Team,
});
const app = getRouteApi("/_app");

interface Editing {
  id: string;
  name: string;
  self: boolean;
}

/** Edits a name and, when filled in, a password: a Cashier's, or the Owner's own. */
function AccountDialog({
  account,
  onClose,
}: {
  account: Editing;
  onClose: () => void;
}) {
  const { run, pending, error } = useAction();
  const [name, setName] = useState(account.name);
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const done = await run(async () => {
      if (name.trim() !== account.name) {
        await renameAccount({ data: { id: account.id, name } });
      }
      if (!password) {
        return;
      }
      if (!account.self) {
        await resetCashierPassword({ data: { id: account.id, password } });
        return;
      }
      const result = await authClient.changePassword({
        currentPassword: current,
        newPassword: password,
        revokeOtherSessions: true,
      });
      if (result.error) {
        throw new Error("The current password is wrong");
      }
    });
    if (done) {
      onClose();
    }
  };

  return (
    <Dialog
      onOpenChange={(next) => !next && onClose()}
      open
      title={account.self ? "My account" : `Edit ${account.name}`}
    >
      <form className="stack" method="post" onSubmit={save}>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <TextField
          label="Name"
          onChange={(event) => setName(event.target.value)}
          required
          value={name}
        />
        {account.self && (
          <TextField
            autoComplete="current-password"
            label="Current password"
            onChange={(event) => setCurrent(event.target.value)}
            required={Boolean(password)}
            type="password"
            value={current}
          />
        )}
        <TextField
          autoComplete="new-password"
          hint="Leave empty to keep it. At least 8 characters."
          label="New password"
          minLength={8}
          onChange={(event) => setPassword(event.target.value)}
          type="password"
          value={password}
        />
        <Button loading={pending} type="submit">
          Save account
        </Button>
      </form>
    </Dialog>
  );
}

function Team() {
  const cashiers = Route.useLoaderData();
  const { catalog, me } = app.useLoaderData();
  const { run, pending, error } = useAction();
  const [editing, setEditing] = useState<Editing | null>(null);

  const add = async (event: React.FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const data = formValues(event);
    if (
      await run(() =>
        createCashier({ data: { name: data.name, password: data.password } })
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
      <div className="head">
        <h1>Team and settings</h1>
        <Button
          onClick={() => setEditing({ id: me.id, name: me.name, self: true })}
          variant="secondary"
        >
          My account
        </Button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <section className="panel stack">
        <h2>Cashier accounts</h2>
        <form className="row end" method="post" onSubmit={add}>
          <TextField
            autoComplete="off"
            label="Cashier name"
            name="name"
            required
          />
          <TextField
            autoComplete="new-password"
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
                      {!item.active && <div className="muted">Disabled</div>}
                    </td>
                    <td>
                      <div className="row">
                        <Button
                          onClick={() =>
                            setEditing({
                              id: item.id,
                              name: item.name,
                              self: false,
                            })
                          }
                          size="sm"
                          variant="secondary"
                        >
                          Edit
                        </Button>
                        <Button
                          onClick={() =>
                            run(() =>
                              setCashierActive({
                                data: { id: item.id, active: !item.active },
                              })
                            )
                          }
                          size="sm"
                          variant={item.active ? "destructive" : "secondary"}
                        >
                          {item.active ? "Disable" : "Enable"}
                        </Button>
                      </div>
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
      {editing && (
        <AccountDialog account={editing} onClose={() => setEditing(null)} />
      )}
    </>
  );
}

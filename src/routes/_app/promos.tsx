import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { Badge } from "@/components/ui/badge-clean";
import { Button } from "@/components/ui/button-clean";
import { Checkbox } from "@/components/ui/checkbox-clean";
import { Dialog } from "@/components/ui/dialog-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { useAction } from "@/components/use-action";
import type { CupSize, Promo } from "@/domain/types";
import { SIZE_LABEL, SIZES } from "@/domain/types";
import { savePromo } from "@/functions/store";

export const Route = createFileRoute("/_app/promos")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "owner") {
      throw redirect({ to: "/" });
    }
  },
  component: Promos,
});
const app = getRouteApi("/_app");

function Promos() {
  const { catalog } = app.useLoaderData();
  const [promo, setPromo] = useState<Promo | null>(null);
  const { run, pending, error } = useAction();
  const nameOf = (id: string) =>
    catalog.products.find((item) => item.id === id)?.name ?? "";
  const [first] = catalog.products;

  return (
    <>
      <div className="head">
        <h1>Promos</h1>
        <Button
          disabled={!first}
          onClick={() =>
            first &&
            setPromo({
              id: crypto.randomUUID(),
              name: "",
              active: true,
              buyQty: 2,
              freeQty: 1,
              freeProductId: first.id,
              freeSize: "M",
              qualifyingProductIds: [],
            })
          }
        >
          Add promo
        </Button>
      </div>
      {catalog.promos.length === 0 ? (
        <EmptyState
          text="Create a Buy X Get Y offer. Add products first."
          title="No promos yet"
        />
      ) : (
        <div className="panel scroll">
          <table>
            <tbody>
              {catalog.promos.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.name} {!item.active && <Badge>Off</Badge>}
                  </td>
                  <td>
                    Buy {item.buyQty}, get {item.freeQty}{" "}
                    {nameOf(item.freeProductId)} ({item.freeSize}) free
                  </td>
                  <td>
                    <Button
                      onClick={() => setPromo(item)}
                      size="sm"
                      variant="secondary"
                    >
                      Edit
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {promo && (
        <Dialog
          onOpenChange={(next) => !next && setPromo(null)}
          open
          title="Buy X Get Y promo"
        >
          <form
            className="stack"
            method="post"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await run(() => savePromo({ data: promo }))) {
                setPromo(null);
              }
            }}
          >
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <TextField
              label="Name"
              onChange={(event) =>
                setPromo({ ...promo, name: event.target.value })
              }
              required
              value={promo.name}
            />
            <TextField
              label="Buy (X)"
              min={1}
              onChange={(event) =>
                setPromo({ ...promo, buyQty: Number(event.target.value) })
              }
              required
              type="number"
              value={promo.buyQty || ""}
            />
            <TextField
              label="Get free (Y)"
              min={1}
              onChange={(event) =>
                setPromo({ ...promo, freeQty: Number(event.target.value) })
              }
              required
              type="number"
              value={promo.freeQty || ""}
            />
            <label className="field">
              Free drink
              <select
                onChange={(event) =>
                  setPromo({ ...promo, freeProductId: event.target.value })
                }
                value={promo.freeProductId}
              >
                {catalog.products.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Free cup size
              <select
                onChange={(event) =>
                  setPromo({
                    ...promo,
                    freeSize: event.target.value as CupSize,
                  })
                }
                value={promo.freeSize}
              >
                {SIZES.map((size) => (
                  <option key={size} value={size}>
                    {SIZE_LABEL[size]}
                  </option>
                ))}
              </select>
            </label>
            <span className="muted">Drinks that count toward the purchase</span>
            {catalog.products.map((item) => (
              <Checkbox
                checked={promo.qualifyingProductIds.includes(item.id)}
                key={item.id}
                label={item.name}
                onChange={(event) =>
                  setPromo({
                    ...promo,
                    qualifyingProductIds: event.target.checked
                      ? [...promo.qualifyingProductIds, item.id]
                      : promo.qualifyingProductIds.filter(
                          (id) => id !== item.id
                        ),
                  })
                }
              />
            ))}
            <Checkbox
              checked={promo.active}
              label="Promo is on"
              onChange={(event) =>
                setPromo({ ...promo, active: event.target.checked })
              }
            />
            <Button loading={pending} type="submit">
              Save promo
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}

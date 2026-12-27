import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { Badge } from "@/components/ui/badge-clean";
import { Button } from "@/components/ui/button-clean";
import { Dialog } from "@/components/ui/dialog-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { formValues, useAction } from "@/components/use-action";
import { rupiah } from "@/domain/money";
import { formatTimestamp } from "@/domain/time";
import type { Ingredient } from "@/domain/types";
import {
  countStock,
  getMovements,
  restock,
  saveIngredient,
} from "@/functions/store";

export const Route = createFileRoute("/_app/stock")({
  loader: async ({ context }) =>
    context.me.role === "owner" ? await getMovements() : [],
  component: Stock,
});
const app = getRouteApi("/_app");

interface Mode {
  item: Ingredient | null;
  kind: "edit" | "restock" | "count";
}

function Stock() {
  const movements = Route.useLoaderData();
  const { me, catalog } = app.useLoaderData();
  const owner = me.role === "owner";
  const [mode, setMode] = useState<Mode | null>(null);
  const { run, pending, error } = useAction();
  const low = catalog.ingredients.filter(
    (item) => item.stock <= item.lowThreshold
  );

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const data = formValues(event);
    if (!mode) {
      return;
    }
    const id = mode.item?.id ?? crypto.randomUUID();
    const saved = await run(() => {
      if (mode.kind === "restock") {
        return restock({
          data: {
            ingredientId: id,
            quantity: Number(data.quantity),
            cost: Math.round(Number(data.cost)),
            note: data.note,
          },
        });
      }
      if (mode.kind === "count") {
        return countStock({
          data: {
            ingredientId: id,
            counted: Number(data.counted),
            note: data.note,
          },
        });
      }
      return saveIngredient({
        data: {
          id,
          name: data.name,
          unit: data.unit,
          lowThreshold: Number(data.lowThreshold),
        },
      });
    });
    if (saved) {
      setMode(null);
    }
  };

  const titles = {
    edit: mode?.item ? "Edit ingredient" : "New ingredient",
    restock: `Restock ${mode?.item?.name}`,
    count: `Count ${mode?.item?.name}`,
  };

  return (
    <>
      <div className="head">
        <h1>Stock</h1>
        {owner && (
          <Button onClick={() => setMode({ kind: "edit", item: null })}>
            Add ingredient
          </Button>
        )}
      </div>
      {low.length > 0 && (
        <p className="alert">
          Low stock: {low.map((item) => item.name).join(", ")}
        </p>
      )}
      {catalog.ingredients.length === 0 ? (
        <EmptyState
          text="Add cups, tea, milk and jellies to track stock."
          title="No ingredients yet"
        />
      ) : (
        <div className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>Ingredient</th>
                <th className="right">In stock</th>
                <th className="right">Alert at</th>
                {owner && (
                  <>
                    <th className="right">Cost per unit</th>
                    <th>Actions</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {catalog.ingredients.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.name}{" "}
                    {item.stock <= item.lowThreshold && (
                      <Badge tone="warning">Low</Badge>
                    )}
                  </td>
                  <td className="right">
                    {item.stock.toLocaleString("en-US")} {item.unit}
                  </td>
                  <td className="right">
                    {item.lowThreshold.toLocaleString("en-US")} {item.unit}
                  </td>
                  {owner && (
                    <>
                      <td className="right">
                        Rp{" "}
                        {item.unitCost.toLocaleString("en-US", {
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td>
                        <div className="row">
                          <Button
                            onClick={() => setMode({ kind: "restock", item })}
                            size="sm"
                          >
                            Restock
                          </Button>
                          <Button
                            onClick={() => setMode({ kind: "count", item })}
                            size="sm"
                            variant="secondary"
                          >
                            Count
                          </Button>
                          <Button
                            onClick={() => setMode({ kind: "edit", item })}
                            size="sm"
                            variant="ghost"
                          >
                            Edit
                          </Button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {movements.length > 0 && (
        <section className="panel scroll">
          <h2>Latest stock movements</h2>
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Ingredient</th>
                <th>Type</th>
                <th className="right">Change</th>
                <th className="right">Cost</th>
                <th>By</th>
                <th>Note</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((item) => (
                <tr key={item.id}>
                  <td className="num">{formatTimestamp(item.createdAt)}</td>
                  <td>{item.ingredient}</td>
                  <td>{item.kind}</td>
                  <td className="right">
                    {item.quantity > 0 ? "+" : ""}
                    {item.quantity.toLocaleString("en-US")} {item.unit}
                  </td>
                  <td className="right">
                    {item.cost === null ? "" : rupiah(item.cost)}
                  </td>
                  <td>{item.actor}</td>
                  <td>{item.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
      {mode && (
        <Dialog
          onOpenChange={(next) => !next && setMode(null)}
          open
          title={titles[mode.kind]}
        >
          <form className="stack" method="post" onSubmit={submit}>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {mode.kind === "edit" && (
              <>
                <TextField
                  defaultValue={mode.item?.name}
                  label="Name"
                  name="name"
                  required
                />
                <TextField
                  defaultValue={mode.item?.unit}
                  label="Unit"
                  name="unit"
                  placeholder="pcs, ml, g"
                  required
                />
                <TextField
                  defaultValue={mode.item?.lowThreshold ?? 0}
                  label="Alert when at or below"
                  min={0}
                  name="lowThreshold"
                  required
                  step="any"
                  type="number"
                />
              </>
            )}
            {mode.kind === "restock" && (
              <>
                <TextField
                  label={`Quantity bought (${mode.item?.unit})`}
                  min={0.01}
                  name="quantity"
                  required
                  step="any"
                  type="number"
                />
                <TextField
                  label="Total price paid"
                  min={0}
                  name="cost"
                  prefix="Rp"
                  required
                  type="number"
                />
                <TextField label="Note" name="note" />
              </>
            )}
            {mode.kind === "count" && (
              <>
                <TextField
                  label={`Counted stock (${mode.item?.unit})`}
                  min={0}
                  name="counted"
                  required
                  step="any"
                  type="number"
                />
                <TextField label="Note" name="note" />
              </>
            )}
            <Button loading={pending} type="submit">
              Save
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}

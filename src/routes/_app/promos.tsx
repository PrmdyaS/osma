import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { ownerOnly } from "@/components/owner-only";
import { Badge } from "@/components/ui/badge-clean";
import { Button } from "@/components/ui/button-clean";
import { Checkbox } from "@/components/ui/checkbox-clean";
import { Dialog } from "@/components/ui/dialog-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { useAction } from "@/components/use-action";
import { describePromo } from "@/domain/promo";
import type { CupSize, Product, Promo } from "@/domain/types";
import { SIZE_LABEL, SIZES } from "@/domain/types";
import { deleteEntry, savePromo } from "@/functions/store";

export const Route = createFileRoute("/_app/promos")({
  beforeLoad: ownerOnly,
  component: Promos,
});
const app = getRouteApi("/_app");

const newPromo = (products: Product[]): Promo => ({
  id: crypto.randomUUID(),
  name: "",
  active: true,
  type: "discount",
  discountType: "percent",
  discountValue: 0,
  buyQty: 2,
  freeQty: 1,
  freeProductId: products[0]?.id ?? "",
  freeSize: "M",
  qualifyingProductIds: [],
});

/** Forgets drinks that were deleted since the promo was saved. */
const editable = (promo: Promo, products: Product[]): Promo => {
  const exists = (id: string) => products.some((item) => item.id === id);
  return {
    ...promo,
    freeProductId: exists(promo.freeProductId)
      ? promo.freeProductId
      : (products[0]?.id ?? ""),
    qualifyingProductIds: promo.qualifyingProductIds.filter(exists),
  };
};

/** Only the fields of the chosen type are sent; the rest are blanked. */
const cleaned = (promo: Promo): Promo =>
  promo.type === "discount"
    ? {
        ...promo,
        buyQty: 0,
        freeQty: 0,
        freeProductId: "",
        qualifyingProductIds: [],
      }
    : { ...promo, discountValue: 0 };

function Promos() {
  const { catalog } = app.useLoaderData();
  const [promo, setPromo] = useState<Promo | null>(null);
  const { run, pending, error } = useAction();
  const { products } = catalog;

  return (
    <>
      <div className="head">
        <h1>Promos</h1>
        <Button onClick={() => setPromo(newPromo(products))}>Add promo</Button>
      </div>
      {error && !promo && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {catalog.promos.length === 0 ? (
        <EmptyState
          text="Create a discount or a Buy X Get Y offer."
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
                    <div className="muted">
                      {item.type === "discount" ? "Discount" : "Buy X Get Y"}
                    </div>
                  </td>
                  <td>{describePromo(item, products)}</td>
                  <td>
                    <div className="row">
                      <Button
                        onClick={() => setPromo(editable(item, products))}
                        size="sm"
                        variant="secondary"
                      >
                        Edit
                      </Button>
                      <ConfirmButton
                        label="Delete"
                        onConfirm={() =>
                          run(() =>
                            deleteEntry({
                              data: { kind: "promo", id: item.id },
                            })
                          )
                        }
                      />
                    </div>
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
          title="Promo"
        >
          <form
            className="stack"
            method="post"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await run(() => savePromo({ data: cleaned(promo) }))) {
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
            <label className="field">
              Promo type
              <select
                onChange={(event) =>
                  setPromo({
                    ...promo,
                    type: event.target.value as Promo["type"],
                  })
                }
                value={promo.type}
              >
                <option value="discount">Discount</option>
                <option value="bxgy">Buy X Get Y</option>
              </select>
            </label>
            {promo.type === "discount" ? (
              <>
                <label className="field">
                  Discount in
                  <select
                    onChange={(event) =>
                      setPromo({
                        ...promo,
                        discountType: event.target
                          .value as Promo["discountType"],
                      })
                    }
                    value={promo.discountType}
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="amount">Rupiah (Rp)</option>
                  </select>
                </label>
                <TextField
                  hint="Taken off the whole order"
                  label="Discount value"
                  max={promo.discountType === "percent" ? 100 : undefined}
                  min={1}
                  onChange={(event) =>
                    setPromo({
                      ...promo,
                      discountValue: Math.round(Number(event.target.value)),
                    })
                  }
                  required
                  type="number"
                  value={promo.discountValue || ""}
                />
              </>
            ) : products.length === 0 ? (
              <p className="alert">Add products on the Menu page first.</p>
            ) : (
              <>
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
                    {products.map((item) => (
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
                <span className="muted">
                  Drinks that count toward the purchase
                </span>
                {products.map((item) => (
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
              </>
            )}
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

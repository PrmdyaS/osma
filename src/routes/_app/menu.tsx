import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { ownerOnly } from "@/components/owner-only";
import { CogsField, PriceFields } from "@/components/price-fields";
import { Badge } from "@/components/ui/badge-clean";
import { Button } from "@/components/ui/button-clean";
import { Checkbox } from "@/components/ui/checkbox-clean";
import { Dialog } from "@/components/ui/dialog-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { useAction } from "@/components/use-action";
import { rupiah } from "@/domain/money";
import type { Addon, Product } from "@/domain/types";
import { SIZE_LABEL, SIZES } from "@/domain/types";
import { deleteEntry, saveAddon, saveProduct } from "@/functions/store";

export const Route = createFileRoute("/_app/menu")({
  beforeLoad: ownerOnly,
  component: Menu,
});
const app = getRouteApi("/_app");

const newSize = () => ({ prices: { booth: 0 }, cogs: Number.NaN });
const margin = (price: number, cogs: number) => (
  <div className="muted">
    COGS {rupiah(cogs)} · Margin {rupiah(price - cogs)}
  </div>
);

function Menu() {
  const { catalog } = app.useLoaderData();
  const [product, setProduct] = useState<Product | null>(null);
  const [addon, setAddon] = useState<Addon | null>(null);
  const { run, pending, error } = useAction();
  const noCogs = catalog.products.some(
    (item) => item.active && SIZES.some((size) => item.sizes[size]?.cogs === 0)
  );

  return (
    <>
      <div className="head">
        <h1>Menu</h1>
        <div className="row">
          <Button
            onClick={() =>
              setAddon({
                id: crypto.randomUUID(),
                name: "",
                active: true,
                prices: { booth: 0 },
                cogs: Number.NaN,
              })
            }
            variant="secondary"
          >
            Add add-on
          </Button>
          <Button
            onClick={() =>
              setProduct({
                id: crypto.randomUUID(),
                name: "",
                category: "",
                active: true,
                sizes: { M: newSize() },
              })
            }
          >
            Add product
          </Button>
        </div>
      </div>
      {noCogs && (
        <p className="alert">
          Some drinks have a COGS of Rp 0, so net profit looks higher than it
          is.
        </p>
      )}
      {error && !(product || addon) && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <div className="two">
        <section className="panel scroll">
          <h2>Products</h2>
          {catalog.products.length === 0 ? (
            <EmptyState bare title="No products yet" />
          ) : (
            <table>
              <tbody>
                {catalog.products.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.name} {!item.active && <Badge>Hidden</Badge>}
                      <div className="muted">{item.category}</div>
                    </td>
                    <td>
                      {SIZES.map((size) => {
                        const config = item.sizes[size];
                        return (
                          config && (
                            <div key={size}>
                              {size} {rupiah(config.prices.booth)}
                              {margin(config.prices.booth, config.cogs)}
                            </div>
                          )
                        );
                      })}
                    </td>
                    <td>
                      <div className="row">
                        <Button
                          onClick={() => setProduct(item)}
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
                                data: { kind: "product", id: item.id },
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
          )}
        </section>
        <section className="panel scroll">
          <h2>Add-ons</h2>
          {catalog.addons.length === 0 ? (
            <EmptyState bare title="No add-ons yet" />
          ) : (
            <table>
              <tbody>
                {catalog.addons.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.name} {!item.active && <Badge>Hidden</Badge>}
                    </td>
                    <td>
                      {rupiah(item.prices.booth)}
                      {margin(item.prices.booth, item.cogs)}
                    </td>
                    <td>
                      <div className="row">
                        <Button
                          onClick={() => setAddon(item)}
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
                                data: { kind: "addon", id: item.id },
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
          )}
        </section>
      </div>

      {product && (
        <Dialog
          onOpenChange={(next) => !next && setProduct(null)}
          open
          size="lg"
          title="Product"
        >
          <form
            className="stack"
            method="post"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await run(() => saveProduct({ data: product }))) {
                setProduct(null);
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
                setProduct({ ...product, name: event.target.value })
              }
              required
              value={product.name}
            />
            <TextField
              label="Series"
              onChange={(event) =>
                setProduct({ ...product, category: event.target.value })
              }
              placeholder="Jasmine Series"
              required
              value={product.category}
            />
            <Checkbox
              checked={product.active}
              label="Show on the cashier page"
              onChange={(event) =>
                setProduct({ ...product, active: event.target.checked })
              }
            />
            {SIZES.map((size) => {
              const config = product.sizes[size];
              const set = (next: Product["sizes"]["M"]) =>
                setProduct({
                  ...product,
                  sizes: { ...product.sizes, [size]: next },
                });
              return (
                <fieldset className="panel stack" key={size}>
                  <Checkbox
                    checked={Boolean(config)}
                    label={`${SIZE_LABEL[size]} cup`}
                    onChange={(event) =>
                      set(event.target.checked ? newSize() : undefined)
                    }
                  />
                  {config && (
                    <>
                      <PriceFields
                        label={SIZE_LABEL[size]}
                        onChange={(prices) => set({ ...config, prices })}
                        value={config.prices}
                      />
                      <CogsField
                        label={SIZE_LABEL[size]}
                        onChange={(cogs) => set({ ...config, cogs })}
                        value={config.cogs}
                      />
                    </>
                  )}
                </fieldset>
              );
            })}
            <Button loading={pending} type="submit">
              Save product
            </Button>
          </form>
        </Dialog>
      )}

      {addon && (
        <Dialog
          onOpenChange={(next) => !next && setAddon(null)}
          open
          size="lg"
          title="Add-on"
        >
          <form
            className="stack"
            method="post"
            onSubmit={async (event) => {
              event.preventDefault();
              if (await run(() => saveAddon({ data: addon }))) {
                setAddon(null);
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
                setAddon({ ...addon, name: event.target.value })
              }
              required
              value={addon.name}
            />
            <Checkbox
              checked={addon.active}
              label="Offer on the cashier page"
              onChange={(event) =>
                setAddon({ ...addon, active: event.target.checked })
              }
            />
            <PriceFields
              label="Add-on"
              onChange={(prices) => setAddon({ ...addon, prices })}
              value={addon.prices}
            />
            <CogsField
              label="Add-on"
              onChange={(cogs) => setAddon({ ...addon, cogs })}
              value={addon.cogs}
            />
            <Button loading={pending} type="submit">
              Save add-on
            </Button>
          </form>
        </Dialog>
      )}
    </>
  );
}

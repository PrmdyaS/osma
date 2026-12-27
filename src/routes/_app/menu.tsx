import { createFileRoute, getRouteApi, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { PriceFields, RecipeEditor } from "@/components/fields";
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
import { saveAddon, saveProduct } from "@/functions/store";

export const Route = createFileRoute("/_app/menu")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "owner") {
      throw redirect({ to: "/" });
    }
  },
  component: Menu,
});
const app = getRouteApi("/_app");

function Menu() {
  const { catalog } = app.useLoaderData();
  const [product, setProduct] = useState<Product | null>(null);
  const [addon, setAddon] = useState<Addon | null>(null);
  const { run, pending, error } = useAction();
  const noRecipe = catalog.products.some(
    (item) =>
      item.active && SIZES.some((size) => item.sizes[size]?.recipe.length === 0)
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
                recipe: [],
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
                sizes: { M: { prices: { booth: 0 }, recipe: [] } },
              })
            }
          >
            Add product
          </Button>
        </div>
      </div>
      {noRecipe && (
        <p className="alert">
          Some drinks have no recipe, so their stock and ingredient cost are not
          tracked.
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
                      {SIZES.map(
                        (size) =>
                          item.sizes[size] && (
                            <div key={size}>
                              {size} {rupiah(item.sizes[size]!.prices.booth)}
                            </div>
                          )
                      )}
                    </td>
                    <td>
                      <Button
                        onClick={() => setProduct(item)}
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
                    <td>{rupiah(item.prices.booth)}</td>
                    <td>
                      <Button
                        onClick={() => setAddon(item)}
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
                      set(
                        event.target.checked
                          ? { prices: { booth: 0 }, recipe: [] }
                          : undefined
                      )
                    }
                  />
                  {config && (
                    <>
                      <PriceFields
                        label={SIZE_LABEL[size]}
                        onChange={(prices) => set({ ...config, prices })}
                        value={config.prices}
                      />
                      <RecipeEditor
                        ingredients={catalog.ingredients}
                        label={SIZE_LABEL[size]}
                        onChange={(recipe) => set({ ...config, recipe })}
                        recipe={config.recipe}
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
              label="Offer this add-on"
              onChange={(event) =>
                setAddon({ ...addon, active: event.target.checked })
              }
            />
            <PriceFields
              label="Add-on"
              onChange={(prices) => setAddon({ ...addon, prices })}
              value={addon.prices}
            />
            <RecipeEditor
              ingredients={catalog.ingredients}
              label="Add-on"
              onChange={(recipe) => setAddon({ ...addon, recipe })}
              recipe={addon.recipe}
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

import { createFileRoute, getRouteApi } from "@tanstack/react-router";
import { useState } from "react";
import { CupArt, flavourOf } from "@/components/cup-art";
import { Receipt } from "@/components/receipt";
import { Button } from "@/components/ui/button-clean";
import { Checkbox } from "@/components/ui/checkbox-clean";
import { Dialog } from "@/components/ui/dialog-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { useAction } from "@/components/use-action";
import { rupiah } from "@/domain/money";
import { priceFor, priceSale } from "@/domain/pricing";
import { describePromo } from "@/domain/promo";
import { formatTimestamp } from "@/domain/time";
import type { CartLine, Channel, CupSize, Product } from "@/domain/types";
import {
  CHANNEL_LABEL,
  CHANNELS,
  ICE_LEVELS,
  SIZE_LABEL,
  SIZES,
  SUGAR_LEVELS,
} from "@/domain/types";
import { submitSale } from "@/functions/store";
import type { SaleRecord } from "@/server/sales";

export const Route = createFileRoute("/_app/")({ component: Cashier });
const app = getRouteApi("/_app");

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  onChange: (value: T) => void;
  options: { label: string; value: T }[];
  value: T;
}) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="muted">{label}</legend>
      <div className="choice">
        {options.map((option) => (
          <button
            aria-pressed={option.value === value}
            key={option.value}
            onClick={() => onChange(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function Cashier() {
  const { catalog } = app.useLoaderData();
  const [channel, setChannel] = useState<Channel>("booth");
  const [payment, setPayment] = useState<"cash" | "qris">("cash");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [draft, setDraft] = useState<CartLine | null>(null);
  const [promoId, setPromoId] = useState<string | null>(null);
  const [cash, setCash] = useState("");
  const [orderId, setOrderId] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [done, setDone] = useState<SaleRecord | null>(null);
  const [last, setLast] = useState<SaleRecord | null>(null);
  const { run, pending, error } = useAction();

  const products = catalog.products.filter((item) => item.active);
  // A free-drink promo whose drink was deleted can no longer be offered
  const promos = catalog.promos.filter(
    (item) =>
      item.active &&
      (item.type === "discount" ||
        catalog.products.some((product) => product.id === item.freeProductId))
  );
  const addons = catalog.addons.filter((item) => item.active);
  const categories = [...new Set(products.map((item) => item.category))];

  // Lines for a drink or add-on the Owner has since switched off are dropped instead of crashing the page
  const sellable = cart.filter((line) =>
    products.some((item) => item.id === line.productId && item.sizes[line.size])
  );
  const priced =
    sellable.length > 0
      ? priceSale(
          catalog,
          sellable,
          channel,
          promos.some((item) => item.id === promoId) ? promoId : null
        )
      : null;
  const total = priced?.total ?? 0;
  const received = Number(cash || 0);
  const needsCash = channel === "booth" && payment === "cash";

  // A new order id whenever the order changes; a retry of the same order keeps it
  const edit = (next: CartLine[]) => {
    setCart(next);
    setOrderId("");
  };

  const open = (product: Product) => {
    const size = SIZES.find((item) => product.sizes[item]) as CupSize;
    setDraft({
      productId: product.id,
      size,
      quantity: 1,
      addonIds: [],
      sugar: "100%",
      ice: "Normal ice",
    });
  };

  const charge = async () => {
    const id = orderId || crypto.randomUUID();
    setOrderId(id);
    await run(async () => {
      const result = await submitSale({
        data: {
          id,
          channel,
          payment: channel === "booth" ? payment : "platform",
          promoId,
          cashReceived: needsCash ? received : null,
          cart: sellable as never,
        },
      });
      setReviewing(false);
      setDone(result);
      setLast(result);
      setCart([]);
      setPromoId(null);
      setCash("");
      setOrderId("");
    });
  };

  const draftProduct = products.find((item) => item.id === draft?.productId);
  const promo = promos.find((item) => item.id === promoId);

  return (
    <>
      <div className="head">
        <div className="row">
          <h1>Cashier</h1>
          {last && (
            <Button onClick={() => setDone(last)} size="sm" variant="secondary">
              Last receipt
            </Button>
          )}
        </div>
        <Choice
          label="Order channel"
          onChange={(next) => {
            setChannel(next);
            setOrderId("");
          }}
          options={CHANNELS.map((value) => ({
            value,
            label: CHANNEL_LABEL[value],
          }))}
          value={channel}
        />
      </div>
      <div className="pos">
        <div className="stack">
          {products.length === 0 && (
            <EmptyState
              text="The Owner can add drinks on the Menu page."
              title="No products yet"
            />
          )}
          {categories.map((category) => (
            <section className="stack" key={category}>
              <h2>{category}</h2>
              <div className="grid">
                {products
                  .filter((item) => item.category === category)
                  .map((product) => (
                    <button
                      className="tile"
                      key={product.id}
                      onClick={() => open(product)}
                      type="button"
                    >
                      <span
                        className="tile-art"
                        style={
                          {
                            "--tea": flavourOf(`${product.name} ${category}`),
                          } as React.CSSProperties
                        }
                      >
                        <CupArt
                          colour={flavourOf(`${product.name} ${category}`)}
                        />
                      </span>
                      <strong>{product.name}</strong>
                      <span className="tile-price">
                        {SIZES.flatMap((size) => {
                          const config = product.sizes[size];
                          return config
                            ? [
                                `${size} ${rupiah(priceFor(config.prices, channel))}`,
                              ]
                            : [];
                        }).join(" · ")}
                      </span>
                    </button>
                  ))}
              </div>
            </section>
          ))}
        </div>

        <aside
          aria-label="Current order"
          className="panel order stack"
          id="order"
        >
          <div className="head">
            <h2>Current order</h2>
            {priced && (
              <Button
                onClick={() => {
                  edit([]);
                  setPromoId(null);
                  setCash("");
                }}
                size="sm"
                variant="ghost"
              >
                Clear order
              </Button>
            )}
          </div>
          {!priced && (
            <div className="order-empty">
              <CupArt colour="#f6ac3d" />
              <p className="muted">Tap a drink to add it.</p>
            </div>
          )}
          {priced?.lines.map((line, index) => (
            <div className="line" key={index}>
              <div>
                <strong>
                  {line.productName} ({line.size})
                </strong>
                <div className="muted">
                  {[...line.addonNames, `${line.sugar} sugar`, line.ice].join(
                    " · "
                  )}
                </div>
                <div className="row">
                  <button
                    aria-label={`One less ${line.productName}`}
                    className="qty"
                    onClick={() =>
                      edit(
                        sellable.flatMap((item, i) =>
                          i === index
                            ? item.quantity > 1
                              ? [{ ...item, quantity: item.quantity - 1 }]
                              : []
                            : [item]
                        )
                      )
                    }
                    type="button"
                  >
                    −
                  </button>
                  <span className="num">{line.quantity}</span>
                  <button
                    aria-label={`One more ${line.productName}`}
                    className="qty"
                    onClick={() =>
                      edit(
                        sellable.map((item, i) =>
                          i === index
                            ? { ...item, quantity: item.quantity + 1 }
                            : item
                        )
                      )
                    }
                    type="button"
                  >
                    +
                  </button>
                </div>
              </div>
              <span className="num">{rupiah(line.total)}</span>
            </div>
          ))}

          {promos.length > 0 && (
            <fieldset
              className="stack"
              style={{ border: 0, padding: 0, margin: 0 }}
            >
              <legend className="muted">Promo</legend>
              {promos.map((item) => (
                <Checkbox
                  checked={promoId === item.id}
                  description={describePromo(item, catalog.products)}
                  key={item.id}
                  label={item.name}
                  onChange={(event) => {
                    setPromoId(event.target.checked ? item.id : null);
                    setOrderId("");
                  }}
                  variant="card"
                />
              ))}
            </fieldset>
          )}
          {promo?.type === "bxgy" && priced && priced.freeUnits === 0 && (
            <p className="alert">
              Not applied yet. Add the required drinks and the free drink to the
              order.
            </p>
          )}

          {priced && priced.discount > 0 && (
            <div className="total">
              <span>Discount</span>
              <span className="num">-{rupiah(priced.discount)}</span>
            </div>
          )}
          <div className="total">
            <span>Total</span>
            <span className="big" data-testid="total">
              {rupiah(total)}
            </span>
          </div>

          {channel === "booth" ? (
            <Choice
              label="Payment"
              onChange={(next) => {
                setPayment(next);
                setOrderId("");
              }}
              options={[
                { value: "cash", label: "Cash" },
                { value: "qris", label: "QRIS" },
              ]}
              value={payment}
            />
          ) : (
            <p className="muted">Paid through {CHANNEL_LABEL[channel]}.</p>
          )}
          {needsCash && (
            <>
              <TextField
                inputMode="numeric"
                label="Cash received"
                onChange={(event) => {
                  setCash(event.target.value);
                  setOrderId("");
                }}
                prefix="Rp"
                type="number"
                value={cash}
              />
              <div className="choice">
                <button onClick={() => setCash(String(total))} type="button">
                  Exact
                </button>
                {[20_000, 50_000, 100_000].map((value) => (
                  <button
                    key={value}
                    onClick={() => setCash(String(value))}
                    type="button"
                  >
                    {rupiah(value)}
                  </button>
                ))}
              </div>
              {received >= total && total > 0 && (
                <div className="total">
                  <span>Change</span>
                  <strong className="num">{rupiah(received - total)}</strong>
                </div>
              )}
            </>
          )}
          <Button
            disabled={!priced || (needsCash && received < total)}
            onClick={() => setReviewing(true)}
            size="lg"
          >
            Complete sale
          </Button>
        </aside>
      </div>

      {priced && (
        <a className="view-order" href="#order">
          <span>
            View order · {priced.cups} {priced.cups === 1 ? "cup" : "cups"}
          </span>
          <span>{rupiah(total)}</span>
        </a>
      )}

      {reviewing && priced && (
        <Dialog
          description={`${CHANNEL_LABEL[channel]} · ${channel === "booth" ? (payment === "cash" ? "Cash" : "QRIS") : "Paid through the app"}`}
          footer={
            <>
              <Button onClick={() => setReviewing(false)} variant="secondary">
                Back
              </Button>
              <Button loading={pending} onClick={charge}>
                Confirm sale
              </Button>
            </>
          }
          onOpenChange={(next) => !next && setReviewing(false)}
          open
          title="Confirm order"
        >
          <div className="summary" data-testid="summary">
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {priced.lines.map((line, index) => (
              <div className="line" key={index}>
                <div>
                  <strong>
                    {line.quantity} x {line.productName} ({line.size})
                  </strong>
                  <div className="muted">
                    {[...line.addonNames, `${line.sugar} sugar`, line.ice].join(
                      " · "
                    )}
                  </div>
                </div>
                <span className="num">
                  {rupiah(line.unitPrice * line.quantity)}
                </span>
              </div>
            ))}
            {priced.discount > 0 && (
              <>
                <div className="total">
                  <span>Subtotal</span>
                  <span className="num">{rupiah(priced.subtotal)}</span>
                </div>
                <div className="total">
                  <span>{priced.promoName}</span>
                  <span className="num">-{rupiah(priced.discount)}</span>
                </div>
              </>
            )}
            <div className="total">
              <span>
                Total ({priced.cups} {priced.cups === 1 ? "cup" : "cups"})
              </span>
              <span className="big">{rupiah(total)}</span>
            </div>
            {needsCash && (
              <>
                <div className="total">
                  <span>Cash received</span>
                  <span className="num">{rupiah(received)}</span>
                </div>
                <div className="total">
                  <span>Change</span>
                  <strong className="num">{rupiah(received - total)}</strong>
                </div>
              </>
            )}
          </div>
        </Dialog>
      )}

      {draft && draftProduct && (
        <Dialog
          footer={
            <Button
              onClick={() => {
                edit([...sellable, draft]);
                setDraft(null);
              }}
            >
              Add to order
            </Button>
          }
          onOpenChange={(next) => !next && setDraft(null)}
          open
          title={draftProduct.name}
        >
          <div className="stack">
            <Choice
              label="Cup size"
              onChange={(size) => setDraft({ ...draft, size })}
              options={SIZES.filter((size) => draftProduct.sizes[size]).map(
                (size) => ({
                  value: size,
                  label: `${SIZE_LABEL[size]} ${rupiah(priceFor(draftProduct.sizes[size]!.prices, channel))}`,
                })
              )}
              value={draft.size}
            />
            {addons.length > 0 && <span className="muted">Add-ons</span>}
            {addons.map((addon) => (
              <Checkbox
                checked={draft.addonIds.includes(addon.id)}
                key={addon.id}
                label={`${addon.name} +${rupiah(priceFor(addon.prices, channel))}`}
                onChange={(event) =>
                  setDraft({
                    ...draft,
                    addonIds: event.target.checked
                      ? [...draft.addonIds, addon.id]
                      : draft.addonIds.filter((id) => id !== addon.id),
                  })
                }
              />
            ))}
            <Choice
              label="Sugar"
              onChange={(sugar) => setDraft({ ...draft, sugar })}
              options={SUGAR_LEVELS.map((value) => ({ value, label: value }))}
              value={draft.sugar}
            />
            <Choice
              label="Ice"
              onChange={(ice) => setDraft({ ...draft, ice })}
              options={ICE_LEVELS.map((value) => ({ value, label: value }))}
              value={draft.ice}
            />
          </div>
        </Dialog>
      )}

      {done && (
        <Dialog
          description={formatTimestamp(done.createdAt)}
          footer={
            <>
              <Button onClick={() => window.print()} variant="secondary">
                Print receipt
              </Button>
              <Button onClick={() => setDone(null)}>New order</Button>
            </>
          }
          onOpenChange={(next) => !next && setDone(null)}
          open
          title="Sale completed"
        >
          <p className="big">{rupiah(done.total)}</p>
          {done.cashReceived !== null && (
            <p>
              Change: <strong>{rupiah(done.cashReceived - done.total)}</strong>
            </p>
          )}
          <p className="muted">No. {done.number}</p>
        </Dialog>
      )}
      <Receipt sale={done} />
    </>
  );
}

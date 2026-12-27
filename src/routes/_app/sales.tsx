import {
  createFileRoute,
  getRouteApi,
  useRouter,
} from "@tanstack/react-router";
import { useState } from "react";
import { flushSync } from "react-dom";
import { z } from "zod";
import { downloadCsv } from "@/components/csv";
import { Receipt } from "@/components/receipt";
import { Badge } from "@/components/ui/badge-clean";
import { Button } from "@/components/ui/button-clean";
import { Dialog } from "@/components/ui/dialog-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { useAction } from "@/components/use-action";
import { rupiah } from "@/domain/money";
import { formatTimestamp, periodKey, periodStart } from "@/domain/time";
import { CHANNEL_LABEL } from "@/domain/types";
import { getSales, voidSale } from "@/functions/store";
import type { SaleRecord } from "@/server/sales";

const DAY = /^\d{4}-\d{2}-\d{2}$/u;

export const Route = createFileRoute("/_app/sales")({
  validateSearch: z.object({
    from: z.string().regex(DAY).optional(),
    to: z.string().regex(DAY).optional(),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const today = periodKey(Date.now(), "daily");
    const from = deps.from ?? today;
    const to = deps.to ?? today;
    return {
      from,
      to,
      sales: await getSales({
        data: { from: periodStart(from), to: periodStart(to) + 86_400_000 },
      }),
    };
  },
  component: Sales,
});

const app = getRouteApi("/_app");
const itemsOf = (sale: SaleRecord) =>
  sale.lines.map(
    (line) =>
      `${line.quantity}x ${line.productName} (${line.size})${line.addons.length ? ` + ${line.addons.join(", ")}` : ""}`
  );

function Sales() {
  const { from, to, sales } = Route.useLoaderData();
  const router = useRouter();
  const { me } = app.useLoaderData();
  const owner = me.role === "owner";
  const [printing, setPrinting] = useState<SaleRecord | null>(null);
  const [voiding, setVoiding] = useState<SaleRecord | null>(null);
  const [reason, setReason] = useState("");
  const { run, pending, error } = useAction();
  const valid = sales.filter((sale) => !sale.voidedAt);

  const print = (sale: SaleRecord) => {
    flushSync(() => setPrinting(sale));
    window.print();
  };
  const pick = (patch: { from?: string; to?: string }) =>
    router.navigate({ to: "/sales", search: { from, to, ...patch } });
  const exportCsv = () =>
    downloadCsv(`sales-${from}-to-${to}.csv`, [
      [
        "Time",
        "Number",
        "Channel",
        "Payment",
        "Cashier",
        "Items",
        "Discount",
        "Total",
        "Commission",
        "COGS",
        "Void reason",
      ],
      ...sales.map((sale) => [
        formatTimestamp(sale.createdAt),
        sale.number,
        CHANNEL_LABEL[sale.channel],
        sale.payment,
        sale.cashierName,
        itemsOf(sale).join("; "),
        sale.discount,
        sale.total,
        sale.commission,
        sale.cogs,
        sale.voidReason ?? "",
      ]),
    ]);

  return (
    <>
      <div className="head">
        <h1>Sales</h1>
        {owner ? (
          <div className="row end">
            <TextField
              label="From"
              onChange={(event) => pick({ from: event.target.value })}
              type="date"
              value={from}
            />
            <TextField
              label="To"
              onChange={(event) => pick({ to: event.target.value })}
              type="date"
              value={to}
            />
            <Button
              disabled={sales.length === 0}
              onClick={exportCsv}
              variant="secondary"
            >
              Export CSV
            </Button>
          </div>
        ) : (
          <p className="muted">Today's sales</p>
        )}
      </div>
      <p className="muted">
        {valid.length} sales · {valid.reduce((sum, sale) => sum + sale.cups, 0)}{" "}
        cups · {rupiah(valid.reduce((sum, sale) => sum + sale.total, 0))}
      </p>
      {sales.length === 0 ? (
        <EmptyState title="No sales in this range" />
      ) : (
        <div className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Items</th>
                <th>Channel</th>
                <th>Cashier</th>
                <th className="right">Total</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sales.map((sale) => (
                <tr
                  className={sale.voidedAt ? "void" : undefined}
                  key={sale.id}
                >
                  <td className="num">
                    {formatTimestamp(sale.createdAt)}
                    <div className="muted">{sale.number}</div>
                  </td>
                  <td>
                    {itemsOf(sale).map((item, index) => (
                      <div key={index}>{item}</div>
                    ))}
                  </td>
                  <td>
                    {CHANNEL_LABEL[sale.channel]}
                    <div className="muted">{sale.payment}</div>
                  </td>
                  <td>{sale.cashierName}</td>
                  <td className="right">{rupiah(sale.total)}</td>
                  <td>
                    <div className="row">
                      <Button
                        onClick={() => print(sale)}
                        size="sm"
                        variant="secondary"
                      >
                        Print
                      </Button>
                      {sale.voidedAt ? (
                        <Badge tone="danger">
                          Void: {sale.voidReason}
                          {sale.voidedBy ? ` · ${sale.voidedBy}` : ""}
                        </Badge>
                      ) : (
                        <Button
                          onClick={() => {
                            setVoiding(sale);
                            setReason("");
                          }}
                          size="sm"
                          variant="destructive"
                        >
                          Void
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {voiding && (
        <Dialog
          description={`${rupiah(voiding.total)} leaves the revenue and profit. The record is kept with your name and reason.`}
          footer={
            <>
              <Button onClick={() => setVoiding(null)} variant="secondary">
                Keep sale
              </Button>
              <Button
                disabled={!reason.trim()}
                loading={pending}
                onClick={async () => {
                  if (
                    await run(() =>
                      voidSale({ data: { id: voiding.id, reason } })
                    )
                  ) {
                    setVoiding(null);
                  }
                }}
                variant="destructive"
              >
                Void sale
              </Button>
            </>
          }
          onOpenChange={(next) => !next && setVoiding(null)}
          open
          title={`Void sale ${voiding.number}?`}
        >
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <TextField
            label="Reason"
            maxLength={80}
            onChange={(event) => setReason(event.target.value)}
            value={reason}
          />
        </Dialog>
      )}
      <Receipt sale={printing} />
    </>
  );
}

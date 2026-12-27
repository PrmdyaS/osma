import { createFileRoute, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import { ConfirmButton } from "@/components/confirm-button";
import { downloadCsv } from "@/components/csv";
import { ownerOnly } from "@/components/owner-only";
import { Button } from "@/components/ui/button-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { formValues, useAction } from "@/components/use-action";
import type { CashCategory } from "@/domain/cash";
import { CASH_CATEGORIES, CASH_RULES } from "@/domain/cash";
import { rupiah } from "@/domain/money";
import { dayKey, formatTimestamp, periodStart } from "@/domain/time";
import { addCashEntry, getCashflow, removeCashEntry } from "@/functions/store";

const day = z.iso.date().optional().catch(undefined);

export const Route = createFileRoute("/_app/cashflow")({
  beforeLoad: ownerOnly,
  validateSearch: z.object({ from: day, to: day }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const today = dayKey(Date.now());
    const [from, to] = [
      deps.from ?? `${today.slice(0, 8)}01`,
      deps.to ?? today,
    ].sort() as [string, string];
    return { from, to, flow: await getCashflow({ data: { from, to } }) };
  },
  component: Cashflow,
});

const signed = (value: number) =>
  value < 0 ? `-${rupiah(-value)}` : rupiah(value);

function Cashflow() {
  const { from, to, flow } = Route.useLoaderData();
  const router = useRouter();
  const { run, pending, error } = useAction();
  const show = (patch: { from?: string; to?: string }) =>
    router.navigate({ to: "/cashflow", search: { from, to, ...patch } });

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const data = formValues(event);
    // Today's entries keep the clock time; back-dated ones are filed at the start of that day
    const at =
      data.date === dayKey(Date.now()) ? Date.now() : periodStart(data.date);
    const saved = await run(() =>
      addCashEntry({
        data: {
          id: crypto.randomUUID(),
          at,
          category: data.category as CashCategory,
          note: data.note,
          amount: Math.round(Number(data.amount)),
        },
      })
    );
    if (saved) {
      form.reset();
    }
  };

  const exportCsv = () =>
    downloadCsv(`cashflow-${from}-to-${to}.csv`, [
      ["Cashflow", from, to],
      ["Opening balance", flow.opening],
      ...flow.sections.flatMap((section) => [
        [`${section.name} activities`, section.net],
        ...section.lines.map((line) => [line.label, line.amount]),
      ]),
      ["Closing balance", flow.closing],
      [],
      ["Date", "Money in", "Money out", "Balance"],
      ...flow.days.map((item) => [
        item.day,
        item.moneyIn,
        item.moneyOut,
        item.balance,
      ]),
    ]);

  const cards = [
    ["Opening balance", signed(flow.opening)],
    ["Money in", rupiah(flow.moneyIn)],
    ["Money out", rupiah(flow.moneyOut)],
    ["Closing balance", signed(flow.closing)],
  ];

  return (
    <>
      <div className="head">
        <h1>Cashflow</h1>
        <div className="row end">
          <TextField
            label="From"
            onChange={(event) =>
              event.target.value && show({ from: event.target.value })
            }
            type="date"
            value={from}
          />
          <TextField
            label="To"
            onChange={(event) =>
              event.target.value && show({ to: event.target.value })
            }
            type="date"
            value={to}
          />
          <Button onClick={exportCsv} variant="secondary">
            Export CSV
          </Button>
        </div>
      </div>
      <p className="muted">
        Sales and Expenses appear here by themselves. Add the rest below: what
        you have to start with, ingredient purchases, capital, loans and
        withdrawals.
      </p>
      <div className="grid">
        {cards.map(([label, value]) => (
          <div className="panel" data-testid={label} key={label}>
            <div className="muted">{label}</div>
            <div className="big">{value}</div>
          </div>
        ))}
      </div>

      <form className="panel row end" method="post" onSubmit={submit}>
        <TextField
          defaultValue={dayKey(Date.now())}
          label="Date"
          name="date"
          required
          type="date"
        />
        <label className="field">
          Type
          <select name="category">
            {CASH_CATEGORIES.map((item) => (
              <option key={item} value={item}>
                {item} (money {CASH_RULES[item].direction > 0 ? "in" : "out"})
              </option>
            ))}
          </select>
        </label>
        <TextField
          label="Amount"
          min={1}
          name="amount"
          prefix="Rp"
          required
          type="number"
        />
        <TextField label="Note" maxLength={200} name="note" />
        <Button loading={pending} type="submit">
          Add entry
        </Button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className="two">
        <section className="panel scroll">
          <h2>Statement</h2>
          <table>
            {flow.sections.map((section) => (
              <tbody key={section.name}>
                <tr>
                  <th>{section.name} activities</th>
                  <th className="right">{signed(section.net)}</th>
                </tr>
                {section.lines.map((line) => (
                  <tr key={line.label}>
                    <td>{line.label}</td>
                    <td className="right">{signed(line.amount)}</td>
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </section>
        <section className="panel scroll">
          <h2>Daily balance</h2>
          {flow.days.length === 0 ? (
            <EmptyState bare title="No money moved in these dates" />
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th className="right">In</th>
                  <th className="right">Out</th>
                  <th className="right">Balance</th>
                </tr>
              </thead>
              <tbody>
                {flow.days.map((item) => (
                  <tr key={item.day}>
                    <td className="num">{item.day}</td>
                    <td className="right">{rupiah(item.moneyIn)}</td>
                    <td className="right">{rupiah(item.moneyOut)}</td>
                    <td className="right">{signed(item.balance)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      {flow.entries.length > 0 && (
        <section className="panel scroll">
          <h2>Your entries</h2>
          <table>
            <tbody>
              {flow.entries.map((item) => (
                <tr key={item.id}>
                  <td className="num">{formatTimestamp(item.at)}</td>
                  <td>
                    {item.category}
                    <div className="muted">{item.note}</div>
                  </td>
                  <td className="right">
                    {signed(item.amount * CASH_RULES[item.category].direction)}
                  </td>
                  <td>
                    <ConfirmButton
                      label="Delete"
                      onConfirm={() =>
                        run(() => removeCashEntry({ data: { id: item.id } }))
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}

import { createFileRoute, redirect } from "@tanstack/react-router";
import { useState } from "react";
import { downloadCsv } from "@/components/csv";
import { Button } from "@/components/ui/button-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { formValues, useAction } from "@/components/use-action";
import { rupiah } from "@/domain/money";
import { formatTimestamp, periodKey, periodStart } from "@/domain/time";
import { addExpense, getExpenses, removeExpense } from "@/functions/store";

const CATEGORIES = [
  "Rent",
  "Salary",
  "Utilities",
  "Packaging",
  "Marketing",
  "Maintenance",
  "Other",
];

export const Route = createFileRoute("/_app/expenses")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "owner") {
      throw redirect({ to: "/" });
    }
  },
  loader: () =>
    getExpenses({ data: { from: 0, to: Date.now() + 366 * 86_400_000 } }),
  component: Expenses,
});

function Expenses() {
  const expenses = Route.useLoaderData();
  const { run, pending, error } = useAction();
  const [confirming, setConfirming] = useState("");

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    const data = formValues(event);
    // Today's Expenses keep the clock time; back-dated ones are filed at the start of that day
    const spentAt =
      data.date === periodKey(Date.now(), "daily")
        ? Date.now()
        : periodStart(data.date);
    const saved = await run(() =>
      addExpense({
        data: {
          id: crypto.randomUUID(),
          spentAt,
          category: data.category,
          note: data.note,
          amount: Math.round(Number(data.amount)),
        },
      })
    );
    if (saved) {
      form.reset();
    }
  };

  return (
    <>
      <div className="head">
        <h1>Expenses</h1>
        <Button
          disabled={expenses.length === 0}
          onClick={() =>
            downloadCsv("expenses.csv", [
              ["Time", "Category", "Note", "Amount"],
              ...expenses.map((item) => [
                formatTimestamp(item.spentAt),
                item.category,
                item.note,
                item.amount,
              ]),
            ])
          }
          variant="secondary"
        >
          Export CSV
        </Button>
      </div>
      <p className="muted">
        Record running costs here. Ingredient purchases go through Restock on
        the Stock page, so they are not counted twice.
      </p>
      <form className="panel row end" method="post" onSubmit={submit}>
        <TextField
          defaultValue={periodKey(Date.now(), "daily")}
          label="Date"
          name="date"
          required
          type="date"
        />
        <label className="field">
          Category
          <select name="category">
            {CATEGORIES.map((item) => (
              <option key={item}>{item}</option>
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
          Add expense
        </Button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {expenses.length === 0 ? (
        <EmptyState title="No expenses yet" />
      ) : (
        <div className="panel scroll">
          <table>
            <thead>
              <tr>
                <th>Time</th>
                <th>Category</th>
                <th>Note</th>
                <th className="right">Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {expenses.map((item) => (
                <tr key={item.id}>
                  <td className="num">{formatTimestamp(item.spentAt)}</td>
                  <td>{item.category}</td>
                  <td>{item.note}</td>
                  <td className="right">{rupiah(item.amount)}</td>
                  <td>
                    <Button
                      onClick={() =>
                        confirming === item.id
                          ? run(() => removeExpense({ data: { id: item.id } }))
                          : setConfirming(item.id)
                      }
                      size="sm"
                      variant="destructive"
                    >
                      {confirming === item.id ? "Confirm delete" : "Delete"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

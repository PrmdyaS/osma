import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { z } from "zod";
import { ownerOnly } from "@/components/owner-only";
import { Button } from "@/components/ui/button-clean";
import { EmptyState } from "@/components/ui/empty-state-clean";
import { SegmentedControl } from "@/components/ui/segmented-control-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { rupiah } from "@/domain/money";
import type { Period } from "@/domain/time";
import { dayKey, periodStart } from "@/domain/time";
import type { Payment } from "@/domain/types";
import { CHANNEL_LABEL } from "@/domain/types";
import { getReport } from "@/functions/store";

const day = z.iso.date().optional().catch(undefined);
const MAX_SPAN = 731 * 86_400_000;
const VIEWS = ["today", "7d", "30d", "month"] as const;
type View = (typeof VIEWS)[number];
const VIEW_LABEL: Record<View, string> = {
  today: "Today",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
};

interface Search {
  from?: string;
  to?: string;
  view?: View;
}

/** A preset when one is chosen, typed dates otherwise, and today when neither is. */
const rangeOf = ({ view, from, to }: Search) => {
  const today = dayKey(Date.now());
  if (view || !(from || to)) {
    const chosen = view ?? "today";
    const start = {
      today,
      "7d": dayKey(Date.now(), 6),
      "30d": dayKey(Date.now(), 29),
      month: `${today.slice(0, 8)}01`,
    }[chosen];
    return { view: chosen, from: start, to: today };
  }
  const [first, last] = [from ?? to ?? today, to ?? today].sort() as [
    string,
    string,
  ];
  const earliest = periodStart(last) - MAX_SPAN;
  return {
    view: null,
    from: periodStart(first) < earliest ? dayKey(earliest) : first,
    to: last,
  };
};

export const Route = createFileRoute("/_app/dashboard")({
  beforeLoad: ownerOnly,
  validateSearch: z.object({
    period: z.enum(["daily", "weekly", "monthly"]).optional().catch(undefined),
    view: z.enum(VIEWS).optional().catch(undefined),
    from: day,
    to: day,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const period = deps.period ?? ("daily" as Period);
    const { view, from, to } = rangeOf(deps);
    return {
      period,
      view,
      from,
      to,
      report: await getReport({ data: { period, from, to } }),
    };
  },
  component: Dashboard,
});

const TOOLTIP = {
  background: "var(--foam)",
  border: "1.5px solid var(--line)",
  borderRadius: 14,
  color: "var(--ink)",
};
const PAYMENT_LABEL: Record<Payment, string> = {
  cash: "Cash",
  qris: "QRIS",
  platform: "Delivery app",
};
const short = (value: number) =>
  Intl.NumberFormat("en-US", { notation: "compact" }).format(value);

function Breakdown({
  title,
  heading,
  rows,
}: {
  heading: string;
  rows: { count: number; label: string; revenue: number }[];
  title: string;
}) {
  return (
    <section className="panel scroll">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <EmptyState bare title="Nothing sold in these dates" />
      ) : (
        <table>
          <thead>
            <tr>
              <th>{heading}</th>
              <th className="right">
                {heading === "Drink" ? "Cups" : "Sales"}
              </th>
              <th className="right">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                <td className="right">{row.count}</td>
                <td className="right">{rupiah(row.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function Dashboard() {
  const { period, view, from, to, report } = Route.useLoaderData();
  const router = useRouter();
  // Charts need the real width, so they render in the browser only
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { totals } = report;
  const show = (search: Search & { period?: Period }) =>
    router.navigate({ to: "/dashboard", search: { period, ...search } });
  // Only This month takes Expenses off; a day or a few days would be skewed by a monthly bill
  const profit = view === "month" ? "netProfit" : "grossProfit";
  const profitLabel = view === "month" ? "Net Profit" : "Gross Profit";

  const headline = [
    ["Revenue", rupiah(totals.revenue)],
    [profitLabel, rupiah(totals[profit])],
  ];
  const details = [
    ["Cups sold", String(totals.cups)],
    ["Sales", String(totals.sales)],
    ["COGS", rupiah(totals.cogs)],
    ["Commission Delivery App", rupiah(totals.commission)],
    ["Expenses", rupiah(totals.expenses)],
    ["Promo Spend", rupiah(totals.discount)],
  ];
  const stat = ([label, value]: string[]) => (
    <div className="panel" data-testid={label} key={label}>
      <div className="muted">{label}</div>
      <div className="big">{value}</div>
    </div>
  );

  return (
    <>
      <div className="head">
        <h1>Dashboard</h1>
        <SegmentedControl<Period>
          aria-label="Chart grouping"
          onChange={(next) =>
            show(view ? { view, period: next } : { from, to, period: next })
          }
          options={[
            { value: "daily", label: "Daily" },
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
          ]}
          value={period}
        />
      </div>
      <div className="row end">
        <TextField
          label="From"
          onChange={(event) =>
            event.target.value && show({ from: event.target.value, to })
          }
          type="date"
          value={from}
        />
        <TextField
          label="To"
          onChange={(event) =>
            event.target.value && show({ from, to: event.target.value })
          }
          type="date"
          value={to}
        />
        {VIEWS.map((item) => (
          <Button
            key={item}
            onClick={() => show({ view: item })}
            variant={item === view ? "primary" : "secondary"}
          >
            {VIEW_LABEL[item]}
          </Button>
        ))}
      </div>
      <div className="headline">{headline.map(stat)}</div>
      <div className="details">{details.map(stat)}</div>
      {mounted && (
        <div className="two">
          <section className="panel">
            <h2>Revenue and {profitLabel.toLowerCase()}</h2>
            <ResponsiveContainer height={260} width="100%">
              <BarChart data={report.buckets}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis
                  dataKey="key"
                  fontSize={11}
                  tickFormatter={(key: string) => key.slice(5)}
                />
                <YAxis fontSize={11} tickFormatter={short} width={44} />
                <Tooltip
                  contentStyle={TOOLTIP}
                  formatter={(value) => rupiah(Number(value))}
                />
                <Legend />
                <Bar
                  dataKey="revenue"
                  fill="#f38821"
                  name="Revenue"
                  radius={[8, 8, 0, 0]}
                />
                <Bar
                  dataKey="profit"
                  fill="var(--chart-profit)"
                  name="Net profit"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </section>
          <section className="panel">
            <h2>Cups sold</h2>
            <ResponsiveContainer height={260} width="100%">
              <BarChart data={report.buckets}>
                <CartesianGrid stroke="var(--line)" vertical={false} />
                <XAxis
                  dataKey="key"
                  fontSize={11}
                  tickFormatter={(key: string) => key.slice(5)}
                />
                <YAxis allowDecimals={false} fontSize={11} width={34} />
                <Tooltip contentStyle={TOOLTIP} />
                <Bar
                  dataKey="cups"
                  fill="#f38821"
                  name="Cups"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </section>
        </div>
      )}
      <div className="two">
        <Breakdown
          heading="Drink"
          rows={report.products.map((item) => ({
            label: `${item.name} (${item.size})`,
            count: item.cups,
            revenue: item.revenue,
          }))}
          title="Drinks sold"
        />
        <Breakdown
          heading="Channel"
          rows={report.channels.map((item) => ({
            label: CHANNEL_LABEL[item.channel],
            count: item.sales,
            revenue: item.revenue,
          }))}
          title="Channels"
        />
        <Breakdown
          heading="Payment"
          rows={report.payments.map((item) => ({
            label: PAYMENT_LABEL[item.payment],
            count: item.sales,
            revenue: item.revenue,
          }))}
          title="Payments"
        />
      </div>
    </>
  );
}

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

/** Fills in the last 30 days, and repairs a backwards or oversized range. */
const rangeOf = (search: { from?: string; to?: string }) => {
  const to = search.to ?? dayKey(Date.now());
  const from = search.from ?? dayKey(periodStart(to), 29);
  const [first, last] = from <= to ? [from, to] : [to, from];
  const earliest = periodStart(last) - MAX_SPAN;
  return {
    from: periodStart(first) < earliest ? dayKey(earliest) : first,
    to: last,
  };
};

export const Route = createFileRoute("/_app/dashboard")({
  beforeLoad: ownerOnly,
  validateSearch: z.object({
    period: z.enum(["daily", "weekly", "monthly"]).optional().catch(undefined),
    from: day,
    to: day,
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const query = {
      period: deps.period ?? ("daily" as Period),
      ...rangeOf(deps),
    };
    return { ...query, report: await getReport({ data: query }) };
  },
  component: Dashboard,
});

const PAYMENT_LABEL: Record<Payment, string> = {
  cash: "Cash",
  qris: "QRIS",
  platform: "Delivery app",
};
const short = (value: number) =>
  Intl.NumberFormat("en-US", { notation: "compact" }).format(value);

const presets = () => {
  const today = dayKey(Date.now());
  return [
    { label: "Today", from: today, to: today },
    { label: "Last 7 days", from: dayKey(Date.now(), 6), to: today },
    { label: "Last 30 days", from: dayKey(Date.now(), 29), to: today },
    { label: "This month", from: `${today.slice(0, 8)}01`, to: today },
  ];
};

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
  const { period, from, to, report } = Route.useLoaderData();
  const router = useRouter();
  // Charts need the real width, so they render in the browser only
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { totals } = report;
  const show = (patch: { from?: string; period?: Period; to?: string }) =>
    router.navigate({
      to: "/dashboard",
      search: { period, from, to, ...patch },
    });

  const headline = [
    ["Revenue", rupiah(totals.revenue)],
    ["Net profit", rupiah(totals.profit)],
  ];
  const details = [
    ["Cups sold", String(totals.cups)],
    ["Sales", String(totals.sales)],
    ["COGS", rupiah(totals.cogs)],
    ["Commission", rupiah(totals.commission)],
    ["Expenses", rupiah(totals.expenses)],
    ["Promo discounts", rupiah(totals.discount)],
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
          onChange={(next) => show({ period: next })}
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
        {presets().map((preset) => (
          <Button
            key={preset.label}
            onClick={() => show({ from: preset.from, to: preset.to })}
            variant={
              preset.from === from && preset.to === to ? "primary" : "secondary"
            }
          >
            {preset.label}
          </Button>
        ))}
      </div>
      <div className="headline">{headline.map(stat)}</div>
      <div className="details">{details.map(stat)}</div>
      {mounted && (
        <div className="two">
          <section className="panel">
            <h2>Revenue and net profit</h2>
            <ResponsiveContainer height={260} width="100%">
              <BarChart data={report.buckets}>
                <CartesianGrid stroke="#e8e4da" vertical={false} />
                <XAxis
                  dataKey="key"
                  fontSize={11}
                  tickFormatter={(key: string) => key.slice(5)}
                />
                <YAxis fontSize={11} tickFormatter={short} width={44} />
                <Tooltip formatter={(value) => rupiah(Number(value))} />
                <Legend />
                <Bar
                  dataKey="revenue"
                  fill="#f38821"
                  name="Revenue"
                  radius={[4, 4, 0, 0]}
                />
                <Bar
                  dataKey="profit"
                  fill="#1e2d3d"
                  name="Net profit"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </section>
          <section className="panel">
            <h2>Cups sold</h2>
            <ResponsiveContainer height={260} width="100%">
              <BarChart data={report.buckets}>
                <CartesianGrid stroke="#e8e4da" vertical={false} />
                <XAxis
                  dataKey="key"
                  fontSize={11}
                  tickFormatter={(key: string) => key.slice(5)}
                />
                <YAxis allowDecimals={false} fontSize={11} width={34} />
                <Tooltip />
                <Bar
                  dataKey="cups"
                  fill="#f38821"
                  name="Cups"
                  radius={[4, 4, 0, 0]}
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

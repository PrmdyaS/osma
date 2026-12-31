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
import { EmptyState } from "@/components/ui/empty-state-clean";
import { SegmentedControl } from "@/components/ui/segmented-control-clean";
import { TextField } from "@/components/ui/text-field-clean";
import { rupiah } from "@/domain/money";
import type { Period } from "@/domain/time";
import {
  customRange,
  dayKey,
  formatTimestamp,
  periodStart,
  viewRange,
} from "@/domain/time";
import type { Payment } from "@/domain/types";
import { CHANNEL_LABEL } from "@/domain/types";
import { getReport } from "@/functions/store";

const VIEWS = ["daily", "weekly", "monthly", "custom"] as const;
type View = (typeof VIEWS)[number];
const DATE_LABEL: Record<Period, string> = {
  daily: "Date",
  weekly: "Any day in the week",
  monthly: "Month",
};
const readable = (date: string) =>
  formatTimestamp(periodStart(date)).split(",")[0];

export const Route = createFileRoute("/_app/dashboard")({
  beforeLoad: ownerOnly,
  validateSearch: z.object({
    view: z.enum(VIEWS).optional().catch(undefined),
    date: z.iso.date().optional().catch(undefined),
    from: z.iso.date().optional().catch(undefined),
    to: z.iso.date().optional().catch(undefined),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const view: View = deps.view ?? "daily";
    const date = deps.date ?? dayKey(Date.now());
    const { from, to } =
      view === "custom"
        ? customRange(deps.from ?? date, deps.to ?? date)
        : viewRange(view, date);
    return {
      view,
      date,
      from,
      to,
      // The charts always show one bar per day of the chosen range
      report: await getReport({ data: { period: "daily", from, to } }),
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
  const { view, date, from, to, report } = Route.useLoaderData();
  const router = useRouter();
  // Charts need the real width, so they render in the browser only
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const { totals } = report;
  const show = (search: {
    date: string;
    from?: string;
    to?: string;
    view: View;
  }) => router.navigate({ to: "/dashboard", search });
  // Only Monthly takes Expenses off; other ranges would be skewed by a monthly bill
  const profit = view === "monthly" ? "netProfit" : "grossProfit";
  const profitLabel = view === "monthly" ? "Net Profit" : "Gross Profit";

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
        <SegmentedControl<View>
          aria-label="Report view"
          onChange={(next) =>
            // Custom starts from the dates already on screen
            show(
              next === "custom"
                ? { view: next, date, from, to }
                : { view: next, date }
            )
          }
          options={[
            { value: "daily", label: "Daily" },
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
            { value: "custom", label: "Custom" },
          ]}
          value={view}
        />
      </div>
      <div className="row end">
        {view === "custom" ? (
          <>
            <TextField
              label="From"
              onChange={(event) =>
                event.target.value &&
                show({ view, date, from: event.target.value, to })
              }
              type="date"
              value={from}
            />
            <TextField
              label="To"
              onChange={(event) =>
                event.target.value &&
                show({ view, date, from, to: event.target.value })
              }
              type="date"
              value={to}
            />
          </>
        ) : (
          <TextField
            label={DATE_LABEL[view]}
            onChange={(event) => {
              const { value } = event.target;
              if (value) {
                show({
                  view,
                  date: view === "monthly" ? `${value}-01` : value,
                });
              }
            }}
            type={view === "monthly" ? "month" : "date"}
            value={view === "monthly" ? date.slice(0, 7) : date}
          />
        )}
        <p className="muted" data-testid="range">
          {from === to
            ? readable(from)
            : `${readable(from)} to ${readable(to)}`}
        </p>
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
                  dataKey={profit}
                  fill="var(--chart-profit)"
                  name={profitLabel}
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

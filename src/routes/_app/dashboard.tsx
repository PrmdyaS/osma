import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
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
import { EmptyState } from "@/components/ui/empty-state-clean";
import { SegmentedControl } from "@/components/ui/segmented-control-clean";
import { rupiah } from "@/domain/money";
import type { Period } from "@/domain/time";
import { CHANNEL_LABEL } from "@/domain/types";
import { getReport } from "@/functions/store";

export const Route = createFileRoute("/_app/dashboard")({
  beforeLoad: ({ context }) => {
    if (context.me.role !== "owner") {
      throw redirect({ to: "/" });
    }
  },
  validateSearch: z.object({
    period: z.enum(["daily", "weekly", "monthly"]).optional(),
  }),
  loaderDeps: ({ search }) => ({
    period: search.period ?? ("daily" as Period),
  }),
  loader: async ({ deps }) => ({
    period: deps.period,
    report: await getReport({ data: deps }),
  }),
  component: Dashboard,
});

const CURRENT = { daily: "Today", weekly: "This week", monthly: "This month" };
const short = (value: number) =>
  Intl.NumberFormat("en-US", { notation: "compact" }).format(value);

function Dashboard() {
  const { period, report } = Route.useLoaderData();
  const router = useRouter();
  // Charts need the real width, so they render in the browser only
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const now = report.buckets.at(-1)!;
  const stats = [
    ["Revenue", rupiah(now.revenue)],
    ["Net profit", rupiah(now.profit)],
    ["Cups sold", String(now.cups)],
    ["Sales", String(now.sales)],
    ["Ingredient cost", rupiah(now.cogs)],
    ["Commission", rupiah(now.commission)],
    ["Expenses", rupiah(now.expenses)],
    ["Promo discounts", rupiah(now.discount)],
  ];

  return (
    <>
      <div className="head">
        <h1>Dashboard</h1>
        <SegmentedControl<Period>
          aria-label="Period"
          onChange={(next) =>
            router.navigate({ to: "/dashboard", search: { period: next } })
          }
          options={[
            { value: "daily", label: "Daily" },
            { value: "weekly", label: "Weekly" },
            { value: "monthly", label: "Monthly" },
          ]}
          value={period}
        />
      </div>
      <h2>{CURRENT[period]}</h2>
      <div className="grid">
        {stats.map(([label, value]) => (
          <div className="panel" data-testid={label} key={label}>
            <div className="muted">{label}</div>
            <div className="big">{value}</div>
          </div>
        ))}
      </div>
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
        <section className="panel scroll">
          <h2>Drinks sold · {CURRENT[period].toLowerCase()}</h2>
          {report.products.length === 0 ? (
            <EmptyState bare title="Nothing sold yet" />
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Drink</th>
                  <th className="right">Cups</th>
                  <th className="right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {report.products.map((item) => (
                  <tr key={`${item.name}-${item.size}`}>
                    <td>
                      {item.name} ({item.size})
                    </td>
                    <td className="right">{item.cups}</td>
                    <td className="right">{rupiah(item.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="panel scroll">
          <h2>Channels · {CURRENT[period].toLowerCase()}</h2>
          {report.channels.length === 0 ? (
            <EmptyState bare title="Nothing sold yet" />
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Channel</th>
                  <th className="right">Sales</th>
                  <th className="right">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {report.channels.map((item) => (
                  <tr key={item.channel}>
                    <td>{CHANNEL_LABEL[item.channel]}</td>
                    <td className="right">{item.sales}</td>
                    <td className="right">{rupiah(item.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </>
  );
}

import { useMemo, useState } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceArea,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Dashboard } from "../../api/types";
import { EmptyState } from "../../components/EmptyState";
import { money, parseDate, plural, shortMoney } from "../../lib/format";

type Point = {
  key: string;
  label: string;
  revenue: number | null;
  deals: number | null;
  expected: number | null;
  /** This month only: expected revenue of open deals still to close this month. */
  stillExpected: number;
  forecast: boolean;
};

const SEA = "var(--sea-green)";
const MARIGOLD = "var(--marigold)";
const CERULEAN = "var(--cerulean)";
const AXIS = "var(--chart-axis)";

function monthName(key: string) {
  const d = parseDate(key);
  return `${d.toLocaleString("en-US", { month: "long" })} ${d.getFullYear()}`;
}

function ChartTooltip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="chart-tooltip">
      <b>{monthName(p.key)}</b>
      {p.forecast ? (
        <div className="row">
          <span>Expected revenue</span>
          <span className="mono">{money(p.expected ?? 0)}</span>
        </div>
      ) : (
        <>
          <div className="row">
            <span>Revenue won</span>
            <span className="mono">{money(p.revenue ?? 0)}</span>
          </div>
          <div className="row">
            <span>Deals won</span>
            <span className="mono">{p.deals ?? 0}</span>
          </div>
          {p.stillExpected > 0 && (
            <div className="row">
              <span>Still expected</span>
              <span className="mono">{money(p.stillExpected)}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function RevenuePanel({ data, onAdd }: { data: Dashboard; onAdd: () => void }) {
  const [months, setMonths] = useState<12 | 6>(12);

  const points = useMemo<Point[]>(() => {
    const past = data.months.slice(-months).map((m) => ({
      key: m.month,
      label: m.label,
      revenue: m.revenue,
      deals: m.deals,
      expected: null as number | null,
      stillExpected: 0,
      forecast: false,
    }));
    // The last month is this month. The dashed line starts there, from the revenue won so far plus
    // what's still expected to close this month, so those open deals are on the chart too.
    if (past.length) {
      const current = past[past.length - 1];
      current.stillExpected = data.expected_this_month;
      current.expected = current.revenue + data.expected_this_month;
    }
    const ahead = data.forecast.map((f) => ({
      key: f.month,
      label: f.label,
      revenue: null,
      deals: null,
      expected: f.expected,
      stillExpected: 0,
      forecast: true,
    }));
    return [...past, ...ahead];
  }, [data, months]);

  const maxDeals = Math.max(1, ...data.months.map((m) => m.deals));
  const firstWon = data.months.find((m) => m.deals > 0);
  const { win_rate: winRate } = data;

  return (
    <section className="panel hero" aria-label="Revenue">
      <div>
        <h2>Revenue won</h2>
        <div className="sub">Last 12 months</div>
        <div className="big-figure" data-testid="revenue-12m">
          {money(data.revenue_12m.value)}
        </div>
        <div className="sub">
          <span style={{ color: "var(--sea-green-text)", fontWeight: 600 }}>
            {plural(data.revenue_12m.count, "deal")}
          </span>{" "}
          {firstWon ? `won since ${parseDate(firstWon.month).toLocaleString("en-US", { month: "long" })}` : "won"}
        </div>
        <div className="stats">
          <div>
            <span>Open pipeline</span>
            <b data-testid="open-pipeline">{money(data.open_pipeline.value)}</b>
            <small>{plural(data.open_pipeline.count, "open deal")}</small>
          </div>
          <div>
            <span>Expected revenue</span>
            <b data-testid="expected-revenue">{money(data.expected_revenue)}</b>
            <small>Open deals</small>
          </div>
          <div>
            <span>Won this month</span>
            <b data-testid="won-this-month">{money(data.won_this_month.value)}</b>
            <small>{plural(data.won_this_month.count, "deal")}</small>
          </div>
          <div>
            <span>Win rate</span>
            <b data-testid="win-rate">{winRate.rate === null ? "No data" : `${winRate.rate}%`}</b>
            <small>
              {winRate.won} won, {winRate.lost} lost
            </small>
          </div>
        </div>
      </div>
      <div style={{ minWidth: 0 }}>
        {data.counts.deals === 0 ? (
          <div style={{ height: "100%", minHeight: 320, display: "grid", placeItems: "center" }}>
            <EmptyState
              title="No deals yet"
              text="Revenue won and expected shows here once there are deals."
              action={
                <button type="button" className="btn small" onClick={onAdd}>
                  New deal
                </button>
              }
            />
          </div>
        ) : (
          <>
            <div className="panel-head">
              <div className="legend">
                <span>
                  <i style={{ width: 10, height: 10, borderRadius: 3, background: MARIGOLD }} />
                  Deals won
                </span>
                <span>
                  <i style={{ width: 14, height: 3, borderRadius: 2, background: SEA }} />
                  Revenue won
                </span>
                <span>
                  <i style={{ width: 14, height: 0, borderTop: `3px dashed ${CERULEAN}` }} />
                  Expected
                </span>
              </div>
              <div className="seg" role="group" aria-label="Chart period">
                {([12, 6] as const).map((n) => (
                  <button key={n} type="button" aria-pressed={months === n} onClick={() => setMonths(n)}>
                    {n} months
                  </button>
                ))}
              </div>
            </div>
            <div style={{ height: 320 }} data-testid="revenue-chart">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <ComposedChart data={points} margin={{ top: 10, right: 4, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--ink-faint)" />
                  <ReferenceArea
                    yAxisId="money"
                    x1={points.find((p) => p.forecast)?.key}
                    x2={points[points.length - 1]?.key}
                    fill={CERULEAN}
                    fillOpacity="var(--chart-ahead-opacity)"
                    stroke="none"
                    label={{
                      value: "Next 6 months",
                      position: "insideTopLeft",
                      fill: "var(--cerulean-strong)",
                      fontSize: 11,
                      fontWeight: 600,
                    }}
                  />
                  <XAxis
                    dataKey="key"
                    tickFormatter={(key: string) => points.find((p) => p.key === key)?.label ?? ""}
                    tick={{ fill: AXIS, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tickMargin={12}
                  />
                  <YAxis
                    yAxisId="money"
                    tickFormatter={shortMoney}
                    tick={{ fill: AXIS, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <YAxis
                    yAxisId="count"
                    orientation="right"
                    allowDecimals={false}
                    domain={[0, Math.max(4, maxDeals * 2)]}
                    tick={{ fill: AXIS, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                    label={{ value: "Deals", angle: 90, position: "insideRight", fill: AXIS, fontSize: 11, dx: 6 }}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--chart-cursor)" }} />
                  <Bar
                    yAxisId="count"
                    dataKey="deals"
                    name="Deals won"
                    fill={MARIGOLD}
                    fillOpacity={0.9}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="money"
                    dataKey="revenue"
                    name="Revenue won"
                    stroke={SEA}
                    strokeWidth={3.5}
                    strokeLinejoin="round"
                    dot={{ r: 3.5, fill: "var(--panel)", stroke: SEA, strokeWidth: 2.5 }}
                    activeDot={{ r: 5 }}
                    connectNulls={false}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="money"
                    dataKey="expected"
                    name="Expected"
                    stroke={CERULEAN}
                    strokeWidth={3}
                    strokeDasharray="7 6"
                    dot={false}
                    activeDot={{ r: 4 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

import { cloneElement, createContext, useContext, type ReactElement, type ReactNode } from "react";

/**
 * A stand-in for recharts in tests, used with `vi.mock("recharts", () => import("../test/rechartsStub"))`.
 * Recharts draws nothing under jsdom, which has no layout, so this keeps what a panel hands the chart
 * visible: the points, the axis labels, and the tooltip for each point.
 */

type Row = { key: string; [name: string]: unknown };
const Rows = createContext<Row[]>([]);
const nothing = () => null;

export const ResponsiveContainer = ({ children }: { children: ReactNode }) => <div>{children}</div>;

export const ComposedChart = ({ data, children }: { data: Row[]; children: ReactNode }) => (
  <Rows.Provider value={data}>
    <div data-testid="chart-rows">{data.map((row) => row.key).join(",")}</div>
    {children}
  </Rows.Provider>
);

export function XAxis({ tickFormatter }: { tickFormatter: (key: string) => string }) {
  const rows = useContext(Rows);
  return <div data-testid="x-labels">{rows.map((row) => tickFormatter(row.key)).join(",")}</div>;
}

export const YAxis = ({ tickFormatter }: { tickFormatter?: (value: number) => string }) =>
  tickFormatter ? <div data-testid="y-labels">{[0, 1500, 2_000_000].map(tickFormatter).join(",")}</div> : null;

export function Tooltip({ content }: { content: ReactElement<{ active?: boolean; payload?: unknown }> }) {
  const rows = useContext(Rows);
  return (
    <div data-testid="tooltips">
      {rows.map((row) => (
        <div key={row.key} data-testid={`tooltip-${row.key}`}>
          {cloneElement(content, { active: true, payload: [{ payload: row }] })}
        </div>
      ))}
      <div data-testid="tooltip-inactive">{cloneElement(content, { active: false, payload: [] })}</div>
    </div>
  );
}

export const Bar = nothing;
export const Line = nothing;
export const CartesianGrid = nothing;
export const ReferenceArea = nothing;

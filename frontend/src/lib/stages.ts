import type { Deal, Stage, Status } from "../api/types";
import { today as teamToday } from "./clock";

export const STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation", "won", "lost"];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const DEFAULT_PROBABILITY: Record<Stage, number> = {
  new: 5,
  qualified: 20,
  proposal: 40,
  negotiation: 70,
  won: 100,
  lost: 0,
};

/** Fill color for dots, bars and chart parts (S18). Negotiation uses the Cerulean made for white text (C7). */
export const STAGE_COLORS: Record<Stage, string> = {
  new: "var(--sea-green)",
  qualified: "var(--marigold)",
  proposal: "var(--coral)",
  negotiation: "var(--cerulean-fill)",
  won: "var(--stage-won)",
  lost: "var(--lost)",
};

/** The chip style for each stage. */
export const STAGE_CHIP: Record<Stage, string> = {
  new: "sea",
  qualified: "marigold",
  proposal: "coral",
  negotiation: "cerulean",
  won: "midnight",
  lost: "grey",
};

export const STATUS_LABELS: Record<Status, string> = { lead: "Lead", qualified: "Qualified", customer: "Customer" };
export const STATUS_CHIP: Record<Status, string> = { lead: "marigold", qualified: "cerulean", customer: "sea" };

export const isOpen = (stage: Stage) => OPEN_STAGES.includes(stage);

export function expectedRevenue(value: number, probability: number): number {
  return Math.floor((value * probability + 50) / 100);
}

export type Totals = { count: number; value: number; expected: number };

/** Count, value and expected revenue of a column's deals. */
export function columnTotals(deals: Deal[]): Totals {
  return deals.reduce(
    (sum, d) => ({ count: sum.count + 1, value: sum.value + d.value, expected: sum.expected + d.expected_revenue }),
    { count: 0, value: 0, expected: 0 },
  );
}

/** Value and expected revenue of the open deals on the whole board. */
export function boardTotals(deals: Deal[]): Totals {
  return columnTotals(deals.filter((d) => isOpen(d.stage)));
}

/** Deals grouped by stage, each column in board order. */
export function groupByStage(deals: Deal[]): Record<Stage, Deal[]> {
  const columns = Object.fromEntries(STAGES.map((s) => [s, [] as Deal[]])) as Record<Stage, Deal[]>;
  for (const deal of deals) columns[deal.stage].push(deal);
  for (const stage of STAGES) columns[stage].sort((a, b) => a.position - b.position || a.id - b.id);
  return columns;
}

/**
 * Moves a deal to `index` in `stage`, as the server will: the stage's probability and the
 * expected revenue follow, and both columns are renumbered. Returns a new list.
 */
export function moveDeal(
  deals: Deal[],
  dealId: number,
  stage: Stage,
  index: number,
  today: Date = teamToday(),
): Deal[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;
  const changed = moving.stage !== stage;
  const probability = changed ? DEFAULT_PROBABILITY[stage] : moving.probability;
  const pad = (n: number) => String(n).padStart(2, "0");
  const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const closeDate = changed && stage === "won" ? todayIso : moving.close_date;
  const moved: Deal = {
    ...moving,
    stage,
    probability,
    close_date: closeDate,
    expected_revenue: expectedRevenue(moving.value, probability),
    late: isOpen(stage) && closeDate !== null && closeDate < todayIso,
  };
  return placeAt(deals, moved, index);
}

/**
 * Puts `deal`, exactly as given, at `index` in its own stage's column, taking out any other copy
 * of it. Used to undo one failed move without undoing other moves made since.
 */
export function placeAt(deals: Deal[], deal: Deal, index: number): Deal[] {
  const columns = groupByStage(deals.filter((d) => d.id !== deal.id));
  const target = columns[deal.stage];
  target.splice(Math.max(0, Math.min(index, target.length)), 0, deal);
  return STAGES.flatMap((s) => columns[s].map((d, position) => ({ ...d, position })));
}

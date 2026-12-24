import { deal } from "../test/factories";
import {
  boardTotals,
  columnTotals,
  DEFAULT_PROBABILITY,
  groupByStage,
  moveDeal,
  STAGE_COLORS,
  STAGE_LABELS,
  STAGES,
} from "./stages";

test("stage order and labels", () => {
  expect(STAGES.map((s) => STAGE_LABELS[s])).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]);
});

test("stage colors are tokens, so they follow the mode", () => {
  for (const stage of STAGES) expect(STAGE_COLORS[stage]).toMatch(/^var\(--[a-z-]+\)$/);
  expect(STAGE_COLORS.won).toBe("var(--stage-won)");
  expect(STAGE_COLORS.lost).toBe("var(--lost)");
});

test("default probabilities", () => {
  expect(STAGES.map((s) => DEFAULT_PROBABILITY[s])).toEqual([5, 20, 40, 70, 100, 0]);
});

test("column totals, and board totals counting only open deals", () => {
  const deals = [
    deal("new", 10000, 0),
    deal("new", 5000, 1),
    deal("proposal", 20000, 0),
    deal("won", 99000, 0),
    deal("lost", 7000, 0),
  ];
  expect(columnTotals(deals.filter((d) => d.stage === "new"))).toEqual({ count: 2, value: 15000, expected: 750 });
  expect(boardTotals(deals)).toEqual({ count: 3, value: 35000, expected: 750 + 8000 });
});

test("totals after a card moves", () => {
  const a = deal("new", 10000, 0);
  const b = deal("proposal", 20000, 0);
  const moved = moveDeal([a, b], a.id, "negotiation", 0, new Date(2026, 11, 23));
  const columns = groupByStage(moved);
  expect(columns.new).toEqual([]);
  expect(columns.negotiation[0]).toMatchObject({ id: a.id, probability: 70, expected_revenue: 7000 });
  expect(boardTotals(moved)).toEqual({ count: 2, value: 30000, expected: 7000 + 8000 });

  const won = moveDeal(moved, b.id, "won", 0, new Date(2026, 11, 23));
  expect(boardTotals(won)).toEqual({ count: 1, value: 10000, expected: 7000 });
  expect(won.find((d) => d.id === b.id)).toMatchObject({ close_date: "2026-12-23", probability: 100 });
});

test("moving within a column keeps the probability and renumbers", () => {
  const a = deal("new", 1, 0, { probability: 33 });
  const b = deal("new", 2, 1);
  const c = deal("new", 3, 2);
  const moved = groupByStage(moveDeal([a, b, c], a.id, "new", 2)).new;
  expect(moved.map((d) => [d.id, d.position])).toEqual([
    [b.id, 0],
    [c.id, 1],
    [a.id, 2],
  ]);
  expect(moved[2].probability).toBe(33);
});

test("late follows the stage", () => {
  const today = new Date(2026, 11, 23);
  const a = deal("proposal", 1000, 0, { close_date: "2026-12-01", late: true });
  expect(moveDeal([a], a.id, "lost", 0, today)[0].late).toBe(false);
  expect(moveDeal([a], a.id, "qualified", 0, today)[0].late).toBe(true);
});

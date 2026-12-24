import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach } from "vitest";
import type { Activity } from "../../api/types";
import { activity as makeActivity, dashboardData } from "../../test/factories";
import { mockApi, renderWithProviders, respond } from "../../test/render";
import { FollowUps } from "./FollowUps";

const activity = (extra: Partial<Activity>) =>
  makeActivity({ record: { kind: "deal", id: 1, name: "Big deal" }, ...extra });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 11, 24, 12, 0) });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const overdue = activity({
  description: "Send the quote",
  follow_up_date: "2026-12-21",
  follow_up_state: "overdue",
  days_late: 3,
});
const overdueNoCount = activity({
  description: "Chase the contract",
  follow_up_date: "2026-12-23",
  follow_up_state: "overdue",
});
const today = activity({ description: "Call back", follow_up_date: "2026-12-24", follow_up_state: "upcoming" });
const tomorrow = activity({ description: "Email notes", follow_up_date: "2026-12-25", follow_up_state: "upcoming" });
const later = activity({ description: "Plan the visit", follow_up_date: "2026-12-30", follow_up_state: "upcoming" });

test("lists overdue and upcoming follow-ups with how late or when they are", () => {
  const data = dashboardData({
    follow_ups: { overdue: [overdue, overdueNoCount], upcoming: [today, tomorrow, later] },
  });
  renderWithProviders(<FollowUps data={data} onLog={() => {}} />);

  expect(screen.getByText("2 overdue")).toBeInTheDocument();
  expect(screen.getByText(/3 upcoming/)).toBeInTheDocument();
  expect(screen.getByText("3 days late")).toBeInTheDocument();
  expect(screen.getByText("1 day late")).toBeInTheDocument();
  expect(screen.getByText("Today")).toBeInTheDocument();
  expect(screen.getByText("Tomorrow")).toBeInTheDocument();
  expect(screen.getByText("30 Dec")).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: "Big deal" })).toHaveLength(5);
});

test("omits the overdue count when nothing is overdue", () => {
  const data = dashboardData({ follow_ups: { overdue: [], upcoming: [today] } });
  renderWithProviders(<FollowUps data={data} onLog={() => {}} />);
  expect(screen.queryByText(/overdue/)).toBeNull();
  expect(screen.getByText("1 upcoming")).toBeInTheDocument();
});

test("with nothing to follow up, offers to log an activity", async () => {
  vi.useRealTimers();
  const onLog = vi.fn();
  renderWithProviders(<FollowUps data={dashboardData()} onLog={onLog} />);
  expect(screen.getByText("Nothing to follow up")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Log activity" }));
  expect(onLog).toHaveBeenCalledTimes(1);
});

test("ticking a follow-up marks it done and says so", async () => {
  vi.useRealTimers();
  const calls = mockApi({
    [`PATCH /activities/${today.id}`]: { ...today, done: true },
    "GET /dashboard": dashboardData(),
  });
  const data = dashboardData({ follow_ups: { overdue: [], upcoming: [today] } });
  renderWithProviders(<FollowUps data={data} onLog={() => {}} />);

  const box = screen.getByRole("checkbox", { name: "Mark done: Call back" });
  await userEvent.click(box);

  expect(await screen.findByText("Follow-up done")).toBeInTheDocument();
  expect(box).toBeChecked();
  expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ done: true });
});

test("when the save fails the box is unticked and the error is shown", async () => {
  vi.useRealTimers();
  mockApi({ [`PATCH /activities/${today.id}`]: respond(500, { detail: "Disk full" }) });
  const data = dashboardData({ follow_ups: { overdue: [], upcoming: [today] } });
  renderWithProviders(<FollowUps data={data} onLog={() => {}} />);

  const box = screen.getByRole("checkbox", { name: "Mark done: Call back" });
  await userEvent.click(box);

  expect(await screen.findByText("Disk full")).toBeInTheDocument();
  await waitFor(() => expect(box).not.toBeChecked());
});

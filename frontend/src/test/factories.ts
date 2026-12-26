import type { Activity, Dashboard, Deal, Stage } from "../api/types";
import { DEFAULT_PROBABILITY } from "../lib/stages";

let nextId = 1;

/** The time and author fields every saved record has. No author, like sample data. */
export function authored(): Pick<Deal, "created_at" | "updated_at" | "created_by" | "updated_by"> {
  return { created_at: "2026-12-20T09:00:00", updated_at: "2026-12-20T09:00:00", created_by: null, updated_by: null };
}

export function deal(stage: Stage, value: number, position: number, extra: Partial<Deal> = {}): Deal {
  const id = nextId++;
  const probability = extra.probability ?? DEFAULT_PROBABILITY[stage];
  return {
    id,
    name: `Deal ${id}`,
    organization_id: 1,
    organization_name: "Acme",
    contact_id: null,
    contact_name: null,
    stage,
    value,
    probability,
    expected_revenue: Math.floor((value * probability + 50) / 100),
    close_date: "2027-03-01",
    late: false,
    position,
    ...authored(),
    ...extra,
  };
}

export function activity(extra: Partial<Activity> = {}): Activity {
  const id = nextId++;
  return {
    id,
    type: "note",
    contact_id: 1,
    deal_id: null,
    description: `Activity ${id}`,
    occurred_at: "2026-12-20T10:00:00",
    follow_up_date: null,
    done: false,
    follow_up_state: null,
    locked: false,
    record: { kind: "contact", id: 1, name: "Ada Lovelace" },
    created_by: null,
    updated_by: null,
    ...extra,
  };
}

/** A dashboard reply with one deal's worth of figures; override any part. */
export function dashboardData(extra: Partial<Dashboard> = {}): Dashboard {
  return {
    today: "2026-12-24",
    revenue_12m: { value: 120000, count: 3 },
    open_pipeline: { value: 50000, count: 4 },
    expected_revenue: 21000,
    won_this_month: { value: 15000, count: 1 },
    win_rate: { rate: 60, won: 3, lost: 2 },
    months: [
      { month: "2026-11-01", label: "Nov", revenue: 0, deals: 0 },
      { month: "2026-12-01", label: "Dec", revenue: 15000, deals: 1 },
    ],
    expected_this_month: 4000,
    forecast: [{ month: "2027-01-01", label: "Jan", expected: 9000 }],
    stages: [
      { stage: "new", value: 10000, count: 1, expected: 500 },
      { stage: "qualified", value: 20000, count: 1, expected: 4000 },
      { stage: "proposal", value: 0, count: 0, expected: 0 },
      { stage: "negotiation", value: 20000, count: 2, expected: 14000 },
    ],
    follow_ups: { overdue: [], upcoming: [] },
    recent: [],
    counts: { organizations: 2, contacts: 3, deals: 6 },
    ...extra,
  };
}

import type { Contact } from "../api/types";

let nextContactId = 2000;

export function contact(extra: Partial<Contact> = {}): Contact {
  const id = extra.id ?? nextContactId++;
  return {
    id,
    first_name: "Ada",
    last_name: "Lovelace",
    name: "Ada Lovelace",
    email: null,
    phone: null,
    job_title: null,
    organization_id: null,
    organization_name: null,
    status: "lead",
    ...authored(),
    ...extra,
  };
}

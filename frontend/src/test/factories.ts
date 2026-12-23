import type { Deal, Stage } from "../api/types";
import { DEFAULT_PROBABILITY } from "../lib/stages";

let nextId = 1;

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
    ...extra,
  };
}

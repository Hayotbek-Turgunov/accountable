export type Stage = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost";
export type Status = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";
export type FollowUpState = "overdue" | "upcoming" | "later" | "done" | null;

/** Who added or last changed a record: the person's display name, or null for sample data and older records. */
export type Author = { id: string; name: string } | null;

type Authored = {
  created_at: string;
  updated_at: string;
  created_by: Author;
  updated_by: Author;
};

export type Organization = Authored & {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
  open_value: number;
};

export type Contact = Authored & {
  id: number;
  first_name: string;
  last_name: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
};

export type Deal = Authored & {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  stage: Stage;
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string | null;
  late: boolean;
  position: number;
};

export type RecordRef = { kind: "contact" | "deal"; id: number; name: string };

export type Activity = {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  deal_id: number | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
  follow_up_state: FollowUpState;
  locked: boolean;
  record: RecordRef;
  days_late?: number;
  created_by: Author;
  updated_by: Author;
};

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[]; timeline: Activity[] };
export type ContactDetail = Contact & { deals: Deal[]; timeline: Activity[] };
export type DealDetail = Deal & { timeline: Activity[] };

export type Dashboard = {
  today: string;
  revenue_12m: { value: number; count: number };
  open_pipeline: { value: number; count: number };
  expected_revenue: number;
  won_this_month: { value: number; count: number };
  win_rate: { rate: number | null; won: number; lost: number };
  months: { month: string; label: string; revenue: number; deals: number }[];
  /** Expected revenue of open deals closing from today to the end of this month. */
  expected_this_month: number;
  forecast: { month: string; label: string; expected: number }[];
  stages: { stage: Stage; value: number; count: number; expected: number }[];
  follow_ups: { overdue: Activity[]; upcoming: Activity[] };
  recent: Activity[];
  counts: { organizations: number; contacts: number; deals: number };
};

export type Impact = { contacts?: number; deals?: number; activities?: number };

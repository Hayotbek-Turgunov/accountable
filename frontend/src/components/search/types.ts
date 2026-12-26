import type { Stage } from "../../api/types";

export type OrganizationHit = { id: number; name: string; industry: string | null };
export type ContactHit = {
  id: number;
  name: string;
  organization_name: string | null;
  job_title: string | null;
};
export type DealHit = { id: number; name: string; organization_name: string | null; stage: Stage };

/** What `GET /api/search` sends back: up to 5 of each kind, ordered by name. */
export type SearchResults = {
  organizations: OrganizationHit[];
  contacts: ContactHit[];
  deals: DealHit[];
};

/** The results for one search text, with the text they answer. */
export type SearchAnswer = { query: string; results: SearchResults };

export type GroupKey = keyof SearchResults;

/** One row in the dropdown, whichever kind of record it is. */
export type SearchItem = {
  key: string;
  /** Where the row is in the whole list, counting through all the groups. */
  index: number;
  id: number;
  path: string;
  name: string;
  detail: string;
};

export type SearchGroup = { key: GroupKey; heading: string; items: SearchItem[] };

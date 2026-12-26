import { STAGE_LABELS } from "../../lib/stages";
import type { SearchGroup, SearchItem, SearchResults } from "./types";

const DETAIL_SEPARATOR = " \u00b7 ";

function detailLine(parts: (string | null)[]): string {
  return parts.filter(Boolean).join(DETAIL_SEPARATOR);
}

function item(key: string, path: string, id: number, name: string, detail: string): SearchItem {
  return { key: `${key}-${id}`, index: 0, id, path, name, detail };
}

/** The groups to show, in the order Organizations, Contacts, Deals. A group with no matches is left out. */
export function groupResults(results: SearchResults): SearchGroup[] {
  const groups: SearchGroup[] = [
    {
      key: "organizations",
      heading: "Organizations",
      items: results.organizations.map((hit) =>
        item("organizations", "organizations", hit.id, hit.name, detailLine([hit.industry])),
      ),
    },
    {
      key: "contacts",
      heading: "Contacts",
      items: results.contacts.map((hit) =>
        item("contacts", "contacts", hit.id, hit.name, detailLine([hit.organization_name, hit.job_title])),
      ),
    },
    {
      key: "deals",
      heading: "Deals",
      items: results.deals.map((hit) =>
        item("deals", "deals", hit.id, hit.name, detailLine([hit.organization_name, STAGE_LABELS[hit.stage]])),
      ),
    },
  ];
  const shown = groups.filter((group) => group.items.length > 0);
  shown.flatMap((group) => group.items).forEach((row, index) => (row.index = index));
  return shown;
}

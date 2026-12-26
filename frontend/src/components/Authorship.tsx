import type { Author } from "../api/types";
import { formatDate } from "../lib/format";

type Authored = {
  created_at: string;
  updated_at: string;
  created_by: Author;
  updated_by: Author;
};

/** True once someone has changed the record after it was added (6.3 of accounts.md). */
function wasChanged({ created_at, updated_at, created_by, updated_by }: Authored): boolean {
  if (!updated_by) return false;
  return !created_by || created_by.id !== updated_by.id || created_at !== updated_at;
}

/** "Added by" and "Last changed by", in muted text, under a record's details (6.6 of accounts.md). */
export function Authorship({ record }: { record: Authored }) {
  const { created_at, updated_at, created_by, updated_by } = record;
  return (
    <div className="muted" style={{ marginTop: 16, fontSize: 13, display: "flex", flexDirection: "column", gap: 2 }}>
      <span>{created_by ? `Added by ${created_by.name}, ${formatDate(created_at)}` : "Author not recorded"}</span>
      {updated_by && wasChanged(record) && (
        <span>{`Last changed by ${updated_by.name}, ${formatDate(updated_at)}`}</span>
      )}
    </div>
  );
}

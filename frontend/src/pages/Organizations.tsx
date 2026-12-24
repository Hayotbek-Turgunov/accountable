import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useOrganizations } from "../api/hooks";
import type { Organization } from "../api/types";
import { DeleteRecord } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { SearchBox } from "../components/SearchBox";
import { OrganizationForm } from "../forms/OrganizationForm";
import { money, plural } from "../lib/format";

const columns: Column<Organization>[] = [
  { id: "name", header: "Name", value: (o) => o.name, strong: true },
  { id: "industry", header: "Industry", value: (o) => o.industry },
  {
    id: "website",
    header: "Website",
    value: (o) => o.website,
    cell: (o) =>
      o.website && (
        <a
          href={o.website.startsWith("http") ? o.website : `https://${o.website}`}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          {o.website}
        </a>
      ),
  },
  {
    id: "contacts",
    header: "Contacts",
    value: (o) => o.contact_count,
    numeric: true,
    cell: (o) => <span className="mono">{o.contact_count}</span>,
  },
  {
    id: "deals",
    header: "Open deals",
    value: (o) => o.open_deal_count,
    numeric: true,
    cell: (o) => <span className="mono">{o.open_deal_count}</span>,
  },
  {
    id: "pipeline",
    header: "Open pipeline",
    value: (o) => o.open_value,
    numeric: true,
    cell: (o) => <span className="mono">{money(o.open_value)}</span>,
  },
];

export default function Organizations() {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Organization | "new" | null>(null);
  const [deleting, setDeleting] = useState<Organization | null>(null);
  const navigate = useNavigate();
  const { data, isPending } = useOrganizations(q);
  const rows = data ?? [];
  const isEmpty = !isPending && !q && rows.length === 0;

  return (
    <>
      <PageHeader
        eyebrow={data && !q ? plural(rows.length, "organization") : "The companies you deal with"}
        title="Organizations"
        actions={
          <button type="button" className="btn" onClick={() => setEditing("new")}>
            New organization
          </button>
        }
      />
      <section className="panel">
        {isEmpty ? (
          <EmptyState
            title="No organizations yet"
            text="Add the companies you do business with."
            action={
              <button type="button" className="btn" onClick={() => setEditing("new")}>
                Add your first organization
              </button>
            }
          />
        ) : (
          <>
            <div className="toolbar">
              <SearchBox placeholder="Search by name, website or industry" onSearch={setQ} />
            </div>
            {isPending ? (
              <div className="loading">Loading...</div>
            ) : (
              <DataTable
                label="Organizations"
                rows={rows}
                columns={columns}
                defaultSort={{ id: "name" }}
                onRowClick={(o) => navigate(`/organizations/${o.id}`)}
                onEdit={setEditing}
                onDelete={setDeleting}
                rowName={(o) => o.name}
                empty={`No organizations match "${q}".`}
              />
            )}
          </>
        )}
      </section>
      {editing && (
        <OrganizationForm organization={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />
      )}
      {deleting && (
        <DeleteRecord
          kind="organizations"
          id={deleting.id}
          name={deleting.name}
          onDone={() => setDeleting(null)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}

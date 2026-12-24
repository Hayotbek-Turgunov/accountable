import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useDeals } from "../api/hooks";
import type { Deal } from "../api/types";
import { LateChip, StageChip } from "../components/Chip";
import { DeleteRecord } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { SearchBox } from "../components/SearchBox";
import { DealForm } from "../forms/DealForm";
import { formatDate, money, plural } from "../lib/format";
import { STAGES } from "../lib/stages";

const columns: Column<Deal>[] = [
  { id: "name", header: "Name", value: (d) => d.name, strong: true },
  {
    id: "organization",
    header: "Organization",
    value: (d) => d.organization_name,
    cell: (d) =>
      d.organization_id ? (
        <Link to={`/organizations/${d.organization_id}`} onClick={(e) => e.stopPropagation()}>
          {d.organization_name}
        </Link>
      ) : (
        <span className="muted">No organization</span>
      ),
  },
  {
    id: "contact",
    header: "Main contact",
    value: (d) => d.contact_name,
    cell: (d) =>
      d.contact_id && (
        <Link to={`/contacts/${d.contact_id}`} onClick={(e) => e.stopPropagation()}>
          {d.contact_name}
        </Link>
      ),
  },
  { id: "stage", header: "Stage", value: (d) => STAGES.indexOf(d.stage), cell: (d) => <StageChip stage={d.stage} /> },
  {
    id: "value",
    header: "Value",
    value: (d) => d.value,
    numeric: true,
    cell: (d) => <span className="mono">{money(d.value)}</span>,
  },
  {
    id: "probability",
    header: "Probability",
    value: (d) => d.probability,
    numeric: true,
    cell: (d) => <span className="mono">{d.probability}%</span>,
  },
  {
    id: "expected",
    header: "Expected",
    value: (d) => d.expected_revenue,
    numeric: true,
    cell: (d) => <span className="mono">{money(d.expected_revenue)}</span>,
  },
  {
    id: "close_date",
    header: "Close date",
    value: (d) => d.close_date,
    cell: (d) => (
      <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
        <span className="mono">{formatDate(d.close_date)}</span>
        {d.late && <LateChip />}
      </span>
    ),
  },
];

export default function Deals() {
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Deal | "new" | null>(null);
  const [deleting, setDeleting] = useState<Deal | null>(null);
  const navigate = useNavigate();
  const { data, isPending } = useDeals(q);
  const rows = data ?? [];
  const isEmpty = !isPending && !q && rows.length === 0;
  const late = rows.filter((d) => d.late).length;

  return (
    <>
      <PageHeader
        eyebrow={data && !q ? `${plural(rows.length, "deal")}${late ? ` · ${late} late` : ""}` : "Your potential sales"}
        title="Deals"
        actions={
          <button type="button" className="btn" onClick={() => setEditing("new")}>
            New deal
          </button>
        }
      />
      <section className="panel">
        {isEmpty ? (
          <EmptyState
            title="No deals yet"
            text="Add a potential sale to start your pipeline."
            action={
              <button type="button" className="btn" onClick={() => setEditing("new")}>
                Add your first deal
              </button>
            }
          />
        ) : (
          <>
            <div className="toolbar">
              <SearchBox placeholder="Search deals by name" onSearch={setQ} />
            </div>
            {isPending ? (
              <div className="loading">Loading...</div>
            ) : (
              <DataTable
                label="Deals"
                rows={rows}
                columns={columns}
                defaultSort={{ id: "close_date" }}
                onRowClick={(d) => navigate(`/deals/${d.id}`)}
                onEdit={setEditing}
                onDelete={setDeleting}
                rowName={(d) => d.name}
                empty={`No deals match "${q}".`}
              />
            )}
          </>
        )}
      </section>
      {editing && <DealForm deal={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteRecord
          kind="deals"
          id={deleting.id}
          name={deleting.name}
          onDone={() => setDeleting(null)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}

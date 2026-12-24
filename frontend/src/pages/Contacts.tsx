import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useContacts } from "../api/hooks";
import type { Contact, Status } from "../api/types";
import { StatusChip } from "../components/Chip";
import { DeleteRecord } from "../components/ConfirmDelete";
import { DataTable, type Column } from "../components/DataTable";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { SearchBox } from "../components/SearchBox";
import { ContactForm } from "../forms/ContactForm";
import { plural } from "../lib/format";

const STATUS_ORDER: Record<Status, number> = { lead: 0, qualified: 1, customer: 2 };

const columns: Column<Contact>[] = [
  { id: "name", header: "Name", value: (c) => c.name, strong: true },
  {
    id: "organization",
    header: "Organization",
    value: (c) => c.organization_name,
    cell: (c) =>
      c.organization_id ? (
        <Link to={`/organizations/${c.organization_id}`} onClick={(e) => e.stopPropagation()}>
          {c.organization_name}
        </Link>
      ) : (
        <span className="muted">No organization</span>
      ),
  },
  { id: "job_title", header: "Job title", value: (c) => c.job_title },
  { id: "email", header: "Email", value: (c) => c.email },
  { id: "phone", header: "Phone", value: (c) => c.phone, cell: (c) => <span className="mono">{c.phone}</span> },
  {
    id: "status",
    header: "Status",
    value: (c) => STATUS_ORDER[c.status],
    cell: (c) => <StatusChip status={c.status} />,
  },
];

const FILTERS: { value: Status | "all"; label: string }[] = [
  { value: "all", label: "All" },
  { value: "lead", label: "Leads" },
  { value: "qualified", label: "Qualified" },
  { value: "customer", label: "Customers" },
];

export default function Contacts() {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<Status | "all">("all");
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const navigate = useNavigate();
  const { data, isPending } = useContacts(q);
  const all = useMemo(() => data ?? [], [data]);
  const rows = useMemo(() => (status === "all" ? all : all.filter((c) => c.status === status)), [all, status]);
  const counts = useMemo(() => {
    const result: Record<string, number> = { all: all.length, lead: 0, qualified: 0, customer: 0 };
    for (const c of all) result[c.status] += 1;
    return result;
  }, [all]);
  const isEmpty = !isPending && !q && all.length === 0;

  return (
    <>
      <PageHeader
        eyebrow={data && !q ? plural(all.length, "contact") : "Leads, qualified contacts and customers"}
        title="Contacts"
        actions={
          <button type="button" className="btn" onClick={() => setEditing("new")}>
            New contact
          </button>
        }
      />
      <section className="panel">
        {isEmpty ? (
          <EmptyState
            title="No contacts yet"
            text="Add the people you deal with: leads, qualified contacts and customers."
            action={
              <button type="button" className="btn" onClick={() => setEditing("new")}>
                Add your first contact
              </button>
            }
          />
        ) : (
          <>
            <div className="toolbar">
              <SearchBox placeholder="Search by name, email or job title" onSearch={setQ} />
              <div className="seg" role="group" aria-label="Filter by status">
                {FILTERS.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    aria-pressed={status === f.value}
                    onClick={() => setStatus(f.value)}
                  >
                    {f.label} <span className="count">{counts[f.value]}</span>
                  </button>
                ))}
              </div>
            </div>
            {isPending ? (
              <div className="loading">Loading...</div>
            ) : (
              <DataTable
                label="Contacts"
                rows={rows}
                columns={columns}
                defaultSort={{ id: "name" }}
                onRowClick={(c) => navigate(`/contacts/${c.id}`)}
                onEdit={setEditing}
                onDelete={setDeleting}
                rowName={(c) => c.name}
                empty={q ? `No contacts match "${q}".` : "No contacts with this status."}
              />
            )}
          </>
        )}
      </section>
      {editing && <ContactForm contact={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <DeleteRecord
          kind="contacts"
          id={deleting.id}
          name={deleting.name}
          onDone={() => setDeleting(null)}
          onCancel={() => setDeleting(null)}
        />
      )}
    </>
  );
}

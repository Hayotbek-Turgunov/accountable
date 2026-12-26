import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useContact } from "../api/hooks";
import { ActivityForm } from "../components/ActivityForm";
import { Authorship } from "../components/Authorship";
import { LateChip, StageChip, StatusChip } from "../components/Chip";
import { DeleteRecord } from "../components/ConfirmDelete";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { Detail, RecordState } from "../components/RecordShell";
import { Timeline } from "../components/Timeline";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { money } from "../lib/format";

export default function ContactPage() {
  const id = Number(useParams().id);
  const { data: contact, isPending, error } = useContact(id);
  const [open, setOpen] = useState<"edit" | "delete" | "log" | "deal" | null>(null);
  const navigate = useNavigate();
  if (!contact) return <RecordState isPending={isPending} error={error} noun="contact" back="/contacts" />;

  return (
    <>
      <PageHeader
        eyebrow={<Link to="/contacts">Contacts</Link>}
        title={contact.name}
        actions={
          <>
            <button type="button" className="btn secondary" onClick={() => setOpen("delete")}>
              Delete
            </button>
            <button type="button" className="btn secondary" onClick={() => setOpen("edit")}>
              Edit
            </button>
            <button type="button" className="btn" onClick={() => setOpen("log")}>
              Log activity
            </button>
          </>
        }
      />
      <div className="record-layout">
        <div className="record-side">
          <section className="panel" aria-label="Details">
            <dl className="details">
              <Detail label="Status">
                <StatusChip status={contact.status} />
              </Detail>
              <Detail label="Organization">
                {contact.organization_id ? (
                  <Link to={`/organizations/${contact.organization_id}`}>{contact.organization_name}</Link>
                ) : (
                  <span className="muted">No organization</span>
                )}
              </Detail>
              <Detail label="Job title">{contact.job_title}</Detail>
              <Detail label="Email">{contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}</Detail>
              <Detail label="Phone">{contact.phone && <span className="mono">{contact.phone}</span>}</Detail>
            </dl>
            <Authorship record={contact} />
          </section>
          <section className="panel" aria-label="Deals">
            <div className="panel-head">
              <h2>Deals</h2>
              {contact.organization_id && (
                <button type="button" className="btn quiet small" onClick={() => setOpen("deal")}>
                  <Plus size={15} /> Add deal
                </button>
              )}
            </div>
            {contact.deals.length === 0 ? (
              <EmptyState title="Not the main contact on any deal" compact />
            ) : (
              <ul className="link-list">
                {contact.deals.map((d) => (
                  <li key={d.id}>
                    <Link to={`/deals/${d.id}`}>
                      <span>
                        {d.name}
                        <div className="meta mono">{money(d.value)}</div>
                      </span>
                      <span style={{ display: "inline-flex", gap: 6 }}>
                        {d.late && <LateChip />}
                        <StageChip stage={d.stage} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <section className="panel" aria-label="Activity">
          <div className="panel-head">
            <div>
              <h2>Activity</h2>
              <div className="sub">Their own, plus their deals', newest first</div>
            </div>
            <button type="button" className="btn quiet small" onClick={() => setOpen("log")}>
              <Plus size={15} /> Log activity
            </button>
          </div>
          <Timeline
            items={contact.timeline}
            current={{ kind: "contact", id: contact.id }}
            emptyText="No activity yet"
          />
        </section>
      </div>
      {open === "edit" && <ContactForm contact={contact} onClose={() => setOpen(null)} />}
      {open === "log" && <ActivityForm contactId={contact.id} onClose={() => setOpen(null)} />}
      {open === "deal" && (
        <DealForm
          organizationId={contact.organization_id ?? undefined}
          contactId={contact.id}
          onClose={() => setOpen(null)}
        />
      )}
      {open === "delete" && (
        <DeleteRecord
          kind="contacts"
          id={contact.id}
          name={contact.name}
          onCancel={() => setOpen(null)}
          onDone={() => navigate("/contacts")}
        />
      )}
    </>
  );
}

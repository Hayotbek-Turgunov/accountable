import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useOrganization } from "../api/hooks";
import { Authorship } from "../components/Authorship";
import { LateChip, StageChip, StatusChip } from "../components/Chip";
import { DeleteRecord } from "../components/ConfirmDelete";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { Detail, RecordState } from "../components/RecordShell";
import { Timeline } from "../components/Timeline";
import { ContactForm } from "../forms/ContactForm";
import { DealForm } from "../forms/DealForm";
import { OrganizationForm } from "../forms/OrganizationForm";
import { money, plural } from "../lib/format";

export default function OrganizationPage() {
  const id = Number(useParams().id);
  const { data: org, isPending, error } = useOrganization(id);
  const [open, setOpen] = useState<"edit" | "delete" | "contact" | "deal" | null>(null);
  const navigate = useNavigate();
  if (!org) return <RecordState isPending={isPending} error={error} noun="organization" back="/organizations" />;

  const website = org.website && (org.website.startsWith("http") ? org.website : `https://${org.website}`);
  return (
    <>
      <PageHeader
        eyebrow={<Link to="/organizations">Organizations</Link>}
        title={org.name}
        actions={
          <>
            <button type="button" className="btn secondary" onClick={() => setOpen("delete")}>
              Delete
            </button>
            <button type="button" className="btn" onClick={() => setOpen("edit")}>
              Edit
            </button>
          </>
        }
      />
      <div className="record-layout">
        <div className="record-side">
          <section className="panel" aria-label="Details">
            <dl className="details">
              <Detail label="Industry">{org.industry}</Detail>
              <Detail label="Website">
                {website && (
                  <a href={website} target="_blank" rel="noreferrer">
                    {org.website}
                  </a>
                )}
              </Detail>
              <Detail label="Open pipeline">
                <span className="mono">{money(org.open_value)}</span>{" "}
                <span className="muted">in {plural(org.open_deal_count, "open deal")}</span>
              </Detail>
              <Detail label="Notes">{org.notes && <span className="notes">{org.notes}</span>}</Detail>
            </dl>
            <Authorship record={org} />
          </section>
          <section className="panel" aria-label="Contacts">
            <div className="panel-head">
              <h2>Contacts</h2>
              <button type="button" className="btn quiet small" onClick={() => setOpen("contact")}>
                <Plus size={15} /> Add contact
              </button>
            </div>
            {org.contacts.length === 0 ? (
              <EmptyState title="No contacts yet" compact />
            ) : (
              <ul className="link-list">
                {org.contacts.map((c) => (
                  <li key={c.id}>
                    <Link to={`/contacts/${c.id}`}>
                      <span>
                        {c.name}
                        <div className="meta">{c.job_title}</div>
                      </span>
                      <StatusChip status={c.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="panel" aria-label="Deals">
            <div className="panel-head">
              <h2>Deals</h2>
              <button type="button" className="btn quiet small" onClick={() => setOpen("deal")}>
                <Plus size={15} /> Add deal
              </button>
            </div>
            {org.deals.length === 0 ? (
              <EmptyState title="No deals yet" compact />
            ) : (
              <ul className="link-list">
                {org.deals.map((d) => (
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
              <div className="sub">Everything on its contacts and deals, newest first</div>
            </div>
          </div>
          <Timeline items={org.timeline} emptyText="No activity yet" />
        </section>
      </div>
      {open === "edit" && <OrganizationForm organization={org} onClose={() => setOpen(null)} />}
      {open === "contact" && <ContactForm organizationId={org.id} onClose={() => setOpen(null)} />}
      {open === "deal" && <DealForm organizationId={org.id} onClose={() => setOpen(null)} />}
      {open === "delete" && (
        <DeleteRecord
          kind="organizations"
          id={org.id}
          name={org.name}
          onCancel={() => setOpen(null)}
          onDone={() => navigate("/organizations")}
        />
      )}
    </>
  );
}

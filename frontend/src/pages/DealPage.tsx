import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useDeal, useMoveDeal, useRefreshAll } from "../api/hooks";
import type { Stage } from "../api/types";
import { ActivityForm } from "../components/ActivityForm";
import { Authorship } from "../components/Authorship";
import { LateChip, StageChip } from "../components/Chip";
import { DeleteRecord } from "../components/ConfirmDelete";
import { PageHeader } from "../components/PageHeader";
import { Detail, RecordState } from "../components/RecordShell";
import { Timeline } from "../components/Timeline";
import { useToast } from "../components/Toast";
import { DealForm } from "../forms/DealForm";
import { formatDate, money } from "../lib/format";
import { STAGE_COLORS, STAGE_LABELS, STAGES } from "../lib/stages";

export default function DealPage() {
  const id = Number(useParams().id);
  const { data: deal, isPending, error } = useDeal(id);
  const [open, setOpen] = useState<"edit" | "delete" | "log" | null>(null);
  const navigate = useNavigate();
  const refresh = useRefreshAll();
  const move = useMoveDeal();
  const notify = useToast();
  if (!deal) return <RecordState isPending={isPending} error={error} noun="deal" back="/deals" />;

  // The same stage change path as the board: the deal goes to the top of its new column.
  function changeStage(stage: Stage) {
    if (!deal || stage === deal.stage) return;
    move.mutate(
      { id: deal.id, stage, index: 0 },
      {
        onSuccess: () => {
          notify(`Moved to ${STAGE_LABELS[stage]}`);
          refresh();
        },
        onError: (e) => notify(e.message, "error"),
      },
    );
  }

  return (
    <>
      <PageHeader
        eyebrow={<Link to="/deals">Deals</Link>}
        title={deal.name}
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
      <section className="panel" aria-label="Stage">
        <div className="panel-head" style={{ marginBottom: 0 }}>
          <h2>Stage</h2>
          <div className="seg" role="group" aria-label="Change stage">
            {STAGES.map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={deal.stage === s}
                disabled={move.isPending}
                onClick={() => changeStage(s)}
              >
                <span className="chip-dot" style={{ background: STAGE_COLORS[s] }} />
                {STAGE_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      </section>
      <div className="record-layout">
        <div className="record-side">
          <section className="panel" aria-label="Details">
            <dl className="details">
              <Detail label="Stage">
                <span style={{ display: "inline-flex", gap: 6 }}>
                  <StageChip stage={deal.stage} />
                  {deal.late && <LateChip />}
                </span>
              </Detail>
              <Detail label="Value">
                <span className="mono">{money(deal.value)}</span>
              </Detail>
              <Detail label="Probability">
                <span className="mono">{deal.probability}%</span>
              </Detail>
              <Detail label="Expected revenue">
                <span className="mono">{money(deal.expected_revenue)}</span>
              </Detail>
              <Detail label={deal.stage === "won" ? "Closed" : "Expected close"}>
                {deal.close_date && <span className="mono">{formatDate(deal.close_date)}</span>}
              </Detail>
              <Detail label="Organization">
                {deal.organization_id ? (
                  <Link to={`/organizations/${deal.organization_id}`}>{deal.organization_name}</Link>
                ) : (
                  <span className="muted">No organization</span>
                )}
              </Detail>
              <Detail label="Main contact">
                {deal.contact_id ? (
                  <Link to={`/contacts/${deal.contact_id}`}>{deal.contact_name}</Link>
                ) : (
                  <span className="muted">No main contact</span>
                )}
              </Detail>
            </dl>
            <Authorship record={deal} />
          </section>
        </div>
        <section className="panel" aria-label="Activity">
          <div className="panel-head">
            <div>
              <h2>Activity</h2>
              <div className="sub">Newest first</div>
            </div>
            <button type="button" className="btn quiet small" onClick={() => setOpen("log")}>
              <Plus size={15} /> Log activity
            </button>
          </div>
          <Timeline items={deal.timeline} current={{ kind: "deal", id: deal.id }} emptyText="No activity yet" />
        </section>
      </div>
      {open === "edit" && <DealForm deal={deal} onClose={() => setOpen(null)} />}
      {open === "log" && <ActivityForm dealId={deal.id} onClose={() => setOpen(null)} />}
      {open === "delete" && (
        <DeleteRecord
          kind="deals"
          id={deal.id}
          name={deal.name}
          onCancel={() => setOpen(null)}
          onDone={() => navigate("/deals")}
        />
      )}
    </>
  );
}

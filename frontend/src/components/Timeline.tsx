import { ArrowRightLeft, Check, Mail, Pencil, Phone, StickyNote, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useDeleteActivity, useSaveActivity } from "../api/hooks";
import type { Activity } from "../api/types";
import { formatDateTime, shortDate } from "../lib/format";
import { ActivityForm } from "./ActivityForm";
import { Chip } from "./Chip";
import { ConfirmDelete } from "./ConfirmDelete";
import { EmptyState } from "./EmptyState";
import { useToast } from "./Toast";

export const ACTIVITY_COLORS: Record<Activity["type"], string> = {
  note: "var(--marigold)",
  call: "var(--sea-green)",
  email: "var(--cerulean)",
  stage_change: "var(--ink)",
};

const ICONS = { note: StickyNote, call: Phone, email: Mail, stage_change: ArrowRightLeft };
const TYPE_LABELS = { note: "Note", call: "Call", email: "Email", stage_change: "Stage change" };

export function FollowUpChip({ activity }: { activity: Activity }) {
  if (!activity.follow_up_date) return null;
  const date = shortDate(activity.follow_up_date);
  switch (activity.follow_up_state) {
    case "overdue":
      return <Chip tone="raspberry">Overdue · {date}</Chip>;
    case "upcoming":
      return <Chip tone="cerulean">Upcoming · {date}</Chip>;
    case "done":
      return <Chip tone="sea">Done · {date}</Chip>;
    default:
      return <Chip tone="grey">Follow up {date}</Chip>;
  }
}

export function RecordLink({ activity }: { activity: Activity }) {
  const { record } = activity;
  return <Link to={`/${record.kind === "deal" ? "deals" : "contacts"}/${record.id}`}>{record.name}</Link>;
}

type Props = {
  items: Activity[];
  /** Label entries that belong to a record other than this one. */
  current?: { kind: "contact" | "deal"; id: number };
  emptyText?: string;
};

export function Timeline({ items, current, emptyText = "Nothing logged yet." }: Props) {
  const [editing, setEditing] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const remove = useDeleteActivity();
  const save = useSaveActivity();
  const notify = useToast();

  if (items.length === 0) return <EmptyState title={emptyText} compact />;

  return (
    <>
      <ol className="timeline" aria-label="Timeline">
        {items.map((a) => {
          const Icon = ICONS[a.type];
          const showRecord = !current || current.kind !== a.record.kind || current.id !== a.record.id;
          return (
            <li key={a.id} className="timeline-item" data-activity-id={a.id}>
              <span
                className={`timeline-icon ${a.type}`}
                style={
                  a.type === "stage_change"
                    ? undefined
                    : {
                        background: ACTIVITY_COLORS[a.type],
                        color: a.type === "email" ? "var(--white)" : "var(--midnight)",
                      }
                }
                title={TYPE_LABELS[a.type]}
              >
                <Icon size={15} strokeWidth={2.2} aria-hidden="true" />
                <span className="visually-hidden">{TYPE_LABELS[a.type]}</span>
              </span>
              <div className="timeline-body">
                <div className="desc">{a.description}</div>
                <div className="meta">
                  {a.created_by && <span>{a.created_by.name}</span>}
                  <span className="mono" style={{ fontSize: 12 }}>
                    {formatDateTime(a.occurred_at)}
                  </span>
                  {showRecord && (
                    <span>
                      {a.record.kind === "deal" ? "Deal" : "Contact"}: <RecordLink activity={a} />
                    </span>
                  )}
                  <FollowUpChip activity={a} />
                </div>
              </div>
              {!a.locked && (
                <div className="timeline-actions">
                  {a.follow_up_date && !a.done && (
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Mark done: ${a.description}`}
                      title="Mark done"
                      onClick={() =>
                        save.mutate(
                          { id: a.id, body: { done: true } },
                          {
                            onSuccess: () => notify("Follow-up done"),
                            onError: (error) => notify(error.message, "error"),
                          },
                        )
                      }
                    >
                      <Check size={16} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-btn"
                    aria-label={`Edit activity: ${a.description}`}
                    title="Edit"
                    onClick={() => setEditing(a)}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={`Delete activity: ${a.description}`}
                    title="Delete"
                    onClick={() => setDeleting(a)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {editing && <ActivityForm activity={editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDelete
          kind="activities"
          name={deleting.description}
          impact={{}}
          busy={remove.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() =>
            remove.mutate(deleting.id, {
              onSuccess: () => {
                notify("Activity deleted");
                setDeleting(null);
              },
              onError: (error) => notify(error.message, "error"),
            })
          }
        />
      )}
    </>
  );
}

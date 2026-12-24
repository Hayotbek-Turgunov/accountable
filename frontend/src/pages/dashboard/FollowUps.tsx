import { useState } from "react";
import type { Activity, Dashboard } from "../../api/types";
import { useSaveActivity } from "../../api/hooks";
import { EmptyState } from "../../components/EmptyState";
import { RecordLink } from "../../components/Timeline";
import { useToast } from "../../components/Toast";
import { daysFromToday, plural, shortDate } from "../../lib/format";

function when(a: Activity) {
  if (a.follow_up_state === "overdue") return `${plural(a.days_late ?? -daysFromToday(a.follow_up_date!), "day")} late`;
  const days = daysFromToday(a.follow_up_date!);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return shortDate(a.follow_up_date!);
}

export function FollowUps({ data, onLog }: { data: Dashboard; onLog: () => void }) {
  const save = useSaveActivity();
  const notify = useToast();
  // The item being marked done. Its box is unticked again if the save fails.
  const [ticked, setTicked] = useState<number | null>(null);
  const { overdue, upcoming } = data.follow_ups;
  const items = [...overdue, ...upcoming];

  return (
    <section className="panel" aria-label="Follow-ups">
      <div className="panel-head">
        <h2>Follow-ups</h2>
        <span className="sub">
          {overdue.length > 0 && <b style={{ color: "var(--raspberry-strong)" }}>{overdue.length} overdue</b>}
          {overdue.length > 0 && " · "}
          {upcoming.length} upcoming
        </span>
      </div>
      {items.length === 0 ? (
        <EmptyState
          title="Nothing to follow up"
          text="Give an activity a follow-up date and it shows here."
          compact
          action={
            <button type="button" className="btn small" onClick={onLog}>
              Log activity
            </button>
          }
        />
      ) : (
        <div>
          {items.map((a) => (
            <div
              key={a.id}
              className={`task ${a.follow_up_state === "overdue" ? "overdue" : ""}`}
              data-state={a.follow_up_state}
            >
              <input
                type="checkbox"
                className="box"
                aria-label={`Mark done: ${a.description}`}
                checked={ticked === a.id}
                disabled={save.isPending}
                onChange={() => {
                  setTicked(a.id);
                  save.mutate(
                    { id: a.id, body: { done: true } },
                    {
                      onSuccess: () => notify("Follow-up done"),
                      onError: (error) => {
                        setTicked(null);
                        notify(error.message, "error");
                      },
                    },
                  );
                }}
              />
              <div>
                <b>{a.description}</b>
                <div className="meta">
                  <RecordLink activity={a} />
                  <span className="d">{when(a)}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

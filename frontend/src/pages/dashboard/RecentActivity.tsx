import type { Dashboard } from "../../api/types";
import { EmptyState } from "../../components/EmptyState";
import { ACTIVITY_COLORS, RecordLink } from "../../components/Timeline";
import { relativeTime } from "../../lib/format";

export function RecentActivity({ data, onLog }: { data: Dashboard; onLog: () => void }) {
  const columns = [data.recent.slice(0, 5), data.recent.slice(5, 10)];
  return (
    <section className="panel" aria-label="Recent activity">
      <div className="panel-head">
        <h2>Recent activity</h2>
        <span className="sub">Latest 10</span>
      </div>
      {data.recent.length === 0 ? (
        <EmptyState
          title="No activity yet"
          text="Calls, emails, notes and stage changes show up here."
          compact
          action={
            <button type="button" className="btn small" onClick={onLog}>
              Log activity
            </button>
          }
        />
      ) : (
        <div className="feed-cols">
          {columns.map((items, i) => (
            <ol key={i} className="feed">
              {items.map((a) => (
                <li key={a.id}>
                  <i style={{ background: ACTIVITY_COLORS[a.type] }} />
                  <b>{a.description}</b>
                  <span>
                    <RecordLink activity={a} /> · {a.created_by ? `${a.created_by.name} · ` : ""}
                    {relativeTime(a.occurred_at)}
                  </span>
                </li>
              ))}
            </ol>
          ))}
        </div>
      )}
    </section>
  );
}

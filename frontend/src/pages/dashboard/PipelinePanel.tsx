import { Link } from "react-router-dom";
import type { Dashboard } from "../../api/types";
import { money, plural } from "../../lib/format";
import { STAGE_COLORS, STAGE_LABELS } from "../../lib/stages";

export function PipelinePanel({ data, onAdd }: { data: Dashboard; onAdd: () => void }) {
  const total = data.stages.reduce((sum, s) => sum + s.value, 0);
  return (
    <section className="panel" aria-label="Pipeline">
      <div className="panel-head">
        <div>
          <h2>Pipeline</h2>
          <div className="sub">Value now at each stage</div>
        </div>
        <Link to="/pipeline" style={{ fontWeight: 600 }}>
          Open the board
        </Link>
      </div>
      {total > 0 ? (
        <div className="pipe-bar" role="img" aria-label="Open pipeline by stage" data-testid="split-bar">
          {data.stages
            .filter((s) => s.value > 0)
            .map((s) => {
              const share = Math.round((s.value / total) * 100);
              return (
                <div
                  key={s.stage}
                  style={{
                    flex: s.value,
                    background: STAGE_COLORS[s.stage],
                    color: s.stage === "negotiation" ? "var(--white)" : undefined,
                  }}
                  title={`${STAGE_LABELS[s.stage]}: ${money(s.value)} (${share}%)`}
                >
                  {share >= 5 ? `${share}%` : ""}
                </div>
              );
            })}
        </div>
      ) : (
        <div
          className="pipe-bar"
          style={{ background: "var(--page)", justifyContent: "center", alignItems: "center", gap: 12 }}
        >
          <span className="muted">No open deals yet</span>
          <button type="button" className="btn small" onClick={onAdd}>
            New deal
          </button>
        </div>
      )}
      <div className="stage-cards">
        {data.stages.map((s) => (
          <Link key={s.stage} to="/pipeline" className="stage-card" data-testid={`stage-${s.stage}`}>
            <div className="n">
              <i style={{ background: STAGE_COLORS[s.stage] }} />
              {STAGE_LABELS[s.stage]}
            </div>
            <b>{money(s.value)}</b>
            <small>
              {plural(s.count, "deal")} · expected <span className="mono">{money(s.expected)}</span>
            </small>
          </Link>
        ))}
        <Link to="/pipeline" className="stage-card won" data-testid="stage-won">
          <div className="n">
            <i style={{ background: "var(--sea-green)" }} />
            Won, 12 months
          </div>
          <b>{money(data.revenue_12m.value)}</b>
          <small>
            <span className="mono">{data.revenue_12m.count}</span> {data.revenue_12m.count === 1 ? "deal" : "deals"}
          </small>
        </Link>
      </div>
    </section>
  );
}

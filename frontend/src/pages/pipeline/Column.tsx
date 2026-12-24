import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { Deal, Stage } from "../../api/types";
import { money } from "../../lib/format";
import { columnTotals, isOpen, STAGE_COLORS, STAGE_LABELS } from "../../lib/stages";
import { DealCard } from "./DealCard";

type Props = { stage: Stage; deals: Deal[]; onAdd: (stage: Stage) => void; onOpen: (deal: Deal) => void };

export function Column({ stage, deals, onAdd, onOpen }: Props) {
  const { setNodeRef } = useDroppable({ id: `column:${stage}`, data: { stage } });
  const totals = columnTotals(deals);
  return (
    <section className="column" aria-label={`${STAGE_LABELS[stage]} column`} data-stage={stage}>
      <header className="column-head">
        <div className="column-title">
          <span className="dot" style={{ background: STAGE_COLORS[stage] }} />
          {STAGE_LABELS[stage]}
          <span className="count" data-testid="column-count">
            {totals.count}
          </span>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Add a deal to ${STAGE_LABELS[stage]}`}
            title="New deal"
            onClick={() => onAdd(stage)}
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="column-figures">
          <b data-testid="column-value">{money(totals.value)}</b>
          <div>
            {isOpen(stage) ? (
              <>
                expected{" "}
                <span className="mono" data-testid="column-expected">
                  {money(totals.expected)}
                </span>
              </>
            ) : stage === "won" ? (
              "won"
            ) : (
              "lost"
            )}
          </div>
        </div>
      </header>
      <SortableContext id={stage} items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="column-cards" data-testid="column-cards">
          {deals.map((deal) => (
            <DealCard key={deal.id} deal={deal} onOpen={onOpen} />
          ))}
          {deals.length === 0 && <div className="column-empty">Drop a deal here</div>}
        </div>
      </SortableContext>
    </section>
  );
}

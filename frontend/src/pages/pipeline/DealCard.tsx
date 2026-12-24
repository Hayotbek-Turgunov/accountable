import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import type { Deal } from "../../api/types";
import { LateChip } from "../../components/Chip";
import { money, shortDate } from "../../lib/format";

export function DealCardBody({ deal }: { deal: Deal }) {
  return (
    <>
      <div className="name">{deal.name}</div>
      <div className="org">{deal.organization_name ?? "No organization"}</div>
      <div className="foot">
        <span className="value">{money(deal.value)}</span>
        {deal.close_date && <span className="date">{shortDate(deal.close_date)}</span>}
      </div>
      {deal.late && (
        <div>
          <LateChip />
        </div>
      )}
    </>
  );
}

export function DealCard({ deal, onOpen }: { deal: Deal; onOpen: (deal: Deal) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
    data: { stage: deal.stage },
  });
  return (
    <div
      ref={setNodeRef}
      className={`deal-card ${isDragging ? "dragging" : ""}`}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      data-deal-id={deal.id}
      aria-label={deal.name}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(deal)}
      onKeyDown={(event) => {
        if (event.key === "Enter") onOpen(deal);
        listeners?.onKeyDown?.(event);
      }}
    >
      <DealCardBody deal={deal} />
    </div>
  );
}

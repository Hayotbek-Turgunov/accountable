import {
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMoveDeal, useRefreshAll } from "../../api/hooks";
import type { Deal, Stage } from "../../api/types";
import { useToast } from "../../components/Toast";
import { money } from "../../lib/format";
import { boardTotals, groupByStage, moveDeal, placeAt, STAGES } from "../../lib/stages";
import { Column } from "./Column";
import { DealCardBody } from "./DealCard";

export const BOARD_KEY = ["deals", "list", ""] as const;

/**
 * Moves the deal in the query cache straight away, so the board and its totals change at once,
 * then saves. `onApplied` runs once the cache shows the move. If the save fails, only this deal
 * goes back to where it was (other moves made meanwhile stay) and the error is passed on.
 */
export async function moveInCache(
  client: QueryClient,
  dealId: number,
  stage: Stage,
  index: number,
  save: () => Promise<unknown>,
  onApplied?: () => void,
): Promise<void> {
  let before: Deal[] | undefined;
  try {
    await client.cancelQueries({ queryKey: BOARD_KEY });
    before = client.getQueryData<Deal[]>(BOARD_KEY);
    if (before) client.setQueryData<Deal[]>(BOARD_KEY, moveDeal(before, dealId, stage, index));
  } finally {
    onApplied?.();
  }
  const original = before?.find((d) => d.id === dealId);
  if (!before || !original) return;
  const originalIndex = groupByStage(before)[original.stage].findIndex((d) => d.id === dealId);
  try {
    await save();
  } catch (error) {
    const current = client.getQueryData<Deal[]>(BOARD_KEY) ?? before;
    client.setQueryData<Deal[]>(BOARD_KEY, placeAt(current, original, originalIndex));
    throw error;
  }
}

type Columns = Record<Stage, number[]>;

function toIds(deals: Deal[]): Columns {
  const grouped = groupByStage(deals);
  return Object.fromEntries(STAGES.map((s) => [s, grouped[s].map((d) => d.id)])) as Columns;
}

function findStage(columns: Columns, id: string | number): Stage | undefined {
  if (typeof id === "string" && id.startsWith("column:")) return id.slice(7) as Stage;
  return STAGES.find((s) => columns[s].includes(Number(id)));
}

export function Board({ deals, onAdd }: { deals: Deal[]; onAdd: (stage: Stage) => void }) {
  const client = useQueryClient();
  const move = useMoveDeal();
  const refresh = useRefreshAll();
  const notify = useToast();
  const navigate = useNavigate();
  // While a card is dragged, the board shows this working copy of the columns.
  const [dragColumns, setDragColumns] = useState<Columns | null>(null);
  const [activeId, setActiveId] = useState<number | null>(null);
  const justDragged = useRef(false);

  const byId = useMemo(() => new Map(deals.map((d) => [d.id, d])), [deals]);
  const columns = dragColumns ?? toIds(deals);
  const totals = boardTotals(deals);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragStart(event: DragStartEvent) {
    setActiveId(Number(event.active.id));
    setDragColumns(toIds(deals));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over || !dragColumns) return;
    const from = findStage(dragColumns, active.id);
    const to = findStage(dragColumns, over.id);
    if (!from || !to || from === to) return;
    // Crossing into another column: place the card where the pointer is.
    setDragColumns((current) => {
      if (!current) return current;
      const id = Number(active.id);
      const target = current[to];
      const overIndex = target.indexOf(Number(over.id));
      const activeRect = active.rect.current.translated;
      const below = overIndex >= 0 && activeRect && activeRect.top > over.rect.top + over.rect.height / 2;
      const index = overIndex >= 0 ? overIndex + (below ? 1 : 0) : target.length;
      return {
        ...current,
        [from]: current[from].filter((d) => d !== id),
        [to]: [...target.slice(0, index), id, ...target.slice(index)],
      };
    });
  }

  function finish() {
    setActiveId(null);
    setDragColumns(null);
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 150);
  }

  /** Where the dropped card ends up, or null when it's back where it started. */
  function dropTarget(working: Columns, active: DragEndEvent["active"], over: DragEndEvent["over"]) {
    if (!over) return null;
    const id = Number(active.id);
    const stage = findStage(working, active.id);
    if (!stage) return null;
    let ids = working[stage];
    const overIndex = ids.indexOf(Number(over.id));
    const activeIndex = ids.indexOf(id);
    if (overIndex >= 0 && overIndex !== activeIndex) ids = arrayMove(ids, activeIndex, overIndex);
    const index = ids.indexOf(id);
    const original = byId.get(id);
    if (!original) return null;
    const unchanged = original.stage === stage && groupByStage(deals)[stage].findIndex((d) => d.id === id) === index;
    return unchanged ? null : { id, stage, index };
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const working = dragColumns;
    const target = working && dropTarget(working, active, over);
    if (!target) {
      finish();
      return;
    }
    // The working copy stays on screen until the cache shows the move, so the card doesn't
    // flick back to where it started for a moment.
    setActiveId(null);
    justDragged.current = true;
    setTimeout(() => (justDragged.current = false), 150);
    const { id, stage, index } = target;
    moveInCache(
      client,
      id,
      stage,
      index,
      () => move.mutateAsync({ id, stage, index }),
      () => setDragColumns(null),
    )
      .then(refresh)
      .catch(() => notify("The move couldn't be saved, so the card went back.", "error"));
  }

  const active = activeId !== null ? byId.get(activeId) : undefined;

  return (
    <>
      <section className="panel board-summary" aria-label="Board totals" style={{ padding: "20px 28px" }}>
        <div>
          <span>Open pipeline</span>
          <b data-testid="board-value">{money(totals.value)}</b>
        </div>
        <div>
          <span>Expected revenue</span>
          <b data-testid="board-expected">{money(totals.expected)}</b>
        </div>
        <div>
          <span>Open deals</span>
          <b>{totals.count}</b>
        </div>
      </section>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={onDragStart}
        onDragOver={onDragOver}
        onDragEnd={onDragEnd}
        onDragCancel={finish}
      >
        <div className="board">
          {STAGES.map((stage) => (
            <Column
              key={stage}
              stage={stage}
              deals={columns[stage].map((id) => byId.get(id)!).filter(Boolean)}
              onAdd={onAdd}
              onOpen={(deal) => !justDragged.current && navigate(`/deals/${deal.id}`)}
            />
          ))}
        </div>
        <DragOverlay>
          {active && (
            <div className="deal-card overlay">
              <DealCardBody deal={active} />
            </div>
          )}
        </DragOverlay>
      </DndContext>
    </>
  );
}

import { useState } from "react";
import { useDeals } from "../api/hooks";
import type { Stage } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { DealForm } from "../forms/DealForm";
import { Board } from "./pipeline/Board";

export default function Pipeline() {
  const { data, isPending } = useDeals();
  const [adding, setAdding] = useState<Stage | null>(null);

  return (
    <>
      <PageHeader
        eyebrow="Drag a card to change its stage or its place"
        title="Pipeline"
        actions={
          <button type="button" className="btn" onClick={() => setAdding("new")}>
            New deal
          </button>
        }
      />
      {isPending ? (
        <div className="loading">Loading...</div>
      ) : data && data.length === 0 ? (
        <section className="panel">
          <EmptyState
            title="No deals yet"
            text="Add a deal and it will show up here, in its stage's column."
            action={
              <button type="button" className="btn" onClick={() => setAdding("new")}>
                Add your first deal
              </button>
            }
          />
        </section>
      ) : (
        <Board deals={data ?? []} onAdd={setAdding} />
      )}
      {adding && <DealForm key={adding} stage={adding} onClose={() => setAdding(null)} />}
    </>
  );
}


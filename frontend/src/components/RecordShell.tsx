import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "../api/client";
import { EmptyState } from "./EmptyState";
import { PageHeader } from "./PageHeader";

/** Loading and "not found" states shared by the record pages. */
export function RecordState({
  isPending,
  error,
  noun,
  back,
}: {
  isPending: boolean;
  error: unknown;
  noun: string;
  back: string;
}) {
  if (isPending) return <div className="loading">Loading...</div>;
  const missing = error instanceof ApiError && error.status === 404;
  return (
    <>
      <PageHeader title={missing ? `This ${noun} doesn't exist` : "Something went wrong"} />
      <section className="panel">
        <EmptyState
          title={missing ? `It may have been deleted.` : String((error as Error)?.message ?? "")}
          action={
            <Link to={back} className="btn">
              Back to the list
            </Link>
          }
        />
      </section>
    </>
  );
}

export function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children || <span className="muted">Not set</span>}</dd>
    </div>
  );
}

import { useState } from "react";
import { Link } from "react-router-dom";
import { useDashboard } from "../api/hooks";
import { ActivityForm } from "../components/ActivityForm";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { DealForm } from "../forms/DealForm";
import { today as teamToday } from "../lib/clock";
import { longDate, parseDate } from "../lib/format";
import { FollowUps } from "./dashboard/FollowUps";
import { PipelinePanel } from "./dashboard/PipelinePanel";
import { RecentActivity } from "./dashboard/RecentActivity";
import { RevenuePanel } from "./dashboard/RevenuePanel";

export default function Dashboard() {
  const { data, error } = useDashboard();
  const [open, setOpen] = useState<"log" | "deal" | null>(null);
  const today = data ? parseDate(data.today) : teamToday();
  const emptyCrm = data && data.counts.organizations + data.counts.contacts + data.counts.deals === 0;

  return (
    <>
      <PageHeader
        eyebrow={longDate(today)}
        title={
          <>
            Sales at a <em>glance</em>
          </>
        }
        actions={
          <>
            {!emptyCrm && (
              <button type="button" className="btn secondary" onClick={() => setOpen("log")}>
                Log activity
              </button>
            )}
            <button type="button" className="btn" onClick={() => setOpen("deal")}>
              New deal
            </button>
          </>
        }
      />
      {!data ? (
        <div className="loading">{error ? error.message : "Loading..."}</div>
      ) : (
        <>
          {emptyCrm && (
            <section className="panel">
              <EmptyState
                title="Accountable is empty"
                text="Start with an organization, then add its people and deals."
                action={
                  <Link to="/organizations" className="btn">
                    Add your first organization
                  </Link>
                }
              />
            </section>
          )}
          <RevenuePanel data={data} onAdd={() => setOpen("deal")} />
          <PipelinePanel data={data} onAdd={() => setOpen("deal")} />
          <div className="bottom-row">
            <FollowUps data={data} onLog={() => setOpen("log")} />
            <RecentActivity data={data} onLog={() => setOpen("log")} />
          </div>
        </>
      )}
      {open === "log" && <ActivityForm onClose={() => setOpen(null)} />}
      {open === "deal" && <DealForm onClose={() => setOpen(null)} />}
    </>
  );
}

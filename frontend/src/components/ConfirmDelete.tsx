import { useDelete, useImpact, type Kind } from "../api/hooks";
import type { Impact } from "../api/types";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

export type DeleteKind = Kind | "activities";

const NOUN: Record<DeleteKind, string> = {
  organizations: "organization",
  contacts: "contact",
  deals: "deal",
  activities: "activity",
};

function count(n: number, one: string, many: string) {
  return `${n} ${n === 1 ? one : many}`;
}

/** What happens to the linked records, in the words of spec 6.3. */
export function impactText(kind: DeleteKind, impact: Impact): string {
  const contacts = impact.contacts ?? 0;
  const deals = impact.deals ?? 0;
  const activities = impact.activities ?? 0;
  switch (kind) {
    case "organizations": {
      if (contacts === 0 && deals === 0) return "It has no contacts or deals.";
      const parts = [contacts && count(contacts, "contact", "contacts"), deals && count(deals, "deal", "deals")].filter(
        Boolean,
      );
      return `Its ${parts.join(" and ")} will be kept, no longer linked to an organization.`;
    }
    case "contacts": {
      const first =
        activities === 0
          ? "They have no activities."
          : `Their ${count(activities, "activity", "activities")} will be deleted.`;
      if (deals === 0) return first;
      return `${first} ${count(deals, "deal", "deals")} will keep going without a main contact.`;
    }
    case "deals":
      return activities === 0
        ? "It has no activities."
        : `Its ${count(activities, "activity", "activities")} will be deleted.`;
    case "activities":
      return "This activity will be deleted.";
  }
}

type Props = {
  kind: DeleteKind;
  name: string;
  impact: Impact | undefined;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Asks before a delete, saying what will happen to the linked records. */
export function ConfirmDelete({ kind, name, impact, busy, onConfirm, onCancel }: Props) {
  return (
    <Modal
      title={`Delete this ${NOUN[kind]}?`}
      onClose={onCancel}
      narrow
      footer={
        <>
          <button type="button" className="btn quiet" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn danger" onClick={onConfirm} disabled={busy || !impact} data-autofocus>
            Delete
          </button>
        </>
      }
    >
      <div>
        <p style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{name}</p>
        <p className="muted" style={{ marginTop: 6 }}>
          {impact ? impactText(kind, impact) : "Checking linked records..."} This can't be undone.
        </p>
      </div>
    </Modal>
  );
}

/** Fetches the impact counts, asks, then deletes the record. */
export function DeleteRecord({
  kind,
  id,
  name,
  onDone,
  onCancel,
}: {
  kind: Kind;
  id: number;
  name: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const impact = useImpact(kind, id);
  const remove = useDelete(kind);
  const notify = useToast();
  const label = NOUN[kind][0].toUpperCase() + NOUN[kind].slice(1);
  return (
    <ConfirmDelete
      kind={kind}
      name={name}
      impact={impact.data}
      busy={remove.isPending}
      onCancel={onCancel}
      onConfirm={() =>
        remove.mutate(id, {
          onSuccess: () => {
            notify(`${label} deleted`);
            onDone();
          },
          onError: (error) => notify(error.message, "error"),
        })
      }
    />
  );
}

import { useState, type FormEvent } from "react";
import { useContacts, useDeals, useSaveActivity } from "../api/hooks";
import type { Activity, ActivityType } from "../api/types";
import { Field, FormFooter, serverErrors } from "../forms/Field";
import { now } from "../lib/clock";
import { parseDateTime, toLocalInput } from "../lib/format";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

const TYPES: { value: Exclude<ActivityType, "stage_change">; label: string }[] = [
  { value: "note", label: "Note" },
  { value: "call", label: "Call" },
  { value: "email", label: "Email" },
];

type Values = {
  type: Exclude<ActivityType, "stage_change">;
  description: string;
  occurred_at: string;
  follow_up_date: string;
  done: boolean;
  record: string;
};

function initialValues(activity: Activity | undefined, contactId?: number, dealId?: number): Values {
  const type = activity?.type === "stage_change" ? "note" : (activity?.type ?? "note");
  let record = "";
  if (contactId) record = `contact:${contactId}`;
  else if (dealId) record = `deal:${dealId}`;
  return {
    type,
    description: activity?.description ?? "",
    occurred_at: toLocalInput(activity ? parseDateTime(activity.occurred_at) : now()),
    follow_up_date: activity?.follow_up_date ?? "",
    done: activity?.done ?? false,
    record,
  };
}

function validate(values: Values, askForRecord: boolean): Record<string, string> {
  const found: Record<string, string> = {};
  if (!values.description.trim()) found.description = "Enter a description";
  if (askForRecord && !values.record) found.record = "Choose a contact or deal";
  return found;
}

function buildBody(values: Values, activity: Activity | undefined): Record<string, unknown> {
  const body: Record<string, unknown> = {
    type: values.type,
    description: values.description,
    occurred_at: values.occurred_at ? `${values.occurred_at}:00` : null,
    follow_up_date: values.follow_up_date || null,
    done: values.follow_up_date ? values.done : false,
  };
  if (!activity) {
    const [kind, id] = values.record.split(":");
    body[kind === "contact" ? "contact_id" : "deal_id"] = Number(id);
  }
  return body;
}

function TypeSelector({ value, onChange }: { value: Values["type"]; onChange: (type: Values["type"]) => void }) {
  return (
    <div className="field full">
      <span className="field-label" id="activity-type">
        Type
      </span>
      <div className="seg" role="group" aria-labelledby="activity-type" style={{ alignSelf: "flex-start" }}>
        {TYPES.map((t) => (
          <button key={t.value} type="button" aria-pressed={value === t.value} onClick={() => onChange(t.value)}>
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function RecordSelect({
  value,
  error,
  onChange,
}: {
  value: string;
  error?: string;
  onChange: (e: { target: { value: string } }) => void;
}) {
  const contacts = useContacts();
  const deals = useDeals();
  return (
    <Field label="For" error={error} full>
      <select value={value} onChange={onChange}>
        <option value="">Choose a contact or deal</option>
        <optgroup label="Deals">
          {deals.data?.map((d) => (
            <option key={d.id} value={`deal:${d.id}`}>
              {d.name}
            </option>
          ))}
        </optgroup>
        <optgroup label="Contacts">
          {contacts.data?.map((c) => (
            <option key={c.id} value={`contact:${c.id}`}>
              {c.name}
              {c.organization_name ? `, ${c.organization_name}` : ""}
            </option>
          ))}
        </optgroup>
      </select>
    </Field>
  );
}

type Props = {
  activity?: Activity;
  contactId?: number;
  dealId?: number;
  onClose: () => void;
};

/** Logs a note, call or email on a contact or deal, or edits one. With no record given, it asks which. */
export function ActivityForm({ activity, contactId, dealId, onClose }: Props) {
  const [values, setValues] = useState(() => initialValues(activity, contactId, dealId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const askForRecord = !activity && !contactId && !dealId;
  const save = useSaveActivity();
  const notify = useToast();
  const set =
    (field: "description" | "occurred_at" | "follow_up_date" | "record") => (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [field]: e.target.value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate(values, askForRecord);
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = buildBody(values, activity);
    save.mutate(
      { id: activity?.id, body },
      {
        onSuccess: () => {
          notify(activity ? "Activity saved" : "Activity logged");
          onClose();
        },
        onError: (error) => setErrors(serverErrors(error)),
      },
    );
  }

  return (
    <Modal title={activity ? "Edit activity" : "Log activity"} onClose={onClose}>
      <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {errors.form && <div className="form-error">{errors.form}</div>}
        <div className="form-grid">
          <TypeSelector value={values.type} onChange={(type) => setValues((v) => ({ ...v, type }))} />
          {askForRecord && <RecordSelect value={values.record} error={errors.record} onChange={set("record")} />}
          <Field label="Description" error={errors.description} full>
            <textarea value={values.description} onChange={set("description")} rows={3} />
          </Field>
          <Field label="When" error={errors.occurred_at}>
            <input type="datetime-local" value={values.occurred_at} onChange={set("occurred_at")} />
          </Field>
          <Field label="Follow-up date" hint="optional" error={errors.follow_up_date}>
            <input type="date" value={values.follow_up_date} onChange={set("follow_up_date")} />
          </Field>
          {activity && values.follow_up_date && (
            <label className="full" style={{ display: "inline-flex", gap: 10, alignItems: "center", fontWeight: 600 }}>
              <input
                type="checkbox"
                checked={values.done}
                onChange={(e) => setValues((v) => ({ ...v, done: e.target.checked }))}
              />
              Done
            </label>
          )}
        </div>
        <FormFooter onCancel={onClose} saving={save.isPending} label={activity ? "Save" : "Log activity"} />
      </form>
    </Modal>
  );
}

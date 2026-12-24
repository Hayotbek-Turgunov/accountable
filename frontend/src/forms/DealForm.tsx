import { useState, type FormEvent } from "react";
import { useContacts, useSave } from "../api/hooks";
import type { Contact, Deal, Stage } from "../api/types";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { DEFAULT_PROBABILITY, STAGE_LABELS, STAGES } from "../lib/stages";
import { Field, FormFooter, serverErrors } from "./Field";
import { initialOrganizationId, OrganizationSelect } from "./OrganizationSelect";

// The same cap as the server's (schemas.py).
const MAX_VALUE = 1_000_000_000_000;

type Props = {
  deal?: Deal;
  stage?: Stage;
  organizationId?: number;
  contactId?: number;
  onClose: () => void;
  onSaved?: (deal: Deal) => void;
};

type Values = {
  name: string;
  organization_id: string;
  contact_id: string;
  stage: Stage;
  value: string;
  probability: string;
  close_date: string;
};

type Change = { target: { value: string } };

function initialValues(
  deal: Deal | undefined,
  stage: Stage | undefined,
  ids: { organizationId?: number; contactId?: number },
): Values {
  const startStage = deal?.stage ?? stage ?? "new";
  return {
    name: deal?.name ?? "",
    organization_id: initialOrganizationId(deal, ids.organizationId),
    contact_id: String(deal?.contact_id ?? ids.contactId ?? ""),
    stage: startStage,
    value: deal ? String(deal.value) : "",
    probability: String(deal ? deal.probability : DEFAULT_PROBABILITY[startStage]),
    close_date: deal?.close_date ?? "",
  };
}

/** The deal's value in dollars, with an empty field meaning 0. */
function parseValue(text: string): number {
  return text.trim() === "" ? 0 : Number(text);
}

function valueError(value: number): string | undefined {
  if (!Number.isInteger(value) || value < 0) return "Enter a whole number of dollars";
  if (value > MAX_VALUE) return "Enter a value of $1,000,000,000,000 or less";
  return undefined;
}

function probabilityError(text: string): string | undefined {
  const probability = Number(text);
  const valid = text.trim() !== "" && Number.isInteger(probability) && probability >= 0 && probability <= 100;
  return valid ? undefined : "Enter a whole number from 0 to 100";
}

function validate(values: Values, organizationRequired: boolean): Record<string, string> {
  const found: Record<string, string> = {};
  if (!values.name.trim()) found.name = "Enter a name";
  if (organizationRequired && !values.organization_id) found.organization_id = "Choose an organization";
  const value = valueError(parseValue(values.value));
  if (value) found.value = value;
  const probability = probabilityError(values.probability);
  if (probability) found.probability = probability;
  return found;
}

/** The request body for a form that passed `validate`. */
function requestBody(values: Values) {
  return {
    name: values.name,
    organization_id: values.organization_id ? Number(values.organization_id) : null,
    contact_id: values.contact_id ? Number(values.contact_id) : null,
    stage: values.stage,
    value: parseValue(values.value),
    probability: Number(values.probability),
    close_date: values.close_date || null,
  };
}

/**
 * The saved main contact stays listed even when they're no longer at the deal's organization
 * (it was deleted, or they moved), so the form shows what it will save and it can be cleared.
 */
function keptContactFor(deal: Deal | undefined, contactId: string, orgContacts: Contact[]) {
  if (!deal?.contact_id || contactId !== String(deal.contact_id)) return null;
  if (orgContacts.some((c) => c.id === deal.contact_id)) return null;
  return { id: deal.contact_id, name: deal.contact_name ?? "Main contact" };
}

function ContactSelect({
  value,
  onChange,
  organizationId,
  contacts,
  kept,
  error,
}: {
  value: string;
  onChange: (e: Change) => void;
  organizationId: string;
  contacts: Contact[];
  kept: { id: number; name: string } | null;
  error?: string;
}) {
  return (
    <Field label="Main contact" hint="optional" error={error}>
      <select value={value} onChange={onChange} disabled={!organizationId && !kept}>
        <option value="">{organizationId || kept ? "No main contact" : "Choose an organization first"}</option>
        {kept && (
          <option value={kept.id}>
            {organizationId ? `${kept.name} (no longer at this organization)` : kept.name}
          </option>
        )}
        {contacts.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

function StageSelect({ value, onChange, error }: { value: Stage; onChange: (e: Change) => void; error?: string }) {
  return (
    <Field label="Stage" error={error}>
      <select value={value} onChange={onChange}>
        {STAGES.map((s) => (
          <option key={s} value={s}>
            {STAGE_LABELS[s]}
          </option>
        ))}
      </select>
    </Field>
  );
}

export function DealForm({ deal, stage, organizationId, contactId, onClose, onSaved }: Props) {
  const [values, setValues] = useState(() => initialValues(deal, stage, { organizationId, contactId }));
  // The probability follows the stage until it's edited by hand (FR13).
  const [probabilityTouched, setProbabilityTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const contacts = useContacts();
  const save = useSave<Deal>("deals");
  const notify = useToast();
  const organizationRequired = !deal || deal.organization_id !== null;
  const orgContacts = (contacts.data ?? []).filter(
    (c) => values.organization_id && String(c.organization_id) === values.organization_id,
  );
  const keptContact = keptContactFor(deal, values.contact_id, orgContacts);

  const set = (field: keyof Values) => (e: Change) => setValues((v) => ({ ...v, [field]: e.target.value }));

  function setOrganization(e: Change) {
    const organization_id = e.target.value;
    setValues((v) => {
      const keep = (contacts.data ?? []).some(
        (c) => String(c.id) === v.contact_id && String(c.organization_id) === organization_id,
      );
      return { ...v, organization_id, contact_id: keep ? v.contact_id : "" };
    });
  }

  function setStage(e: Change) {
    const next = e.target.value as Stage;
    setValues((v) => ({
      ...v,
      stage: next,
      probability: probabilityTouched ? v.probability : String(DEFAULT_PROBABILITY[next]),
    }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate(values, organizationRequired);
    setErrors(found);
    if (Object.keys(found).length) return;
    save.mutate(
      { id: deal?.id, body: requestBody(values) },
      {
        onSuccess: (saved) => {
          notify("Deal saved");
          onClose();
          onSaved?.(saved);
        },
        onError: (error) => setErrors(serverErrors(error)),
      },
    );
  }

  return (
    <Modal title={deal ? "Edit deal" : "New deal"} onClose={onClose}>
      <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {errors.form && <div className="form-error">{errors.form}</div>}
        <div className="form-grid">
          <Field label="Name" error={errors.name} full>
            <input value={values.name} onChange={set("name")} autoComplete="off" />
          </Field>
          <OrganizationSelect
            value={values.organization_id}
            onChange={setOrganization}
            required={organizationRequired}
            error={errors.organization_id}
          />
          <ContactSelect
            value={values.contact_id}
            onChange={set("contact_id")}
            organizationId={values.organization_id}
            contacts={orgContacts}
            kept={keptContact}
            error={errors.contact_id}
          />
          <StageSelect value={values.stage} onChange={setStage} error={errors.stage} />
          <Field label="Value" hint="US dollars" error={errors.value}>
            <input
              inputMode="numeric"
              value={values.value}
              onChange={set("value")}
              placeholder="0"
              autoComplete="off"
            />
          </Field>
          <Field label="Probability" hint="%" error={errors.probability}>
            <input
              inputMode="numeric"
              value={values.probability}
              onChange={(e) => {
                setProbabilityTouched(true);
                set("probability")(e);
              }}
              autoComplete="off"
            />
          </Field>
          <Field label={values.stage === "won" ? "Close date" : "Expected close"} error={errors.close_date}>
            <input type="date" value={values.close_date} onChange={set("close_date")} />
          </Field>
        </div>
        <FormFooter onCancel={onClose} saving={save.isPending} />
      </form>
    </Modal>
  );
}

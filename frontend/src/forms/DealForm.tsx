import { useState, type FormEvent } from "react";
import { useContacts, useOrganizations, useSave } from "../api/hooks";
import type { Deal, Stage } from "../api/types";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { DEFAULT_PROBABILITY, STAGE_LABELS, STAGES } from "../lib/stages";
import { Field, FormFooter, serverErrors } from "./Field";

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

export function DealForm({ deal, stage, organizationId, contactId, onClose, onSaved }: Props) {
  const startStage = deal?.stage ?? stage ?? "new";
  const [values, setValues] = useState({
    name: deal?.name ?? "",
    organization_id: String(deal ? (deal.organization_id ?? "") : (organizationId ?? "")),
    contact_id: String(deal?.contact_id ?? contactId ?? ""),
    stage: startStage,
    value: deal ? String(deal.value) : "",
    probability: String(deal?.probability ?? DEFAULT_PROBABILITY[startStage]),
    close_date: deal?.close_date ?? "",
  });
  // The probability follows the stage until it's edited by hand (FR13).
  const [probabilityTouched, setProbabilityTouched] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const organizations = useOrganizations();
  const contacts = useContacts();
  const save = useSave<Deal>("deals");
  const notify = useToast();
  const organizationRequired = !deal || deal.organization_id !== null;
  const orgContacts = (contacts.data ?? []).filter((c) => values.organization_id && String(c.organization_id) === values.organization_id);
  // The saved main contact stays listed even when they're no longer at the deal's organization
  // (it was deleted, or they moved), so the form shows what it will save and it can be cleared.
  const keptContact =
    deal?.contact_id && values.contact_id === String(deal.contact_id) && !orgContacts.some((c) => c.id === deal.contact_id)
      ? { id: deal.contact_id, name: deal.contact_name ?? "Main contact" }
      : null;

  const set = (field: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [field]: e.target.value }));

  function setOrganization(e: { target: { value: string } }) {
    const organization_id = e.target.value;
    setValues((v) => {
      const keep = (contacts.data ?? []).some((c) => String(c.id) === v.contact_id && String(c.organization_id) === organization_id);
      return { ...v, organization_id, contact_id: keep ? v.contact_id : "" };
    });
  }

  function setStage(e: { target: { value: string } }) {
    const next = e.target.value as Stage;
    setValues((v) => ({ ...v, stage: next, probability: probabilityTouched ? v.probability : String(DEFAULT_PROBABILITY[next]) }));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!values.name.trim()) found.name = "Enter a name";
    if (organizationRequired && !values.organization_id) found.organization_id = "Choose an organization";
    const value = values.value.trim() === "" ? 0 : Number(values.value);
    if (!Number.isInteger(value) || value < 0) found.value = "Enter a whole number of dollars";
    else if (value > MAX_VALUE) found.value = "Enter a value of $1,000,000,000,000 or less";
    const probability = Number(values.probability);
    if (values.probability.trim() === "" || !Number.isInteger(probability) || probability < 0 || probability > 100)
      found.probability = "Enter a whole number from 0 to 100";
    setErrors(found);
    if (Object.keys(found).length) return;

    const body = {
      name: values.name,
      organization_id: values.organization_id ? Number(values.organization_id) : null,
      contact_id: values.contact_id ? Number(values.contact_id) : null,
      stage: values.stage,
      value,
      probability,
      close_date: values.close_date || null,
    };
    save.mutate(
      { id: deal?.id, body },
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
          <Field label="Organization" error={errors.organization_id}>
            <select value={values.organization_id} onChange={setOrganization}>
              <option value="">{organizationRequired ? "Choose an organization" : "No organization"}</option>
              {organizations.data?.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Main contact" hint="optional" error={errors.contact_id}>
            <select value={values.contact_id} onChange={set("contact_id")} disabled={!values.organization_id && !keptContact}>
              <option value="">{values.organization_id || keptContact ? "No main contact" : "Choose an organization first"}</option>
              {keptContact && (
                <option value={keptContact.id}>
                  {values.organization_id ? `${keptContact.name} (no longer at this organization)` : keptContact.name}
                </option>
              )}
              {orgContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Stage" error={errors.stage}>
            <select value={values.stage} onChange={setStage}>
              {STAGES.map((s) => (
                <option key={s} value={s}>
                  {STAGE_LABELS[s]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Value" hint="US dollars" error={errors.value}>
            <input inputMode="numeric" value={values.value} onChange={set("value")} placeholder="0" autoComplete="off" />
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

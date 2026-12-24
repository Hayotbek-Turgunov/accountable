import { useState, type FormEvent } from "react";
import { useSave } from "../api/hooks";
import type { Contact, Status } from "../api/types";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { STATUS_LABELS } from "../lib/stages";
import { EMAIL, Field, FormFooter, serverErrors } from "./Field";
import { initialOrganizationId, OrganizationSelect } from "./OrganizationSelect";

type Props = { contact?: Contact; organizationId?: number; onClose: () => void; onSaved?: (contact: Contact) => void };

type Values = {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  job_title: string;
  organization_id: string;
  status: Status;
};

function initialValues(contact: Contact | undefined, organizationId: number | undefined): Values {
  return {
    first_name: contact?.first_name ?? "",
    last_name: contact?.last_name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: initialOrganizationId(contact, organizationId),
    status: contact?.status ?? "lead",
  };
}

function validate(values: Values, organizationRequired: boolean): Record<string, string> {
  const found: Record<string, string> = {};
  if (!values.first_name.trim()) found.first_name = "Enter a first name";
  if (organizationRequired && !values.organization_id) found.organization_id = "Choose an organization";
  if (values.email.trim() && !EMAIL.test(values.email.trim()))
    found.email = "Enter a valid email address, like name@example.com";
  return found;
}

function StatusPicker({ value, onChange }: { value: Status; onChange: (status: Status) => void }) {
  return (
    <div className="field full">
      <span className="field-label" id="status-label">
        Status
      </span>
      <div className="seg" role="group" aria-labelledby="status-label">
        {(Object.keys(STATUS_LABELS) as Status[]).map((status) => (
          <button key={status} type="button" aria-pressed={value === status} onClick={() => onChange(status)}>
            {STATUS_LABELS[status]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ContactForm({ contact, organizationId, onClose, onSaved }: Props) {
  const [values, setValues] = useState(() => initialValues(contact, organizationId));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSave<Contact>("contacts");
  const notify = useToast();
  const set = (field: keyof Values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));
  // A contact left without an organization can be saved without one (C6).
  const organizationRequired = !contact || contact.organization_id !== null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const found = validate(values, organizationRequired);
    setErrors(found);
    if (Object.keys(found).length) return;
    const body = { ...values, organization_id: values.organization_id ? Number(values.organization_id) : null };
    save.mutate(
      { id: contact?.id, body },
      {
        onSuccess: (saved) => {
          notify("Contact saved");
          onClose();
          onSaved?.(saved);
        },
        onError: (error) => setErrors(serverErrors(error)),
      },
    );
  }

  return (
    <Modal title={contact ? "Edit contact" : "New contact"} onClose={onClose}>
      <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {errors.form && <div className="form-error">{errors.form}</div>}
        <div className="form-grid">
          <Field label="First name" error={errors.first_name}>
            <input value={values.first_name} onChange={set("first_name")} autoComplete="off" />
          </Field>
          <Field label="Last name" error={errors.last_name}>
            <input value={values.last_name} onChange={set("last_name")} autoComplete="off" />
          </Field>
          <OrganizationSelect
            value={values.organization_id}
            onChange={set("organization_id")}
            required={organizationRequired}
            error={errors.organization_id}
          />
          <Field label="Job title" error={errors.job_title}>
            <input value={values.job_title} onChange={set("job_title")} autoComplete="off" />
          </Field>
          <Field label="Email" error={errors.email}>
            <input type="email" value={values.email} onChange={set("email")} autoComplete="off" />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <input type="tel" value={values.phone} onChange={set("phone")} autoComplete="off" />
          </Field>
          <StatusPicker value={values.status} onChange={(status) => setValues((v) => ({ ...v, status }))} />
        </div>
        <FormFooter onCancel={onClose} saving={save.isPending} />
      </form>
    </Modal>
  );
}

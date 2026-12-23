import { useState, type FormEvent } from "react";
import { useOrganizations, useSave } from "../api/hooks";
import type { Contact, Status } from "../api/types";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { STATUS_LABELS } from "../lib/stages";
import { EMAIL, Field, FormFooter, serverErrors } from "./Field";

type Props = { contact?: Contact; organizationId?: number; onClose: () => void; onSaved?: (contact: Contact) => void };

export function ContactForm({ contact, organizationId, onClose, onSaved }: Props) {
  const [values, setValues] = useState({
    first_name: contact?.first_name ?? "",
    last_name: contact?.last_name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization_id: String(contact ? (contact.organization_id ?? "") : (organizationId ?? "")),
    status: (contact?.status ?? "lead") as Status,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const organizations = useOrganizations();
  const save = useSave<Contact>("contacts");
  const notify = useToast();
  const set = (field: keyof typeof values) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [field]: e.target.value }));
  // A contact left without an organization can be saved without one (C6).
  const organizationRequired = !contact || contact.organization_id !== null;

  function submit(event: FormEvent) {
    event.preventDefault();
    const found: Record<string, string> = {};
    if (!values.first_name.trim()) found.first_name = "Enter a first name";
    if (organizationRequired && !values.organization_id) found.organization_id = "Choose an organization";
    if (values.email.trim() && !EMAIL.test(values.email.trim())) found.email = "Enter a valid email address, like name@example.com";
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
          <Field label="Organization" error={errors.organization_id}>
            <select value={values.organization_id} onChange={set("organization_id")}>
              <option value="">{organizationRequired ? "Choose an organization" : "No organization"}</option>
              {organizations.data?.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Job title" error={errors.job_title}>
            <input value={values.job_title} onChange={set("job_title")} autoComplete="off" />
          </Field>
          <Field label="Email" error={errors.email}>
            <input type="email" value={values.email} onChange={set("email")} autoComplete="off" />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <input type="tel" value={values.phone} onChange={set("phone")} autoComplete="off" />
          </Field>
          <div className="field full">
            <span className="field-label" id="status-label">Status</span>
            <div className="seg" role="group" aria-labelledby="status-label">
              {(Object.keys(STATUS_LABELS) as Status[]).map((status) => (
                <button key={status} type="button" aria-pressed={values.status === status} onClick={() => setValues((v) => ({ ...v, status }))}>
                  {STATUS_LABELS[status]}
                </button>
              ))}
            </div>
          </div>
        </div>
        <FormFooter onCancel={onClose} saving={save.isPending} />
      </form>
    </Modal>
  );
}

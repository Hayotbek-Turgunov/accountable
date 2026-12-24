import { useState, type FormEvent } from "react";
import { useSave } from "../api/hooks";
import type { Organization } from "../api/types";
import { Modal } from "../components/Modal";
import { useToast } from "../components/Toast";
import { Field, FormFooter, serverErrors } from "./Field";

export function OrganizationForm({
  organization,
  onClose,
  onSaved,
}: {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (org: Organization) => void;
}) {
  const [values, setValues] = useState({
    name: organization?.name ?? "",
    website: organization?.website ?? "",
    industry: organization?.industry ?? "",
    notes: organization?.notes ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const save = useSave<Organization>("organizations");
  const notify = useToast();
  const set = (field: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!values.name.trim()) return setErrors({ name: "Enter a name" });
    save.mutate(
      { id: organization?.id, body: values },
      {
        onSuccess: (saved) => {
          notify("Organization saved");
          onClose();
          onSaved?.(saved);
        },
        onError: (error) => setErrors(serverErrors(error)),
      },
    );
  }

  return (
    <Modal title={organization ? "Edit organization" : "New organization"} onClose={onClose}>
      <form onSubmit={submit} noValidate style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {errors.form && <div className="form-error">{errors.form}</div>}
        <div className="form-grid">
          <Field label="Name" error={errors.name} full>
            <input value={values.name} onChange={set("name")} autoComplete="off" />
          </Field>
          <Field label="Website" error={errors.website}>
            <input value={values.website} onChange={set("website")} placeholder="example.com" autoComplete="off" />
          </Field>
          <Field label="Industry" error={errors.industry}>
            <input
              value={values.industry}
              onChange={set("industry")}
              placeholder="Software, Retail..."
              autoComplete="off"
            />
          </Field>
          <Field label="Notes" error={errors.notes} full>
            <textarea value={values.notes} onChange={set("notes")} rows={3} />
          </Field>
        </div>
        <FormFooter onCancel={onClose} saving={save.isPending} />
      </form>
    </Modal>
  );
}

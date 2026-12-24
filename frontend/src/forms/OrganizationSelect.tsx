import { useOrganizations } from "../api/hooks";
import { Field } from "./Field";

/**
 * The organization a form starts with, as select text: the record's own when editing (empty if it has
 * none), otherwise the one the form was opened for.
 */
export function initialOrganizationId(record: { organization_id: number | null } | undefined, opened?: number): string {
  if (record) return String(record.organization_id ?? "");
  return String(opened ?? "");
}

type Props = {
  value: string;
  onChange: (e: { target: { value: string } }) => void;
  /** False for a record that was left without an organization and can be saved that way. */
  required: boolean;
  error?: string;
};

/** The organization picker shared by the contact and deal forms. */
export function OrganizationSelect({ value, onChange, required, error }: Props) {
  const organizations = useOrganizations();
  return (
    <Field label="Organization" error={error}>
      <select value={value} onChange={onChange}>
        <option value="">{required ? "Choose an organization" : "No organization"}</option>
        {organizations.data?.map((org) => (
          <option key={org.id} value={org.id}>
            {org.name}
          </option>
        ))}
      </select>
    </Field>
  );
}

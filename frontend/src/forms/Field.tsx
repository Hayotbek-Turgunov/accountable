import { useId, type ReactElement, type ReactNode } from "react";
import { cloneElement } from "react";

/** A labelled form field with its error message underneath. */
export function Field({
  label,
  hint,
  error,
  full,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  full?: boolean;
  children: ReactElement<{ id?: string; "aria-invalid"?: boolean; "aria-describedby"?: string }>;
}) {
  const id = useId();
  const errorId = `${id}-error`;
  return (
    <div className={["field", error && "invalid", full && "full"].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="field-label">
        {label} {hint && <span className="hint">{hint}</span>}
      </label>
      {cloneElement(children, { id, "aria-invalid": Boolean(error), "aria-describedby": error ? errorId : undefined })}
      {error && (
        <span className="field-error" id={errorId}>
          {error}
        </span>
      )}
    </div>
  );
}

export function FormFooter({
  onCancel,
  saving,
  label = "Save",
}: {
  onCancel: () => void;
  saving: boolean;
  label?: ReactNode;
}) {
  return (
    <div className="modal-foot">
      <button type="button" className="btn quiet" onClick={onCancel}>
        Cancel
      </button>
      <button type="submit" className="btn" disabled={saving}>
        {saving ? "Saving..." : label}
      </button>
    </div>
  );
}

export const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

/** Turns a server error into messages for each field, plus one for the whole form. */
export function serverErrors(error: unknown): Record<string, string> {
  const e = error as { fields?: Record<string, string>; message?: string };
  if (e?.fields && Object.keys(e.fields).length) return e.fields;
  return { form: e?.message ?? "Something went wrong" };
}

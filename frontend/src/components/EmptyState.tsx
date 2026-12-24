import type { ReactNode } from "react";

export function EmptyState({
  title,
  text,
  action,
  compact,
}: {
  title: string;
  text?: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state ${compact ? "compact" : ""}`}>
      <p>{title}</p>
      {text && <span className="muted">{text}</span>}
      {action}
    </div>
  );
}

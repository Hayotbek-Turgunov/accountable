import type { ReactNode } from "react";
import type { Stage, Status } from "../api/types";
import { STAGE_CHIP, STAGE_LABELS, STATUS_CHIP, STATUS_LABELS } from "../lib/stages";

export function Chip({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`chip ${tone}`}>{children}</span>;
}

export const StageChip = ({ stage }: { stage: Stage }) => <Chip tone={STAGE_CHIP[stage]}>{STAGE_LABELS[stage]}</Chip>;

export const StatusChip = ({ status }: { status: Status }) => (
  <Chip tone={STATUS_CHIP[status]}>{STATUS_LABELS[status]}</Chip>
);

export const LateChip = () => <Chip tone="raspberry">Late</Chip>;

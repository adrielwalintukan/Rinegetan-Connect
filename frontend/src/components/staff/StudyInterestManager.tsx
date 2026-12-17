"use client";

import { PastoralManager } from "./PastoralManagers";
import type { StudyInterestLead, StudyInterestStatus } from "@/types/forms";

const STATUS_LABELS: Record<StudyInterestStatus, string> = { new: "Baru", contacted: "Sudah dihubungi", closed: "Selesai" };

export function StudyInterestManager({ leads, error }: { leads: StudyInterestLead[]; error?: string | null }) {
  return <PastoralManager title="Minat belajar" headingId="study-interest-heading" empty="Belum ada minat belajar." endpoint="/api/staff/study-interest/"
    note="Hubungi peminat lalu perbarui statusnya." statusLabels={STATUS_LABELS} rows={leads} error={error}
    extraColumns={[{ header: "Pesan", cell: (row) => <p className="line-clamp-2 max-w-xs whitespace-pre-line">{row.message}</p> }]}
    detail={(row) => row.message} />;
}

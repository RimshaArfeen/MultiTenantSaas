// app/lib/invoice-status.ts
import type { InvoiceStatus } from "@prisma/client";

// Statuses where the client still owes money
export const OPEN_STATUSES: InvoiceStatus[] = ["PENDING", "SENT", "OVERDUE"];

// OVERDUE is worked out when reading, so it never goes stale.
// A SENT or PENDING invoice past its due date is shown as OVERDUE.
export function effectiveStatus(status: InvoiceStatus, dueDate: Date): InvoiceStatus {
  return (status === "SENT" || status === "PENDING") && dueDate < new Date()
    ? "OVERDUE"
    : status;
}
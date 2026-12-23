import * as React from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  PieChart,
  XCircle,
  Ban,
  ShieldAlert,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DisplayInstalmentState } from "@/lib/domain/chit";
import type { PaymentStatus, PayoutStatus } from "@/types/database";

/**
 * Accessible status badges — NEVER convey status by colour alone.
 * Every status pairs a distinct icon, explicit text label, and tinted surface.
 */
export function InstalmentStatusBadge({ state }: { state: DisplayInstalmentState }) {
  switch (state) {
    case "paid":
      return (
        <Badge variant="emerald">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          Paid
        </Badge>
      );
    case "overdue":
      return (
        <Badge variant="coral">
          <AlertTriangle className="h-3 w-3 shrink-0" />
          Overdue
        </Badge>
      );
    case "due_today":
      return (
        <Badge variant="gold">
          <CalendarClock className="h-3 w-3 shrink-0" />
          Due Today
        </Badge>
      );
    case "partial":
      return (
        <Badge variant="violet">
          <PieChart className="h-3 w-3 shrink-0" />
          Partial
        </Badge>
      );
    case "review":
      return (
        <Badge variant="coral">
          <ShieldAlert className="h-3 w-3 shrink-0" />
          Review +₹1k
        </Badge>
      );
    case "upcoming":
    default:
      return (
        <Badge variant="secondary">
          <Clock className="h-3 w-3 shrink-0" />
          Upcoming
        </Badge>
      );
  }
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  switch (status) {
    case "confirmed":
      return (
        <Badge variant="emerald">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          Confirmed
        </Badge>
      );
    case "pending_confirmation":
      return (
        <Badge variant="gold">
          <Clock className="h-3 w-3 shrink-0" />
          Awaiting Owner
        </Badge>
      );
    case "rejected":
      return (
        <Badge variant="coral">
          <XCircle className="h-3 w-3 shrink-0" />
          Rejected
        </Badge>
      );
    case "voided":
      return (
        <Badge variant="secondary">
          <Ban className="h-3 w-3 shrink-0" />
          Undone
        </Badge>
      );
  }
}

export function PayoutStatusBadge({ status }: { status: PayoutStatus }) {
  switch (status) {
    case "paid":
      return (
        <Badge variant="emerald">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          Paid Out
        </Badge>
      );
    case "partial":
      return (
        <Badge variant="violet">
          <PieChart className="h-3 w-3 shrink-0" />
          Partial Payout
        </Badge>
      );
    case "pending":
    default:
      return (
        <Badge variant="gold">
          <Clock className="h-3 w-3 shrink-0" />
          Pending
        </Badge>
      );
  }
}

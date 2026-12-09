import { STATUS_LABEL, type Status } from "@/lib/feedback";
import { cn } from "@/lib/utils";

const styles: Record<Status, string> = {
  open: "bg-muted text-muted-foreground",
  planned: "bg-status-planned/15 text-status-planned",
  in_progress: "bg-primary/12 text-primary",
  done: "bg-status-done/15 text-status-done",
};
export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", styles[status])}>
      {STATUS_LABEL[status]}
    </span>
  );
}

import { Badge } from "@/components/ui/badge";
import type { LeadStatus } from "@/lib/types";

const LABELS: Record<LeadStatus, string> = {
  following: "Following",
  booked: "Booked",
  purchased: "Purchased",
  paused: "Paused",
  exhausted: "Done",
  failed: "Failed",
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  const styles: Record<LeadStatus, string> = {
    following: "bg-muted text-foreground border-transparent",
    booked: "bg-muted text-foreground border-transparent",
    purchased: "bg-foreground text-background border-transparent",
    paused: "border-border text-muted-foreground",
    exhausted: "border-border text-muted-foreground",
    failed: "bg-destructive/10 text-destructive border-transparent",
  };

  return (
    <Badge variant="outline" className={styles[status]}>
      {LABELS[status]}
    </Badge>
  );
}

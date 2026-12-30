import { Badge } from "@/components/ui/badge";
import type { LeadStatus } from "@/lib/types";

const LABELS: Record<LeadStatus, string> = {
  following: "Follow-up",
  booked: "Booked",
  purchased: "Sold",
  paused: "Paused",
  exhausted: "Done",
  failed: "Failed",
};

export function StatusBadge({ status }: { status: LeadStatus }) {
  const styles: Record<LeadStatus, string> = {
    following: "border-transparent bg-[#d9fdd3] text-[#075e54]",
    booked: "border-transparent bg-[#d1f4fa] text-[#0b6a7a]",
    purchased: "border-transparent bg-primary text-white",
    paused: "border-transparent bg-amber-100 text-amber-800",
    exhausted: "border-transparent bg-muted text-muted-foreground",
    failed: "border-transparent bg-destructive/10 text-destructive",
  };

  return (
    <Badge variant="outline" className={styles[status]}>
      {LABELS[status]}
    </Badge>
  );
}

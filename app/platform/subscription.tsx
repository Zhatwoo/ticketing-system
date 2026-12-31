import { Badge } from "@/components/ui";
import type { SubscriptionStatus } from "@/lib/api";

export const subscriptionLabel: Record<SubscriptionStatus, string> = {
  trialing: "Trial",
  active: "Active",
  past_due: "Past due",
  suspended: "Suspended",
  cancelled: "Cancelled",
};
const color: Record<SubscriptionStatus, string> = {
  trialing: "bg-teal-soft text-teal-deep",
  active: "bg-teal text-white",
  past_due: "bg-sun text-night",
  suspended: "bg-danger-soft text-danger",
  cancelled: "bg-line text-ink",
};
export const SubscriptionBadge = ({ status }: { status: SubscriptionStatus }) => <Badge className={color[status]}>{subscriptionLabel[status]}</Badge>;

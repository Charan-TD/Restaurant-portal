/** Where an alert belongs; its navbar item blinks until it is checked. */
export type AlertSource =
  "payments" | "offers" | "settings" | "profile" | "orders" | "menu" | "other";
export interface PortalNotification {
  id: string;
  /** Exact notification type supplied by the backend. */
  type: string;
  source: AlertSource;
  title: string;
  message: string;
  /** Page the alert opens, e.g. /payments/settlements. */
  href: string | null;
  time: string;
  createdAt: string;
  read: boolean;
}

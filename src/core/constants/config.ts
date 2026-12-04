/** Demo mode only when asked for; a missing variable means the real API. */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true";
/** Disable when TrainDhaba riders can record pickup and delivery in their app. */
export const VENDOR_CONFIRMS_TRAINDHABA_DELIVERY =
  process.env.NEXT_PUBLIC_VENDOR_CONFIRMS_TRAINDHABA_DELIVERY !== "false";
/**
 * The API server. Set NEXT_PUBLIC_API_BASE_URL to point a deploy at another
 * one; it falls back to the dev server so a build never has no API at all.
 */
export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ||
  "https://train-dhaba-backend-dev.up.railway.app"
).replace(/\/+$/, "");
/**
 * The endpoint paths belong to the API, not to a deploy, so they live here and
 * not in environment variables: a stale value in a hosting dashboard can no
 * longer send a request to the wrong route.
 */
export const API_PATHS = {
  register: "/api/v1/restaurants/registration",
  cuisines: "/api/v1/cuisines",
  menuItems: "/api/v1/menu-items",
  addons: "/api/v1/addons",
  qtyTypes: "/api/v1/restaurant-qty-types",
  login: "/api/v1/auth/restaurant/login",
  sendOtp: "/api/v1/auth/restaurant/send-otp",
  verifyOtp: "/api/v1/auth/restaurant/verify-otp",
  logout: "/api/v1/auth/restaurant/logout",
  restaurantMe: "/api/v1/restaurant/profile",
  profileChangeRequests: "/api/v1/restaurant/profile/change-requests",
  changePassword: "/api/v1/auth/restaurant/change-password",
  forgotPassword: "/api/v1/auth/restaurant/forgot-password",
  resetPassword: "/api/v1/auth/restaurant/reset-password",
  approval: "/api/v1/restaurants/registration",
  orders: "/api/v1/restaurant/orders",
  /** A literal {id} segment is replaced with the order number. */
  updateOrder: "/api/v1/restaurant/orders/{id}/status",
  /** PATCH { undelivered_reason }: takes the order number. {id} is replaced. */
  undeliveredOrder: "/api/v1/restaurant/orders/{id}/undelivered",
  /**
   * TEMPORARY. Stands in for the TrainDhaba rider's "delivered" callback until
   * the rider app exists: POST, only for restaurants on TrainDhaba riders, and
   * only once the order is OUT_FOR_DELIVERY. A literal {id} segment is replaced
   * with the order number. Delete it (and its use in orderApi) when riders confirm.
   */
  fakeRiderDelivered: "/api/v1/fake-apis/orders/{id}/delivered",
  complaints: "/api/v1/restaurant/complaints",
  offers: "/api/v1/restaurant/offers",
  reviews: "/api/v1/restaurant/reviews",
  /** Average, spread of stars and reply counts; replaces the older /rating-summary. */
  ratingSummary: "/api/v1/restaurant/reviews/metrics",
  /** GET lists the restaurant's riders; POST (multipart) adds one. */
  riders: "/api/v1/restaurant/riders",
  /** A literal {id} segment is replaced with the rider UUID. */
  riderDetails: "/api/v1/restaurant/riders/{id}",
  groupOrders: "/api/v1/restaurant/orders/group-orders",
  /** A literal {id} segment is replaced with the group order's grp_ord_id. */
  updateGroupOrder: "/api/v1/restaurant/orders/group-orders/{id}/status",
  /** Accept or reject an ASSIGNED group order: POST { decision }. */
  respondGroupOrder: "/api/v1/restaurant/orders/group-orders/{id}/respond",
  /**
   * Insights: /metrics, /earnings-details, /settlement-breakdown,
   * /payment-distribution (own riders only), /orders, /orders/{ord_id},
   * /undelivered, /total-sale-value, /cod and /prepaid (own riders only).
   */
  insights: "/api/v1/restaurant/insights",
  /** Payments: /summary, /breakdown, /history, /history/{id}, /regular-payout, /emergency-payout. */
  payments: "/api/v1/restaurant/payments",
  notifications: "/api/notifications",
} as const;
/**
 * Public URL that menu picture storage paths are appended to, e.g. the
 * Supabase `.../storage/v1/object/public/menu_item_images` bucket URL.
 * Pictures show a placeholder while it is not set.
 */
export const MENU_IMAGE_BASE_URL =
  process.env.NEXT_PUBLIC_MENU_IMAGE_BASE_URL?.replace(/\/+$/, "") || "";
export function endpoint(path: string | undefined): string {
  if (!path) throw new Error("This feature is not connected to an API yet.");
  return path;
}

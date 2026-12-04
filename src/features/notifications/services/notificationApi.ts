import { baseApi } from "@/core/api/baseApi";
import { API_PATHS } from "@/core/constants/config";
import type { AlertSource, PortalNotification } from "../models/notification";

type Row = Record<string, unknown>;
const row = (value: unknown): Row => value && typeof value === "object" ? value as Row : {};
const str = (value: unknown) => typeof value === "string" ? value : "";

export interface NotificationPage {
  notifications: PortalNotification[];
  unreadCount: number;
  nextCursor: string | null;
  hasMore: boolean;
}

export function parseNotificationPage(value: unknown): NotificationPage {
  const response = row(value), pagination = row(response.pagination);
  const notifications = (Array.isArray(response.data) ? response.data : []).map((value: unknown) => {
    const n = row(value), type = str(n.notification_type).toUpperCase();
    const source: AlertSource = type.includes("ORDER") ? "orders" : type.includes("PAYMENT") || type.includes("PAYOUT") ? "payments" : type.includes("OFFER") ? "offers" : type.includes("MENU") || type.includes("STOCK") ? "menu" : type.includes("PROFILE") ? "profile" : type.includes("SETTING") ? "settings" : "other";
    const href = source === "orders" ? "/orders" : source === "payments" ? "/payments" : source === "offers" ? "/offers" : source === "menu" ? "/menu/items" : source === "profile" ? "/profile" : null;
    const date = new Date(str(n.created_at));
    return {
      id: str(n.id), type: str(n.notification_type), source, href,
      title: str(n.title) === type ? type.replace(/^RESTAURANT_/, "").toLowerCase().replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : str(n.title), message: str(n.body),
      createdAt: str(n.created_at),
      time: Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }),
      read: n.is_read === true,
    };
  });
  return { notifications, unreadCount: typeof response.unread_notification_count === "number" ? response.unread_notification_count : 0, nextCursor: str(pagination.next_cursor) || null, hasMore: pagination.has_more === true };
}

export const notificationApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getNotifications: build.query<NotificationPage, { cursor?: string; limit?: number; is_read?: boolean } | void>({
      query: (params) => ({ url: API_PATHS.notifications, params: params || undefined }),
      transformResponse: parseNotificationPage,
      providesTags: ["Notifications"],
    }),
  }),
});
export const { useGetNotificationsQuery, useLazyGetNotificationsQuery } = notificationApi;

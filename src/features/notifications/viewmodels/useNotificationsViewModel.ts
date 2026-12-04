"use client";
import { useState } from "react";
import { DEMO_MODE } from "@/core/constants/config";
import { useGetNotificationsQuery, useLazyGetNotificationsQuery, type NotificationPage } from "../services/notificationApi";
import type { AlertSource, PortalNotification } from "../models/notification";

export function useNotificationsViewModel() {
  const query = useGetNotificationsQuery(undefined, { skip: DEMO_MODE });
  const [fetchPage, pageQuery] = useLazyGetNotificationsQuery();
  const [loaded, setLoaded] = useState<{ base: NotificationPage; older: PortalNotification[]; cursor: string | null; hasMore: boolean } | null>(null);
  const current = loaded?.base === query.data ? loaded : null;
  const older = current?.older ?? [];
  const cursor = current ? current.cursor : query.data?.nextCursor ?? null;
  const hasMore = current ? current.hasMore : query.data?.hasMore ?? false;
  const notifications = [...(query.data?.notifications ?? []), ...older];
  const unread = notifications.filter((n) => !n.read);
  const loadMore = async () => {
    if (!cursor || pageQuery.isFetching) return;
    try {
      const page = await fetchPage({ cursor }).unwrap();
      if (!query.data) return;
      const base = query.data;
      setLoaded((previous) => {
        const existing = previous?.base === base ? previous.older : [];
        const ids = new Set([...base.notifications, ...existing].map ( (n) => n.id));
        return { base, older: [...existing, ...page.notifications.filter((n) => !ids.has(n.id))], cursor: page.nextCursor, hasMore: page.hasMore };
      });
    } catch { /* The query exposes the error for retry. */ }
  };
  return {
    notifications,
    unreadCount: query.data?.unreadCount ?? 0,
    hasAlert: (source: AlertSource) => unread.some((n) => n.source === source),
    hasPageAlert: (href: string) => unread.some((n) => n.href === href),
    isLoading: query.isLoading,
    error: query.isError,
    retry: query.refetch,
    hasMore: hasMore && !!cursor,
    loadingMore: pageQuery.isFetching,
    loadMoreError: pageQuery.isError,
    loadMore,
  };
}
export type NotificationsViewModel = ReturnType<typeof useNotificationsViewModel>;

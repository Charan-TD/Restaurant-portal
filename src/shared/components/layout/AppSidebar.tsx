"use client";
import type { ReactElement } from "react";
import NextLink from "next/link";
import { Box, ButtonBase, SvgIcon, Typography } from "@mui/material";
import { BrandLogo } from "./BrandLogo";
import {
  railItemFor,
  type RailItem,
  type RailItemId,
} from "@/core/constants/navigation";
import { tokens } from "@/core/theme/tokens";

/** Width of the icon rail, and of the logo tile above it. */
export const SIDEBAR_WIDTH = 88;

const iconPaths: Record<RailItemId, ReactElement> = {
  orders: <><path d="M5 7h14l1 13H4L5 7Z" /><path d="M9 7V5a3 3 0 0 1 6 0v2M9 13l2 2 4-4" /></>,
  groupOrders: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M16 3.1a4 4 0 0 1 0 7.8M20 21v-2a4 4 0 0 0-3-3.87" /><circle cx="10" cy="7" r="4" /></>,
  menu: <><path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M20 21V3c-3 0-5 3-5 7v3h5" /></>,
  insights: <><path d="M4 3v18h17M8 16v-4M12 16V8M16 16v-6" /></>,
  payments: <><rect x="3" y="5" width="18" height="15" rx="2" /><path d="M3 8h18M17 12h4v5h-4a2.5 2.5 0 0 1 0-5ZM17 14.5h.01" /></>,
  offers: <><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V4a1 1 0 0 1 1-1h9l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r=".8" /></>,
  riders: <><circle cx="5.5" cy="17.5" r="3.5" /><circle cx="18.5" cy="17.5" r="3.5" /><circle cx="15" cy="5" r="1" /><path d="m5.5 17.5 4-7 3 3h3l3 4M12.5 13.5l-2 4h-5M9.5 10.5l2-2 3 2h2" /></>,
  profile: <><path d="M4 10v10h16V10M3 10l2-6h14l2 6a2.5 2.5 0 0 1-4 2 2.5 2.5 0 0 1-3 0 2.5 2.5 0 0 1-4 0 2.5 2.5 0 0 1-3 0 2.5 2.5 0 0 1-4-2ZM9 20v-5h6v5" /></>,
};

export interface AppSidebarProps {
  items: RailItem[];
  pathname: string;
  /** A red count over an item's icon, e.g. orders still to finish. */
  badges?: Partial<Record<RailItemId, number>>;
  onNavigate: (href: string) => void;
}

/** The narrow icon rail: logo tile on top, one stacked icon and label per section. */
export function AppSidebar({
  items,
  pathname,
  badges = {},
  onNavigate,
}: AppSidebarProps) {
  const active = railItemFor(pathname)?.id;
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: tokens.color.card,
      }}
    >
      <Box
        component={NextLink}
        href="/dashboard"
        aria-label="TrainDhaba home"
        sx={{
          width: SIDEBAR_WIDTH,
          height: 72,
          flexShrink: 0,
          display: "grid",
          placeItems: "center",
          bgcolor: tokens.color.card,
          borderBottom: `1px solid ${tokens.color.borderSubtle}`,
        }}
      >
        <BrandLogo size={SIDEBAR_WIDTH} height={72} radius={0} />
      </Box>
      <Box
        component="nav"
        aria-label="Main menu"
        sx={{ display: "grid", alignContent: "start" }}
      >
        {items.map((item) => {
          const selected = active === item.id,
            count = badges[item.id] ?? 0;
          return (
            <ButtonBase
              key={item.id}
              aria-label={item.label}
              aria-current={selected ? "page" : undefined}
              onClick={() => onNavigate(item.href)}
              sx={{
                position: "relative",
                height: 72,
                width: "100%",
                flexDirection: "column",
                gap: 0.5,
                color: selected ? tokens.color.primary : tokens.color.textMuted,
                bgcolor: selected ? tokens.color.primarySubtle : "transparent",
                "&:hover": {
                  bgcolor: selected
                    ? tokens.color.primarySubtle
                    : tokens.color.sunken,
                },
                "&::before": selected
                  ? {
                      content: '""',
                      position: "absolute",
                      left: 0,
                      top: 14,
                      bottom: 14,
                      width: 3,
                      borderRadius: "0 3px 3px 0",
                      bgcolor: tokens.color.primary,
                    }
                  : undefined,
              }}
            >
              <Box sx={{ position: "relative", display: "grid" }}>
                <SvgIcon sx={{ fontSize: 22, fill: "none" }} viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                  {iconPaths[item.id]}
                </SvgIcon>
                {count > 0 && (
                  <Box
                    component="span"
                    sx={{
                      position: "absolute",
                      top: -6,
                      right: -9,
                      minWidth: 18,
                      height: 18,
                      px: 0.5,
                      borderRadius: "999px",
                      fontSize: 11,
                      lineHeight: "18px",
                      fontWeight: 700,
                      textAlign: "center",
                      color: "#fff",
                      bgcolor: "#d93025",
                    }}
                  >
                    {count > 99 ? "99+" : count}
                  </Box>
                )}
              </Box>
              <Typography
                component="span"
                sx={{ fontSize: 12, lineHeight: "16px", fontWeight: 500 }}
              >
                {item.label}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}

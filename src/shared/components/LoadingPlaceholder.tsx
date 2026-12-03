"use client";
import { Box, Skeleton } from "@mui/material";
import { DelayedLoading } from "./DelayedLoading";

/** A neutral placeholder for content that has not arrived from the API yet. */
export function LoadingPlaceholder({ label = "Loading", rows = 4 }: { label?: string; rows?: number }) {
  return (
    <Box role="status" aria-label={label} aria-busy="true">
      <DelayedLoading>
      <Box sx={{ p: { xs: 2, md: 3 }, display: "grid", gap: 2 }}>
      <Skeleton variant="rounded" width="35%" height={28} />
      <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" } }}>
        {[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={88} />)}
      </Box>
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} variant="rounded" height={56} />)}
      </Box>
      </DelayedLoading>
    </Box>
  );
}

"use client";
import { useState } from "react";
import { Box, Skeleton } from "@mui/material";
import type { ReactNode } from "react";
import { DelayedLoading } from "./DelayedLoading";

/** Keeps a placeholder visible until the image has actually loaded. */
export function LoadingImage({ src, loading, fallback }: { src?: string; loading?: boolean; fallback: ReactNode }) {
  const [result, setResult] = useState<{ src: string; ok: boolean }>();
  const pending = loading || (!!src && result?.src !== src);
  return <Box sx={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", overflow: "hidden", borderRadius: "inherit" }}>
    {pending ? <DelayedLoading><Skeleton variant="rectangular" width="100%" height="100%" /></DelayedLoading> : (!src || !result?.ok) ? fallback : null}
    {src && <Box component="img" src={src} alt="" onLoad={() => setResult({ src, ok: true })} onError={() => setResult({ src, ok: false })} sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", visibility: !pending && result?.ok ? "visible" : "hidden" }} />}
  </Box>;
}

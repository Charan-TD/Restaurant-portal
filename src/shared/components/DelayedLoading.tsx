"use client";
import { useEffect, useState, type ReactNode } from "react";

/** Avoid flashing a placeholder for requests that complete quickly. */
export function DelayedLoading({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 300);
    return () => clearTimeout(timer);
  }, []);
  return visible ? children : null;
}

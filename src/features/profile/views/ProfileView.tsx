"use client";
import { ToastAlert } from "@/core/providers/ToastProvider";
import { ScreenSurface } from "@/shared/components/layout/ScreenSurface";
import { useProfileViewModel } from "../viewmodels/useProfileViewModel";
import { ProfileLayout } from "./ProfileLayout";
import { LoadingPlaceholder } from "@/shared/components/LoadingPlaceholder";
export function ProfileView() {
  const vm = useProfileViewModel();
  if (vm.detailsLoading) return <LoadingPlaceholder label="Loading profile" />;
  return (
    <ScreenSurface>
      {vm.saved && (
        <ToastAlert severity="success" onClose={vm.dismissSaved} sx={{ mb: 3 }}>
          Profile updated.
        </ToastAlert>
      )}
      {vm.error && (
        <ToastAlert severity="error" sx={{ mb: 3 }}>
          {vm.error}
        </ToastAlert>
      )}
      <ProfileLayout vm={vm} />
    </ScreenSurface>
  );
}

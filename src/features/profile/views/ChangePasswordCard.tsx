"use client";
import { Box, IconButton, Typography } from "@mui/material";
import LockOutlined from "@mui/icons-material/LockOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import Link from "next/link";
import { ToastAlert } from "@/core/providers/ToastProvider";
import { CommonButton } from "@/shared/components/actions/CommonButton";
import { PasswordField } from "@/shared/components/form/PasswordField";
import { PasswordChecklist } from "@/features/onboarding/components/PasswordChecklist";
import { passwordRules } from "@/features/onboarding/models/validation";
import { DEMO_MODE } from "@/core/constants/config";
import { useChangePasswordViewModel } from "../viewmodels/useChangePasswordViewModel";

export function ChangePasswordCard({ onClose }: { onClose?: () => void }) {
  const vm = useChangePasswordViewModel();
  const level = passwordRules.filter((rule) => rule.test(vm.next)).length;
  const cancel = () => onClose ? onClose() : vm.cancel();
  if (DEMO_MODE) return <Typography>Password changes are available when connected to the live API.</Typography>;
  return (
    <Box sx={{ p: { xs: 2.5, sm: 3 }, width: "100%", maxWidth: 520, bgcolor: "background.paper", borderRadius: "16px" }}>
      <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start", mb: 2.5 }}>
        <Box sx={{ width: 42, height: 42, borderRadius: "12px", display: "grid", placeItems: "center", bgcolor: "#fff1e8", color: "primary.main", flexShrink: 0 }}><LockOutlined /></Box>
        <Box sx={{ flex: 1 }}><Typography component="h2" sx={{ fontSize: 20, fontWeight: 700 }}>Change password</Typography><Typography sx={{ fontSize: 13, color: "text.secondary" }}>Update the password you use to sign in.</Typography></Box>
        {onClose && <IconButton aria-label="Close" disabled={vm.busy} onClick={cancel} size="small"><CloseOutlined /></IconButton>}
      </Box>
      {vm.done && <ToastAlert severity="success" sx={{ mb: 2 }}>Password changed.</ToastAlert>}
      {vm.error && <ToastAlert severity="error" sx={{ mb: 2 }}>{vm.error}</ToastAlert>}
      <Box component="form" noValidate onSubmit={vm.submit} sx={{ display: "grid", gap: 2 }}>
        <Box><Typography sx={{ fontWeight: 600, mb: 0.5 }}>Current password</Typography><PasswordField placeholder="Enter current password" autoComplete="current-password" value={vm.current} onChange={(e) => vm.setCurrent(e.target.value)} /><Box sx={{ textAlign: "right", mt: 0.5 }}><Box component={Link} href="/forgot-password" sx={{ color: "primary.main", fontSize: 13, textDecoration: "none" }}>Forgot password?</Box></Box></Box>
        <Box><Typography sx={{ fontWeight: 600, mb: 0.5 }}>New password</Typography><PasswordField placeholder="Create a new password" autoComplete="new-password" value={vm.next} onChange={(e) => vm.setNext(e.target.value)} /><Box sx={{ display: "flex", gap: 0.5, mt: 1 }}>{[0, 1, 2, 3].map((i) => <Box key={i} sx={{ flex: 1, height: 4, borderRadius: 2, bgcolor: i < level ? "success.main" : "#e6e6e6" }} />)}</Box><PasswordChecklist value={vm.next} rules={passwordRules} /></Box>
        <Box><Typography sx={{ fontWeight: 600, mb: 0.5 }}>Confirm new password</Typography><PasswordField placeholder="Re-enter new password" autoComplete="new-password" value={vm.confirm} error={!!vm.confirm && vm.confirm !== vm.next} helperText={vm.confirm && vm.confirm !== vm.next ? "Passwords do not match." : ""} onChange={(e) => vm.setConfirm(e.target.value)} /></Box>
        <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.5, mt: 1 }}><CommonButton variant="outlined" disabled={vm.busy} onClick={cancel}>Cancel</CommonButton><CommonButton type="submit" variant="contained" disabled={vm.busy || !vm.current || !vm.next || !vm.confirm || vm.next !== vm.confirm || !passwordRules.every((rule) => rule.test(vm.next))}>{vm.busy ? "Updating…" : "Update password"}</CommonButton></Box>
      </Box>
    </Box>
  );
}

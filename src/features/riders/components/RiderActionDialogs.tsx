"use client";
import { useEffect, useState } from "react";
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  Skeleton,
  Typography,
} from "@mui/material";
import { ToastAlert } from "@/core/providers/ToastProvider";
import { CommonButton } from "@/shared/components/actions/CommonButton";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import { COUNTRY_CODE } from "@/features/onboarding/models/registration";
import { tokens } from "@/core/theme/tokens";
import { useLazyGetRiderDetailsQuery } from "../services/riderApi";
import type { Rider } from "../models/rider";

/** Asks before removing a rider. `onConfirm` resolves to an error message, or "" when removed. */
export function RemoveRiderDialog({
  rider,
  onClose,
  onConfirm,
}: {
  rider?: Rider;
  onClose: () => void;
  onConfirm: (rider: Rider) => Promise<string>;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <Dialog open={!!rider} onClose={busy ? undefined : onClose}>
      <DialogTitle>Remove {rider?.name}?</DialogTitle>
      <DialogContent>
        {error && (
          <ToastAlert severity="error" sx={{ mb: 1.5 }}>
            {error}
          </ToastAlert>
        )}
        <DialogContentText>
          They will no longer be offered for your orders. This cannot be undone.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <CommonButton onClick={onClose} disabled={busy}>
          Cancel
        </CommonButton>
        <CommonButton
          color="error"
          variant="contained"
          disabled={busy}
          onClick={async () => {
            if (!rider) return;
            setBusy(true);
            setError("");
            const failure = await onConfirm(rider);
            setBusy(false);
            if (failure) setError(failure);
            else onClose();
          }}
        >
          {busy ? "Removing…" : "Remove rider"}
        </CommonButton>
      </DialogActions>
    </Dialog>
  );
}

/** Lists the signed document links returned by GET /restaurant/riders. */
export function RiderDocumentsDialog({
  rider,
  onClose,
}: {
  rider?: Rider;
  onClose: () => void;
}) {
  const [fetchRider, detail] = useLazyGetRiderDetailsQuery();
  useEffect(() => {
    if (rider?.uuid) void fetchRider(rider.uuid);
  }, [rider?.uuid, fetchRider]);
  const selected = detail.currentData?.uuid === rider?.uuid ? detail.currentData : rider;
  const documents = selected?.documents ?? [];
  const details: { label: string; value?: string }[] = selected ? [
    { label: "Full name", value: selected.name },
    { label: "Mobile number", value: selected.phone ? `${COUNTRY_CODE} ${selected.phone}` : undefined },
    { label: "Date of birth", value: selected.dob },
    { label: "Gender", value: selected.gender },
    { label: "Aadhaar number", value: selected.aadhaarNumber },
    { label: "Driving licence number", value: selected.licenseNumber },
    { label: "Vehicle RC number", value: selected.rcNumber },
    { label: "PAN number", value: selected.panNumber },
    { label: "Police clearance number", value: selected.policeClearanceNumber },
  ] : [];
  return (
    <Dialog open={!!rider} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="rider-documents-title" slotProps={{ paper: { sx: { maxWidth: 640, borderRadius: "20px", boxShadow: "0 18px 60px rgba(0,0,0,.2)" } } }}>
      <DialogTitle id="rider-documents-title" sx={{ px: 3, py: 2.25, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, borderBottom: `1px solid ${tokens.color.borderSubtle}` }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography component="span" sx={{ display: "block", fontSize: 22, lineHeight: 1.25, fontWeight: 700 }}>Documents</Typography>
          {selected && <Typography component="span" sx={{ display: "block", fontSize: 14, color: "text.secondary", mt: 0.5 }}>{selected.name}{selected.phone ? ` · ${COUNTRY_CODE} ${selected.phone}` : ""}</Typography>}
        </Box>
        <IconButton aria-label="Close documents" onClick={onClose} sx={{ bgcolor: "#f5f5f5", borderRadius: 2 }}><CloseOutlined /></IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ px: 3, py: 0, maxHeight: "75vh", borderTop: 0, borderBottom: 0 }}>
        <>
          {detail.isFetching && (
            <Box aria-label="Loading rider details and documents" aria-busy="true" sx={{ py: 2 }}>
              <Skeleton variant="text" width={150} height={28} />
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: 1.5, p: 1.5, bgcolor: "#fafafa", borderRadius: 2 }}>
                {Array.from({ length: 8 }, (_, index) => <Skeleton key={index} variant="rounded" height={42} />)}
              </Box>
              <Skeleton variant="text" width={100} height={32} sx={{ mt: 1.5 }} />
              {Array.from({ length: 5 }, (_, index) => <Skeleton key={`doc-${index}`} variant="rounded" height={68} sx={{ my: 1 }} />)}
            </Box>
          )}
          {detail.isError && <ToastAlert severity="error" sx={{ mt: 2 }}>Could not load the latest rider details. Showing the roster details where available.</ToastAlert>}
          {!detail.isFetching && <>
          <Typography sx={{ pt: 2, pb: 1, fontWeight: 700, fontSize: 14 }}>Rider details</Typography>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, columnGap: 3, mb: 1, p: 1.5, bgcolor: "#fafafa", borderRadius: 2 }}>
            {details.map(({ label, value }) => (
              <Box key={label} sx={{ py: 1.25, borderBottom: "1px solid", borderColor: "divider" }}>
                <Typography sx={{ color: "text.secondary", fontSize: 12 }}>{label}</Typography>
                <Typography sx={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{value || "Not provided"}</Typography>
              </Box>
            ))}
          </Box>
          <Typography sx={{ pt: 1.5, pb: 0.5, fontWeight: 700, fontSize: 16 }}>Documents</Typography>
        {documents.length ? (
          <Box>
            {documents.map((document) => (
              <Box
                key={document.title}
                sx={{ display: "flex", alignItems: "center", gap: { xs: 1, sm: 2 }, py: 1.5, borderBottom: "1px solid", borderColor: "#eeeeee", "&:last-child": { borderBottom: 0 } }}
              >
                <Box sx={{ width: 48, height: 48, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 2, bgcolor: document.url ? "#eaf8ef" : "#f5f5f5", color: document.url ? "#198754" : "text.secondary" }}>
                  <DescriptionOutlined />
                </Box>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography sx={{ fontSize: 15, fontWeight: 700 }}>{document.title}</Typography>
                  <Typography sx={{ fontSize: 13, color: "text.secondary" }}>{document.url ? "Document available" : "Not uploaded"}</Typography>
                </Box>
                <Typography sx={{ display: { xs: "none", sm: "block" }, px: 1.25, py: 0.4, borderRadius: 10, bgcolor: document.url ? "#e3f8e9" : "#f1f2f3", color: document.url ? "#16804a" : "text.secondary", fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>{document.url ? "Uploaded" : "Missing"}</Typography>
                {document.url && (
                  <CommonButton
                    size="small"
                    variant="outlined"
                    sx={{ borderColor: tokens.color.border, color: tokens.color.text, minWidth: 72 }}
                    onClick={() => window.open(document.url, "_blank", "noopener,noreferrer")}
                  >
                    View
                  </CommonButton>
                )}
              </Box>
            ))}
          </Box>
        ) : (
          <DialogContentText sx={{ py: 2 }}>No rider documents are available.</DialogContentText>
        )}
          </>}
        </>
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2.25, borderTop: `1px solid ${tokens.color.borderSubtle}` }}>
        <CommonButton variant="contained" onClick={onClose} sx={{ bgcolor: tokens.color.primary, minWidth: 112 }}>Done</CommonButton>
      </DialogActions>
    </Dialog>
  );
}

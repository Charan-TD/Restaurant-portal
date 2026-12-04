"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Avatar,
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  List,
  ListItemAvatar,
  ListItemButton,
  ListItemText,
  Radio,
  Typography,
} from "@mui/material";
import PersonAddAltOutlined from "@mui/icons-material/PersonAddAltOutlined";
import PersonOutlined from "@mui/icons-material/PersonOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import { DEMO_MODE } from "@/core/constants/config";
import { CommonButton } from "@/shared/components/actions/CommonButton";
import type { Rider } from "../models/rider";
import { useRidersViewModel } from "../viewmodels/useRidersViewModel";
/**
 * Pick which of the restaurant's riders takes an order, or go to the Riders
 * screen to add one with the required documents.
 */
export function AssignRiderDialog({
  open,
  orderLabel,
  confirmLabel = "Assign and hand over",
  busy,
  onClose,
  onAssign,
}: {
  open: boolean;
  /** Shown in the title, e.g. the order number. */
  orderLabel: string;
  /** The confirm button, e.g. "Assign and mark picked up". */
  confirmLabel?: string;
  busy?: boolean;
  onClose: () => void;
  onAssign: (rider: Rider) => void;
}) {
  const router = useRouter(),
    { riders, loading, error } = useRidersViewModel({ skip: !open || DEMO_MODE }),
    [picked, setPicked] = useState<string>(),
    chosen = riders.find((r) => r.id === picked);
  return (
    <>
      <Dialog
        open={open}
        onClose={busy ? undefined : onClose}
        fullWidth
        maxWidth="sm"
        slotProps={{ paper: { sx: { borderRadius: "20px", p: { xs: 0.5, sm: 1.5 } } } }}
      >
        <DialogTitle sx={{ fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          Choose rider
          <IconButton aria-label="Close" disabled={busy} onClick={onClose}><CloseOutlined /></IconButton>
        </DialogTitle>
        <DialogContent aria-label={`Choose rider for ${orderLabel}`} sx={{ px: 3, pb: 0 }}>
          {riders.length ? (
            <List disablePadding>
              {riders.map((rider) => (
                <ListItemButton
                  key={rider.id}
                  selected={chosen?.id === rider.id}
                  disabled={busy}
                  onClick={() => setPicked(rider.id)}
                  sx={{ mb: 1.25, minHeight: 76, px: 2, border: "1px solid", borderColor: chosen?.id === rider.id ? "primary.main" : "divider", borderRadius: "14px", "&.Mui-selected": { bgcolor: "#fff7f1", boxShadow: "inset 0 0 0 1px", boxShadowColor: "primary.main" }, "&.Mui-selected:hover": { bgcolor: "#fff1e8" } }}
                >
                  <ListItemAvatar>
                    <Avatar src={rider.photoUrl} alt={rider.name} sx={{ bgcolor: "#f1f2f3", color: "text.primary", fontSize: 15, fontWeight: 700, width: 48, height: 48 }}>
                      {rider.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || <PersonOutlined />}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={rider.name}
                    secondary={rider.onDelivery ? "On delivery" : rider.onDuty === false ? "Off duty" : rider.onDuty === true && rider.onDelivery === false ? "Free" : rider.onDuty === true ? "On duty" : "Status unavailable"}
                    slotProps={{ primary: { sx: { fontWeight: 700 } }, secondary: { sx: { color: rider.onDuty === true && !rider.onDelivery ? "success.main" : "text.secondary", fontSize: 13 } } }}
                  />
                  <Radio
                    edge="end"
                    checked={chosen?.id === rider.id}
                    tabIndex={-1}
                    slotProps={{ input: { "aria-label": `Select ${rider.name}` } }}
                  />
                </ListItemButton>
              ))}
            </List>
          ) : (
            <Box sx={{ p: 3, textAlign: "center", color: "text.secondary" }}>
              <Typography>
                {error ? "Could not load riders. Please try again." : loading
                  ? "Loading riders…"
                  : "You have not added any riders yet. Add one to hand this order over."}
              </Typography>
            </Box>
          )}
          {!loading && !error && !riders.length && (
            <Box
              sx={{
                p: 1.5,
              }}
            >
              <CommonButton
                fullWidth
                variant="text"
                disabled={busy}
                startIcon={<PersonAddAltOutlined />}
                onClick={() => router.push("/riders")}
              >
                Add a new rider
              </CommonButton>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <CommonButton
            fullWidth
            variant="contained"
            disabled={!chosen || loading || busy}
            onClick={() => chosen && onAssign(chosen)}
          >
            {confirmLabel}
          </CommonButton>
        </DialogActions>
      </Dialog>
    </>
  );
}

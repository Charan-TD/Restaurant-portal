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
    { riders, loading } = useRidersViewModel({ skip: !open || DEMO_MODE }),
    [picked, setPicked] = useState<string>(),
    chosen = riders.find((r) => r.id === picked);
  return (
    <>
      <Dialog
        open={open}
        onClose={busy ? undefined : onClose}
        fullWidth
        maxWidth="xs"
        slotProps={{ paper: { sx: { borderRadius: "20px", p: 1 } } }}
      >
        <DialogTitle sx={{ fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          Choose rider
          <IconButton aria-label="Close" disabled={busy} onClick={onClose}><CloseOutlined /></IconButton>
        </DialogTitle>
        <DialogContent aria-label={`Choose rider for ${orderLabel}`} sx={{ px: 2, pb: 0 }}>
          {riders.length ? (
            <List disablePadding>
              {riders.map((rider) => (
                <ListItemButton
                  key={rider.id}
                  selected={chosen?.id === rider.id}
                  onClick={() => setPicked(rider.id)}
                  sx={{ mb: 1, border: 1, borderColor: chosen?.id === rider.id ? "primary.main" : "divider", borderRadius: "12px", "&.Mui-selected": { bgcolor: "#fff7f1" } }}
                >
                  <ListItemAvatar>
                    <Avatar src={rider.photoUrl} alt={rider.name}>
                      {rider.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || <PersonOutlined />}
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={rider.name}
                    secondary={rider.phone ? `+91 ${rider.phone}` : undefined}
                    slotProps={{ primary: { sx: { fontWeight: 700 } } }}
                  />
                  <Radio
                    edge="end"
                    checked={chosen?.id === rider.id}
                    tabIndex={-1}
                  />
                </ListItemButton>
              ))}
            </List>
          ) : (
            <Box sx={{ p: 3, textAlign: "center", color: "text.secondary" }}>
              <Typography>
                {loading
                  ? "Loading riders…"
                  : "You have not added any riders yet. Add one to hand this order over."}
              </Typography>
            </Box>
          )}
          {!loading && (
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

"use client";
import { useState } from "react";
import { Avatar, Box, Chip, Divider, IconButton, Menu, MenuItem, Typography } from "@mui/material";
import MoreVert from "@mui/icons-material/MoreVert";
import EditOutlined from "@mui/icons-material/EditOutlined";
import FactCheckOutlined from "@mui/icons-material/FactCheckOutlined";
import DeleteOutlined from "@mui/icons-material/DeleteOutlined";
import { ToggleSwitch } from "@/shared/components/form/ToggleSwitch";
import type { Rider } from "../models/rider";
import { useSetRiderStatusMutation } from "../services/riderApi";
import { errorMessage } from "@/shared/utils/errors";
import TwoWheelerOutlined from "@mui/icons-material/TwoWheelerOutlined";
import { COUNTRY_CODE } from "@/features/onboarding/models/registration";
import { ToastAlert, useToast } from "@/core/providers/ToastProvider";
import { cardHeaderSx, cardSx, tokens } from "@/core/theme/tokens";
import { PageHeader } from "@/shared/components/layout/PageHeader";
import { ScreenSurface } from "@/shared/components/layout/ScreenSurface";
import { StatTile } from "@/shared/components/layout/StatTile";
import { AddRiderPanel } from "../components/AddRiderPanel";
import { RemoveRiderDialog, RiderDocumentsDialog } from "../components/RiderActionDialogs";
import { useRidersViewModel } from "../viewmodels/useRidersViewModel";
import { useRidersOwner } from "../viewmodels/useRidersOwner";
import { LoadingPlaceholder } from "@/shared/components/LoadingPlaceholder";
/** The riders the restaurant has added. */
export function RidersView() {
  const { ownRiders, trainDhabaRiders } = useRidersOwner();
  if (ownRiders) return <OwnRidersView />;
  // Still checking with the server which kind of restaurant this is.
  if (!trainDhabaRiders)
    return (
      <LoadingPlaceholder label="Loading riders" />
    );
  // TrainDhaba's riders: reached only by its address, as the menu hides it.
  return (
    <>
      <PageHeader
        eyebrow="Riders"
        title="Riders"
        subtitle="TrainDhaba's riders deliver your orders."
      />
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 1.5,
          py: 6,
          textAlign: "center",
        }}
      >
        <TwoWheelerOutlined color="disabled" sx={{ fontSize: 48 }} />
        <Typography variant="h6">You don&apos;t need to add riders</Typography>
        <Typography color="text.secondary" sx={{ maxWidth: 440 }}>
          Your restaurant uses TrainDhaba riders. When an order is being
          prepared, use Search for rider in Live orders and a TrainDhaba rider
          will collect it.
        </Typography>
      </Box>
    </>
  );
}
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
const tableSx = {
  width: "100%",
  borderCollapse: "collapse",
  "& th": {
    textAlign: "left",
    px: 3,
    py: 1.25,
    fontSize: 12,
    lineHeight: "16px",
    fontWeight: 600,
    letterSpacing: "0.3px",
    textTransform: "uppercase",
    color: tokens.color.textMuted,
    bgcolor: tokens.color.sunken,
    borderTop: `1px solid ${tokens.color.borderSubtle}`,
  },
  "& td": {
    px: 3,
    py: 1.5,
    borderTop: `1px solid ${tokens.color.borderSubtle}`,
  },
} as const;
/** The restaurant's own riders in a table, with the Add rider card beside it. */
function OwnRidersView() {
  const vm = useRidersViewModel(),
    [setRiderStatus] = useSetRiderStatusMutation(),
    [updatingStatus, setUpdatingStatus] = useState<string>(),
    [menu, setMenu] = useState<{ el: HTMLElement; rider: Rider }>(),
    [editing, setEditing] = useState<Rider>(),
    [removing, setRemoving] = useState<Rider>(),
    [documents, setDocuments] = useState<Rider>(),
    toast = useToast(),
    rows = vm.riders.map((rider) => {
      const on = rider.onDuty === true;
      return { rider, on };
    }),
    onDuty = rows.filter((r) => r.on);
  if (vm.loading) return <LoadingPlaceholder label="Loading riders" />;
  return (
    <ScreenSurface>
      {vm.error && (
        <ToastAlert severity="error" sx={{ mt: 2 }}>
          {vm.error}
        </ToastAlert>
      )}
      <Box
        sx={{
          mt: 2.5,
          display: "grid",
          gap: 3,
          alignItems: "start",
          gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 1fr) 360px" },
        }}
      >
        <Box sx={{ display: "grid", gap: 2.5 }}>
          <Box
            sx={{
              display: "grid",
              gap: 2.5,
              gridTemplateColumns: { xs: "1fr", sm: "repeat(2, 1fr)" },
            }}
          >
            <StatTile
              label="On duty now"
              value={rows.length && rows.every((row) => row.rider.onDuty !== undefined) ? `${onDuty.length} of ${rows.length}` : "—"}
              note="Riders currently marked on duty"
            />
            <StatTile
              label="Deliveries today"
              value={rows.reduce((total, row) => total + (row.rider.deliveriesToday ?? 0), 0)}
              note="Deliveries recorded today"
            />
          </Box>
          <Box sx={{ ...cardSx, overflow: "hidden" }}>
            <Box sx={{ ...cardHeaderSx, borderBottom: 0 }}>
              <Typography className="title" component="span">
                My riders
              </Typography>
              <Typography
                className="subtitle"
                component="span"
                sx={{ ml: 1.5 }}
              >
                Turn a rider off when they leave for the day
              </Typography>
            </Box>
            {rows.length ? (
              <Box component="table" sx={tableSx}>
                <thead>
                  <tr>
                    <th>Rider</th>
                    <th>Today</th>
                    <th>On duty</th>
                    <th aria-label="Actions" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ rider, on }) => (
                    <tr key={rider.id}>
                      <td>
                        <Box
                          sx={{ display: "flex", alignItems: "center", gap: 1.5 }}
                        >
                          <Avatar
                            src={rider.photoUrl}
                            alt={rider.name}
                            sx={{
                              width: 36,
                              height: 36,
                              fontSize: 13,
                              fontWeight: 700,
                              color: tokens.color.text,
                              bgcolor: tokens.color.muted,
                            }}
                          >
                            {initials(rider.name)}
                          </Avatar>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography
                              component="div"
                              noWrap
                              sx={{
                                fontWeight: 600,
                                fontSize: 15,
                                lineHeight: "20px",
                              }}
                            >
                              <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}>
                                <span>{rider.name}</span>
                                {rider.adminApproved !== undefined && (
                                  <Chip
                                    size="small"
                                    label={rider.adminApproved ? "Approved" : "Pending approval"}
                                    sx={{ height: 22, fontSize: 11, fontWeight: 700, bgcolor: rider.adminApproved ? "#e8f5ec" : "#fff4df", color: rider.adminApproved ? "#187443" : "#9a5b00" }}
                                  />
                                )}
                              </Box>
                            </Typography>
                            <Typography
                              sx={{ fontSize: 13, color: tokens.color.textMuted }}
                            >
                              {COUNTRY_CODE} {rider.phone}
                            </Typography>
                          </Box>
                        </Box>
                      </td>
                      <td style={{ fontWeight: 600 }}>
                        {rider.deliveriesToday ?? "—"}
                      </td>
                      <td>
                        <ToggleSwitch
                          checked={on}
                          disabled={!!updatingStatus || rider.onDuty === undefined || !rider.statusId || rider.adminApproved === false}
                          onChange={async (_, status) => {
                            setUpdatingStatus(rider.id);
                            try {
                              await setRiderStatus({ id: rider.statusId!, status }).unwrap();
                            } catch (error) {
                              toast.error(errorMessage(error));
                            } finally {
                              setUpdatingStatus(undefined);
                            }
                          }}
                          slotProps={{
                            input: {
                              "aria-label": `${rider.name} on duty`,
                            },
                          }}
                        />
                      </td>
                      <td style={{ textAlign: "right", width: 56 }}>
                        <IconButton
                          size="small"
                          aria-label={`More for ${rider.name}`}
                          onClick={(e) =>
                            setMenu({ el: e.currentTarget, rider })
                          }
                        >
                          <MoreVert fontSize="small" />
                        </IconButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Box>
            ) : (
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 1,
                  py: 6,
                  color: tokens.color.textSubtle,
                  borderTop: `1px solid ${tokens.color.borderSubtle}`,
                }}
              >
                <TwoWheelerOutlined sx={{ fontSize: 44, opacity: 0.5 }} />
                <Typography>
                  {vm.loading ? "Loading riders…" : "No riders added yet."}
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
        <AddRiderPanel
          key={editing?.id ?? "add"}
          saving={vm.adding}
          onAdd={vm.addRider}
          rider={editing}
          onCancelEdit={() => setEditing(undefined)}
          onEdit={(rider, changes) => rider.statusId
            ? vm.editRider(rider.statusId, changes)
            : Promise.resolve("This rider has no public ID, so their details cannot be updated.")}
        />
      </Box>
      <Menu
        anchorEl={menu?.el}
        open={Boolean(menu)}
        onClose={() => setMenu(undefined)}
        slotProps={{
          paper: { sx: { minWidth: 220, borderRadius: 2, boxShadow: "0 4px 18px rgba(0, 0, 0, 0.16)" } },
          list: { sx: { py: 0.5, "& .MuiMenuItem-root": { gap: 2, px: 2, py: 1.5, fontSize: 15 } } },
        }}
      >
        <MenuItem
          onClick={() => {
            setEditing(menu?.rider);
            setMenu(undefined);
            setTimeout(() => document.getElementById("rider-name")?.scrollIntoView({ behavior: "smooth", block: "center" }), 0);
          }}
        >
          <EditOutlined fontSize="small" sx={{ color: "text.secondary" }} />
          Edit details
        </MenuItem>
        <MenuItem
          onClick={() => {
            setDocuments(menu?.rider);
            setMenu(undefined);
          }}
        >
          <FactCheckOutlined fontSize="small" sx={{ color: "text.secondary" }} />
          Document check
        </MenuItem>
        <Divider sx={{ my: 0.5 }} />
        <MenuItem
          sx={{ color: tokens.color.error }}
          onClick={() => {
            setRemoving(menu?.rider);
            setMenu(undefined);
          }}
        >
          <DeleteOutlined fontSize="small" />
          Remove rider
        </MenuItem>
      </Menu>
      <RemoveRiderDialog
        rider={removing}
        onClose={() => setRemoving(undefined)}
        onConfirm={async (rider) => {
          const failure = await vm.removeRider(rider.id);
          if (!failure) toast.success(`${rider.name} removed.`);
          return failure;
        }}
      />
      <RiderDocumentsDialog rider={documents} onClose={() => setDocuments(undefined)} />
    </ScreenSurface>
  );
}

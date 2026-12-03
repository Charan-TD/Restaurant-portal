"use client";
import { useState } from "react";
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  List,
  ListItem,
  ListItemText,
  Typography,
} from "@mui/material";
import { COUNTRY_CODE } from "@/features/onboarding/models/registration";
import { ToastAlert } from "@/core/providers/ToastProvider";
import { CommonButton } from "@/shared/components/actions/CommonButton";
import { CommonTextField } from "@/shared/components/form/CommonTextField";
import VisibilityOutlined from "@mui/icons-material/VisibilityOutlined";
import { FormField, prefixAdornment } from "@/shared/components/form/FormField";
import type { Rider } from "../models/rider";
import { docProblem, riderProblems, PHOTO_TYPES, PHOTO_MAX_BYTES } from "../models/rider";
import { CommonSelect } from "@/shared/components/form/CommonSelect";

/** Edit a rider's name and mobile number. `onSave` resolves to an error message, or "" when saved. */
export function EditRiderDialog({
  rider,
  onClose,
  onSave,
}: {
  rider?: Rider;
  onClose: () => void;
  onSave: (rider: Rider, change: FormData) => Promise<string>;
}) {
  return (
    <Dialog open={!!rider} onClose={onClose} fullWidth maxWidth="xs">
      {rider && <EditBody key={rider.id} rider={rider} onClose={onClose} onSave={onSave} />}
    </Dialog>
  );
}

function EditBody({
  rider,
  onClose,
  onSave,
}: {
  rider: Rider;
  onClose: () => void;
  onSave: (rider: Rider, change: FormData) => Promise<string>;
}) {
  const [name, setName] = useState(rider.name),
    [phone, setPhone] = useState(rider.phone),
    [values, setValues] = useState<Record<string, string>>({ date_of_birth: rider.dob ?? "", gender: rider.gender ?? "", aadhaar_number: "", pan_number: rider.panNumber ?? "", license_number: rider.licenseNumber ?? "", Bike_RC_number: rider.rcNumber ?? "", police_clearance_number: rider.policeClearanceNumber ?? "" }),
    [files, setFiles] = useState<Record<string, File>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    nameOk = name.trim().length >= 2,
    phoneOk = /^[6-9]\d{9}$/.test(phone);
  return (
    <Box
      component="form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (!nameOk || !phoneOk || busy) return;
        setBusy(true);
        const problems = riderProblems({ name, phone, aadhaarNumber: values.aadhaar_number, panNumber: values.pan_number.toUpperCase(), licenseNumber: values.license_number, rcNumber: values.Bike_RC_number, policeClearanceNumber: values.police_clearance_number });
        if (Object.keys(problems).length) { setError(Object.values(problems)[0]); setBusy(false); return; }
        const changes = new FormData();
        if (name.trim() !== rider.name) changes.append("rider_name", name.trim());
        if (phone !== rider.phone) changes.append("phone_number", phone);
        const initial: Record<string, string> = { date_of_birth: rider.dob ?? "", gender: rider.gender ?? "", aadhaar_number: "", pan_number: rider.panNumber ?? "", license_number: rider.licenseNumber ?? "", Bike_RC_number: rider.rcNumber ?? "", police_clearance_number: rider.policeClearanceNumber ?? "" };
        for (const [key, value] of Object.entries(values)) if (value.trim() !== initial[key]) changes.append(key, key === "pan_number" ? value.trim().toUpperCase() : value.trim());
        for (const [key, file] of Object.entries(files)) changes.append(key, file);
        if (!Array.from(changes.keys()).length) { setBusy(false); onClose(); return; }
        const failure = await onSave(rider, changes);
        setBusy(false);
        if (failure) setError(failure);
        else onClose();
      }}
    >
      <DialogTitle>Edit rider</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
        {error && <ToastAlert severity="error">{error}</ToastAlert>}
        <FormField label="Full name" htmlFor="edit-rider-name">
          <CommonTextField
            id="edit-rider-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={!nameOk}
            slotProps={{ htmlInput: { maxLength: 150 } }}
          />
        </FormField>
        <FormField label="Mobile number" htmlFor="edit-rider-phone">
          <CommonTextField
            id="edit-rider-phone"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))}
            error={!phoneOk}
            helperText={phoneOk ? undefined : "Enter a valid 10 digit mobile number."}
            slotProps={{
              htmlInput: { maxLength: 10, inputMode: "numeric" },
              input: { startAdornment: prefixAdornment(COUNTRY_CODE) },
            }}
          />
        </FormField>
        <FormField label="Date of birth" htmlFor="edit-rider-dob"><CommonTextField id="edit-rider-dob" type="date" value={values.date_of_birth} onChange={(e) => setValues({ ...values, date_of_birth: e.target.value })} /></FormField>
        <FormField label="Gender" htmlFor="edit-rider-gender"><CommonSelect id="edit-rider-gender" value={values.gender} options={["MALE", "FEMALE", "OTHER"]} onChange={(e) => setValues({ ...values, gender: e.target.value })} /></FormField>
        {[
          ["aadhaar_number", "Aadhaar number", "Enter a new number to replace the masked value"],
          ["license_number", "Driving licence number", "Licence number"],
          ["Bike_RC_number", "Vehicle RC number", "RC number"],
          ["pan_number", "PAN number", "PAN number"],
          ["police_clearance_number", "Police clearance number", "Police clearance number"],
        ].map(([key, label, placeholder]) => <FormField key={key} label={label} htmlFor={`edit-${key}`}><CommonTextField id={`edit-${key}`} value={values[key]} placeholder={placeholder} onChange={(e) => setValues({ ...values, [key]: e.target.value })} /></FormField>)}
        <Typography sx={{ fontWeight: 700 }}>Replace uploaded files</Typography>
        {[["rider_profile_img", "Profile photo"], ["aadhaar_img", "Aadhaar card"], ["license_img", "Driving licence"], ["bike_rc_img", "Vehicle RC"], ["Bike_RC", "Vehicle RC (additional file)"], ["pan_img", "PAN card"], ["police_clearance_doc", "Police clearance"]].map(([key, label]) => (
          <Box key={key} sx={{ display: "grid", gap: 0.5 }}>
            <Typography sx={{ fontWeight: 600 }}>{label}</Typography>
            <input type="file" aria-label={`Replace ${label}`} accept={key === "rider_profile_img" ? ".jpg,.jpeg,.png" : ".jpg,.jpeg,.png,.pdf"} onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const problem = key === "rider_profile_img" ? (!PHOTO_TYPES.includes(file.type) ? "Choose a JPG or PNG picture." : file.size > PHOTO_MAX_BYTES ? "The picture must be 5 MB or smaller." : "") : docProblem(file) || (key === "police_clearance_doc" && file.size > 2 * 1024 * 1024 ? "The file must be 2 MB or smaller." : "");
              if (problem) { setError(problem); e.target.value = ""; return; }
              setError(""); setFiles((current) => ({ ...current, [key]: file }));
            }} />
          </Box>
        ))}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5 }}>
        <CommonButton variant="outlined" onClick={onClose} disabled={busy}>
          Cancel
        </CommonButton>
        <CommonButton type="submit" variant="contained" disabled={!nameOk || !phoneOk || busy}>
          {busy ? "Saving…" : "Save"}
        </CommonButton>
      </DialogActions>
    </Box>
  );
}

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
  const documents = rider?.documents ?? [];
  return (
    <Dialog open={!!rider} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{rider ? `${rider.name} · Documents` : "Rider documents"}</DialogTitle>
      <DialogContent dividers sx={{ p: 0 }}>
        {documents.length ? (
          <List disablePadding>
            {documents.map((document) => (
              <ListItem
                key={document.title}
                divider
                secondaryAction={document.url ? (
                  <CommonButton
                    size="small"
                    startIcon={<VisibilityOutlined />}
                    onClick={() => window.open(document.url, "_blank", "noopener,noreferrer")}
                  >
                    View
                  </CommonButton>
                ) : <Typography sx={{ color: "text.secondary", fontSize: 13 }}>Not uploaded</Typography>}
              >
                <ListItemText primary={document.title} />
              </ListItem>
            ))}
          </List>
        ) : (
          <DialogContentText sx={{ p: 3 }}>No rider documents are available.</DialogContentText>
        )}
      </DialogContent>
      <DialogActions>
        <CommonButton onClick={onClose}>Close</CommonButton>
      </DialogActions>
    </Dialog>
  );
}

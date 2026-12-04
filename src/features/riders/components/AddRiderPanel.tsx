"use client";
import { useEffect, useState } from "react";
import { Box, ButtonBase, FormHelperText, Typography } from "@mui/material";
import CameraAltOutlined from "@mui/icons-material/CameraAltOutlined";
import CloseOutlined from "@mui/icons-material/CloseOutlined";
import DescriptionOutlined from "@mui/icons-material/DescriptionOutlined";
import FileUploadOutlined from "@mui/icons-material/FileUploadOutlined";
import { COUNTRY_CODE } from "@/features/onboarding/models/registration";
import { ToastAlert, useToast } from "@/core/providers/ToastProvider";
import { CommonButton } from "@/shared/components/actions/CommonButton";
import { CommonSelect } from "@/shared/components/form/CommonSelect";
import { CommonTextField } from "@/shared/components/form/CommonTextField";
import { FormField, prefixAdornment } from "@/shared/components/form/FormField";
import { cardSx, cardHeaderSx, tokens } from "@/core/theme/tokens";
import {
  DOC_TYPES,
  GENDERS,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  docProblem,
  riderProblems,
  type RiderForm,
  type Rider,
} from "../models/rider";

type DocKey = "aadhaar" | "license" | "rc" | "pan" | "police";
/** The documents the API takes, in the order the design lists them. */
const DOCS: {
  key: DocKey;
  title: string;
  hint: string;
  required: boolean;
  numberLabel: string;
  numberPlaceholder: string;
}[] = [
  { key: "aadhaar", title: "Aadhaar card", hint: "Front and back in one file", required: true, numberLabel: "Aadhaar number", numberPlaceholder: "12-digit Aadhaar" },
  { key: "license", title: "Driving licence", hint: "Must be valid", required: true, numberLabel: "Licence number", numberPlaceholder: "Licence number" },
  { key: "rc", title: "Vehicle RC", hint: "RC book or card", required: true, numberLabel: "RC number", numberPlaceholder: "RC number" },
  { key: "pan", title: "PAN card", hint: "Optional", required: false, numberLabel: "PAN number", numberPlaceholder: "ABCDE1234F" },
  { key: "police", title: "Police clearance", hint: "Optional · up to 2 MB", required: false, numberLabel: "Police clearance number", numberPlaceholder: "ABC123456789012" },
];
const accept = ".jpg,.jpeg,.png,.pdf," + DOC_TYPES.join(",");

/** One document row: Upload, or the file name with Added and a remove button. */
function DocRow({
  title,
  hint,
  file,
  uploaded,
  error,
  onPick,
  onClear,
}: {
  title: string;
  hint: string;
  file?: File;
  uploaded: boolean;
  error?: string;
  onPick: (file: File) => void;
  onClear: () => void;
}) {
  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          p: 1.5,
          border: `1px solid ${uploaded ? "#a8dbb9" : tokens.color.border}`,
          borderRadius: tokens.radius.input,
          bgcolor: uploaded ? "#f5fcf7" : undefined,
        }}
      >
        <Box
          sx={{
            width: 36,
            height: 36,
            flexShrink: 0,
            display: "grid",
            placeItems: "center",
            borderRadius: 1,
            bgcolor: file || uploaded ? "#e6f4ea" : tokens.color.sunken,
            color: file || uploaded ? "#1a7f37" : tokens.color.textMuted,
          }}
        >
          <DescriptionOutlined fontSize="small" />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontWeight: 600, fontSize: 14 }}>{title}</Typography>
          {uploaded && <Typography sx={{ fontSize: 12, fontWeight: 600, color: "#1a7f37" }}>Uploaded</Typography>}
          <Typography sx={{ fontSize: 12, color: tokens.color.textMuted, overflowWrap: "anywhere" }}>
            {file ? `${uploaded ? "Replacement selected" : "Selected"}: ${file.name}` : uploaded ? "Current document is saved" : hint}
          </Typography>
        </Box>
        {file ? (
          <>
            <Typography sx={{ fontSize: 12, fontWeight: 600, color: "#1a7f37" }}>
              {uploaded ? "Pending" : "Added"}
            </Typography>
            <ButtonBase aria-label={`Remove selected ${title} file`} onClick={onClear}>
              <CloseOutlined fontSize="small" />
            </ButtonBase>
          </>
        ) : (
          <CommonButton
            component="label"
            size="small"
            variant="outlined"
            startIcon={<FileUploadOutlined />}
          >
            {uploaded ? "Replace" : "Upload"}
            <input
              hidden
              type="file"
              accept={accept}
              onChange={(e) => {
                const picked = e.target.files?.[0];
                if (picked) onPick(picked);
                e.target.value = "";
              }}
            />
          </CommonButton>
        )}
      </Box>
      {file && uploaded && <FormHelperText sx={{ mx: 0 }}>Replacement will be saved when you update the rider.</FormHelperText>}
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Box>
  );
}

/** The Add rider card beside the rider list: photo, contact and documents. */
export function AddRiderPanel({
  saving,
  onAdd,
  rider,
  onEdit,
  onCancelEdit,
}: {
  saving: boolean;
  rider?: Rider;
  onEdit: (rider: Rider, changes: FormData) => Promise<string>;
  onCancelEdit: () => void;
  /** Resolves to an error message, or "" once the rider is saved. */
  onAdd: (rider: RiderForm) => Promise<string>;
}) {
  const toast = useToast(),
    empty = {
      name: rider?.name ?? "",
      phone: rider?.phone ?? "",
      dob: rider?.dob ?? "",
      gender: rider?.gender ?? "",
      numbers: { aadhaar: "", license: rider?.licenseNumber ?? "", rc: rider?.rcNumber ?? "", pan: rider?.panNumber ?? "", police: rider?.policeClearanceNumber ?? "" } as Record<DocKey, string>,
    },
    [form, setForm] = useState(empty),
    [photo, setPhoto] = useState<File>(),
    [files, setFiles] = useState<Partial<Record<DocKey, File>>>({}),
    [docErrors, setDocErrors] = useState<Partial<Record<DocKey, string>>>({}),
    [preview, setPreview] = useState<string>(),
    [saveError, setSaveError] = useState(""),
    [photoError, setPhotoError] = useState(""),
    [submitted, setSubmitted] = useState(false),
    [editingBusy, setEditingBusy] = useState(false),
    [changingAadhaar, setChangingAadhaar] = useState(false),
    set = <K extends keyof typeof empty>(key: K, value: (typeof empty)[K]) =>
      setForm((f) => ({ ...f, [key]: value })),
    setNumber = (key: DocKey, value: string) =>
      setForm((f) => ({ ...f, numbers: { ...f.numbers, [key]: value } })),
    payload = (): RiderForm => ({
      name: form.name.trim(),
      phone: form.phone,
      photo,
      dob: form.dob,
      gender: form.gender,
      aadhaarNumber: form.numbers.aadhaar,
      panNumber: form.numbers.pan.toUpperCase(),
      licenseNumber: form.numbers.license.trim(),
      rcNumber: form.numbers.rc.trim(),
      policeClearanceNumber: form.numbers.police.trim(),
      aadhaarFile: files.aadhaar,
      panFile: files.pan,
      licenseFile: files.license,
      rcFile: files.rc,
      policeClearanceFile: files.police,
    }),
    problems = riderProblems(payload()),
    // The design asks for the mobile number and every required document.
    missing = DOCS.some(
      (d) => d.required && (!files[d.key] || !form.numbers[d.key].trim()),
    ),
    ready = !Object.keys(problems).length && (!!rider || !missing) && !Object.values(docErrors).some(Boolean) && !photoError;
  // The chosen picture is previewed from a temporary link, released afterwards.
  useEffect(() => {
    if (!photo) {
      queueMicrotask(() => setPreview(undefined));
      return;
    }
    const url = URL.createObjectURL(photo);
    queueMicrotask(() => setPreview(url));
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  function choosePhoto(file?: File) {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type))
      return setPhotoError("Choose a JPG or PNG picture.");
    if (file.size > PHOTO_MAX_BYTES)
      return setPhotoError("The picture must be 5 MB or smaller.");
    setPhotoError("");
    setPhoto(file);
  }
  function chooseDoc(key: DocKey, file: File) {
    const problem = docProblem(file) || (key === "police" && file.size > 2 * 1024 * 1024 ? "The file must be 2 MB or smaller." : "");
    setDocErrors((e) => ({ ...e, [key]: problem }));
    if (!problem) setFiles((f) => ({ ...f, [key]: file }));
  }
  async function submit() {
    setSaveError("");
    setSubmitted(true);
    if (!ready || saving || editingBusy) return;
    if (rider) {
      const changes = new FormData();
      const fields: [string, string, string][] = [
        ["rider_name", form.name.trim(), rider.name],
        ["phone_number", form.phone, rider.phone],
        ["date_of_birth", form.dob, rider.dob ?? ""],
        ["gender", form.gender, rider.gender ?? ""],
        ["aadhaar_number", form.numbers.aadhaar, ""],
        ["license_number", form.numbers.license.trim(), rider.licenseNumber ?? ""],
        ["Bike_RC_number", form.numbers.rc.trim(), rider.rcNumber ?? ""],
        ["pan_number", form.numbers.pan.trim().toUpperCase(), rider.panNumber ?? ""],
        ["police_clearance_number", form.numbers.police.trim(), rider.policeClearanceNumber ?? ""],
      ];
      for (const [key, value, initial] of fields) if (value !== initial) changes.append(key, value);
      if (photo) changes.append("rider_profile_img", photo);
      const fileKeys: Record<DocKey, string> = { aadhaar: "aadhaar_img", license: "license_img", rc: "bike_rc_img", pan: "pan_img", police: "police_clearance_doc" };
      for (const key of Object.keys(fileKeys) as DocKey[]) {
        const file = files[key];
        if (file) changes.append(fileKeys[key], file);
      }
      if (!Array.from(changes.keys()).length) return onCancelEdit();
      setEditingBusy(true);
      try {
        const failure = await onEdit(rider, changes);
        if (failure) return setSaveError(failure);
        toast.success("Rider updated.");
        onCancelEdit();
      } finally {
        setEditingBusy(false);
      }
      return;
    }
    const failure = await onAdd(payload());
    if (failure) return setSaveError(failure);
    toast.success("Rider added.");
    setForm(empty);
    setPhoto(undefined);
    setFiles({});
    setDocErrors({});
    setSubmitted(false);
  }
  const err = (key: string) => {
    const values: Record<string, string> = {
      name: form.name,
      phone: form.phone,
      aadhaarNumber: form.numbers.aadhaar,
      licenseNumber: form.numbers.license,
      rcNumber: form.numbers.rc,
      panNumber: form.numbers.pan,
      policeNumber: form.numbers.police,
    };
    return submitted || values[key]?.trim() ? problems[key] : undefined;
  };
  return (
    <Box
      component="form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      sx={{ ...cardSx, overflow: "hidden", minWidth: 0 }}
    >
      <Box sx={cardHeaderSx}>
        <Typography className="title">{rider ? "Edit rider" : "Add rider"}</Typography>
        <Typography className="subtitle">
          {rider ? `Editing ${rider.name}` : "Passengers see the photo and name at handover"}
        </Typography>
      </Box>
      <Box sx={{ p: 3, display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0, 1fr)" }}>
        {saveError && <ToastAlert severity="error">{saveError}</ToastAlert>}
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <ButtonBase
            component="label"
            aria-label={photo || rider?.photoUrl ? "Change photo" : "Upload photo"}
            sx={{
              width: 80,
              height: 80,
              flexShrink: 0,
              borderRadius: "50%",
              border: "1.5px dashed",
              borderColor: tokens.color.dashed,
              color: tokens.color.textMuted,
              overflow: "hidden",
              bgcolor: tokens.color.sunken,
              backgroundImage: preview || rider?.photoUrl ? `url("${preview ?? rider?.photoUrl}")` : undefined,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }}
          >
            {!preview && !rider?.photoUrl && <CameraAltOutlined />}
            <input
              hidden
              type="file"
              accept=".jpg,.jpeg,.png,image/jpeg,image/png"
              onChange={(e) => {
                choosePhoto(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </ButtonBase>
          <Box>
            <Typography sx={{ fontWeight: 600, fontSize: 14 }}>
              Profile photo
            </Typography>
            <Typography sx={{ fontSize: 13, color: tokens.color.textMuted }}>
              Clear face photo · take or upload
            </Typography>
            {photoError && <FormHelperText error>{photoError}</FormHelperText>}
          </Box>
        </Box>
        <FormField label="Full name" htmlFor="rider-name">
          <CommonTextField
            id="rider-name"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Full name"
            error={!!err("name")}
            helperText={err("name")}
            slotProps={{ htmlInput: { maxLength: 150 } }}
          />
        </FormField>
        <FormField label="Mobile number" htmlFor="rider-phone">
          <CommonTextField
            id="rider-phone"
            type="tel"
            value={form.phone}
            onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))}
            placeholder="10-digit mobile"
            error={!!err("phone")}
            slotProps={{
              htmlInput: { maxLength: 10, inputMode: "numeric" },
              input: { startAdornment: prefixAdornment(COUNTRY_CODE) },
            }}
          />
          <FormHelperText sx={{ mx: 0 }} error={!!err("phone")}>
            {err("phone") ?? "We send an OTP to this number to verify the rider."}
          </FormHelperText>
        </FormField>
        <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)" }}>
          <FormField label="Date of birth" htmlFor="rider-dob">
            <CommonTextField id="rider-dob" type="date" value={form.dob} onChange={(e) => set("dob", e.target.value)} slotProps={{ htmlInput: { max: new Date().toISOString().slice(0, 10) } }} />
          </FormField>
          <FormField label="Gender" htmlFor="rider-gender">
            <CommonSelect id="rider-gender" value={form.gender} options={GENDERS} onChange={(e) => set("gender", e.target.value)} />
          </FormField>
        </Box>
        <Box>
          <Typography sx={{ fontWeight: 700, fontSize: 14 }}>Documents</Typography>
          <Typography sx={{ fontSize: 12, color: tokens.color.textMuted }}>
            JPG, PNG or PDF · up to 5 MB each
          </Typography>
        </Box>
        {DOCS.map((d) => (
          <Box key={d.key} sx={{ display: "grid", gap: 1, gridTemplateColumns: "minmax(0, 1fr)" }}>
            <DocRow
              title={d.title}
              hint={d.hint}
              uploaded={!!rider?.documents.some((doc) => doc.title === d.title && doc.url)}
              file={files[d.key]}
              error={docErrors[d.key]}
              onPick={(f) => chooseDoc(d.key, f)}
              onClear={() =>
                setFiles((f) => {
                  const rest = { ...f };
                  delete rest[d.key];
                  return rest;
                })
              }
            />
            {d.key === "aadhaar" && rider?.aadhaarNumber && !changingAadhaar ? (
              <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                <CommonTextField
                  size="small"
                  value={rider.aadhaarNumber}
                  slotProps={{ htmlInput: { "aria-label": "Aadhaar number", readOnly: true } }}
                />
                <CommonButton variant="outlined" size="small" onClick={() => setChangingAadhaar(true)}>Change</CommonButton>
              </Box>
            ) : <CommonTextField
              size="small"
              value={form.numbers[d.key]}
              onChange={(e) =>
                setNumber(
                  d.key,
                  d.key === "aadhaar"
                    ? e.target.value.replace(/\D/g, "").slice(0, 12)
                    : e.target.value,
                )
              }
              placeholder={rider && d.key === "aadhaar" ? "Enter a new 12-digit Aadhaar number" : d.numberPlaceholder}
              error={!!err(d.key + "Number")}
              helperText={err(d.key + "Number")}
              slotProps={{
                htmlInput: { "aria-label": d.numberLabel, maxLength: d.key === "rc" ? 10 : 30 },
              }}
            />}
            {d.key === "aadhaar" && rider?.aadhaarNumber && changingAadhaar && (
              <CommonButton size="small" onClick={() => { setNumber("aadhaar", ""); setChangingAadhaar(false); }}>Keep current Aadhaar number</CommonButton>
            )}
          </Box>
        ))}
      </Box>
      <Box sx={{ px: 3, pb: 3, display: "grid", gap: 1, justifyItems: "center" }}>
        <CommonButton
          type="submit"
          variant="contained"
          fullWidth
          disabled={!ready || saving || editingBusy}
        >
          {editingBusy ? "Saving…" : saving ? "Adding…" : rider ? "Edit rider" : "Add rider"}
        </CommonButton>
        {rider && <CommonButton variant="outlined" fullWidth disabled={editingBusy} onClick={onCancelEdit}>Cancel edit</CommonButton>}
        {!ready && !rider && (
          <Typography sx={{ fontSize: 13, color: tokens.color.textMuted }}>
            Add mobile number and all documents to continue
          </Typography>
        )}
      </Box>
    </Box>
  );
}

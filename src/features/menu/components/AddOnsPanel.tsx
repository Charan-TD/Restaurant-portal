import { useEffect, useMemo, useState } from "react";
import {
  Box,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  MenuItem,
  Menu,
  Typography,
} from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import MoreVert from "@mui/icons-material/MoreVert";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import { tokens } from "@/core/theme/tokens";
import ExtensionOutlined from "@mui/icons-material/ExtensionOutlined";
import AddPhotoAlternateOutlined from "@mui/icons-material/AddPhotoAlternateOutlined";
import { CommonButton } from "@/shared/components/actions/CommonButton";
import { CommonTextField } from "@/shared/components/form/CommonTextField";
import { formatRupees } from "@/shared/utils/format";
import type { CategoryOption } from "../services/menuItemApi";
import {
  ADDON_IMAGE_MAX_BYTES,
  ADDON_IMAGE_TYPES,
  type AddOnForm,
  type RestaurantAddOn,
} from "../services/addOnApi";
import { MenuItemThumb } from "./MenuItemThumb";


interface Props {
  addOns: RestaurantAddOn[];
  categories: CategoryOption[];
  saving: boolean;
  /** `previous` null creates one. Resolves true when saved. */
  onSave: (
    previous: RestaurantAddOn | null,
    form: AddOnForm,
  ) => Promise<boolean>;
  onDelete: (addOn: RestaurantAddOn) => Promise<boolean>;
}

/** Dialog state: a new add-on, or the one being edited. */
type Editing = { addOn: RestaurantAddOn | null } | null;

function AddOnDialog({
  addOn,
  categories,
  saving,
  onClose,
  onSave,
}: {
  addOn: RestaurantAddOn | null;
  categories: CategoryOption[];
  saving: boolean;
  onClose: () => void;
  onSave: (form: AddOnForm) => void;
}) {
  const [name, setName] = useState(addOn?.name ?? ""),
    [categoryId, setCategoryId] = useState(addOn?.categoryId ?? ""),
    [price, setPrice] = useState(addOn ? String(addOn.price) : ""),
    [image, setImage] = useState<File | null>(null),
    [imageError, setImageError] = useState(""),
    // The picked file, else the saved picture.
    preview = useMemo(
      () => (image ? URL.createObjectURL(image) : (addOn?.imageUrl ?? "")),
      [image, addOn],
    ),
    amount = Number(price),
    priceOk = price.trim() !== "" && Number.isInteger(amount) && amount >= 0,
    nameOk = name.trim().length > 0 && name.trim().length <= 100;
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(preview);
    },
    [image, preview],
  );
  const pick = (file: File | undefined) => {
    if (!file) return;
    if (!ADDON_IMAGE_TYPES.includes(file.type))
      return setImageError("Choose a JPG, PNG or WEBP picture.");
    if (file.size > ADDON_IMAGE_MAX_BYTES)
      return setImageError("The picture must be smaller than 2 MB.");
    setImageError("");
    setImage(file);
  };
  return (
    <Dialog open onClose={saving ? undefined : onClose} fullWidth maxWidth="xs">
      <DialogTitle>{addOn ? "Edit add-on" : "Add an add-on"}</DialogTitle>
      <DialogContent sx={{ display: "grid", gap: 2, pt: "8px !important" }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
          <Box
            role="img"
            aria-label="Add-on picture"
            sx={{
              width: 72,
              height: 72,
              flexShrink: 0,
              borderRadius: "12px",
              display: "grid",
              placeItems: "center",
              color: "text.secondary",
              bgcolor: "#f3f4f2",
              backgroundSize: "cover",
              backgroundPosition: "center",
              ...(preview && { backgroundImage: `url("${preview}")` }),
            }}
          >
            {!preview && <AddPhotoAlternateOutlined />}
          </Box>
          <Box>
            <CommonButton component="label" variant="outlined" size="small">
              {preview ? "Change picture" : "Add picture"}
              <input
                hidden
                type="file"
                aria-label="Add-on picture"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  pick(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </CommonButton>
            <Typography
              variant="caption"
              color={imageError ? "error" : "text.secondary"}
              sx={{ display: "block", mt: 0.5 }}
            >
              {imageError || "Optional. JPG, PNG or WEBP, up to 2 MB."}
            </Typography>
          </Box>
        </Box>
        <CommonTextField
          label="Add-on name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <CommonTextField
          select
          label="Category"
          value={categoryId}
          onChange={(e) => setCategoryId(e.target.value)}
          helperText="The food category this add-on goes with."
        >
          {categories.map((c) => (
            <MenuItem key={c.id} value={c.id}>
              {c.name}
            </MenuItem>
          ))}
        </CommonTextField>
        <CommonTextField
          label="Price (₹)"
          type="number"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          error={price !== "" && !priceOk}
          placeholder="e.g. 30"
          helperText={
            price === "" || priceOk
              ? "Use 0 for a free add-on."
              : "Enter a whole number, 0 or more."
          }
        />
      </DialogContent>
      <DialogActions>
        <CommonButton onClick={onClose} disabled={saving}>
          Cancel
        </CommonButton>
        <CommonButton
          variant="contained"
          disabled={!nameOk || !priceOk || !categoryId || saving}
          onClick={() =>
            onSave({ name: name.trim(), categoryId, price: amount, image })
          }
        >
          {saving ? "Saving…" : "Save"}
        </CommonButton>
      </DialogActions>
    </Dialog>
  );
}

/** The restaurant's add-ons, one row each, like the live orders list. */
export function AddOnsPanel({
  addOns,
  categories,
  saving,
  onSave,
  onDelete,
}: Props) {
  const [editing, setEditing] = useState<Editing>(null),
    [deleting, setDeleting] = useState<RestaurantAddOn | null>(null),
    [search, setSearch] = useState(""),
    [actions, setActions] = useState<{ anchor: HTMLElement; addOn: RestaurantAddOn } | null>(null);
  const visible = addOns.filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()));
  const groups = Array.from(new Set(visible.map((item) => categories.find((c) => c.id === item.categoryId)?.name || "Other"))).sort();
  return (
    <>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, mb: 2.5 }}>
        <CommonTextField placeholder="Search add-ons" value={search} onChange={(e) => setSearch(e.target.value)} inputPrefix={<SearchOutlined fontSize="small" />} slotProps={{ htmlInput: { "aria-label": "Search add-ons" } }} sx={{ flex: "1 1 200px", maxWidth: 300, minWidth: 160, "& .MuiOutlinedInput-root": { minHeight: 44 } }} />
        <Box sx={{ flex: 1 }} />
        <CommonButton
          variant="contained"
          startIcon={<AddOutlined />}
          sx={{ minHeight: 44, whiteSpace: "nowrap" }}
          onClick={() => setEditing({ addOn: null })}
        >
          Add add-on
        </CommonButton>
      </Box>
      {addOns.length === 0 ? (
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
          <ExtensionOutlined color="disabled" sx={{ fontSize: 48 }} />
          <Typography variant="h6">No add-ons yet</Typography>
          <Typography color="text.secondary" sx={{ maxWidth: 420 }}>
            Add-ons are extras customers can add to a dish, like extra raita or
            a cold drink.
          </Typography>
        </Box>
      ) : (
        <Box sx={{ p: { xs: 2, md: 3 }, bgcolor: tokens.color.card, border: `1px solid ${tokens.color.border}`, borderRadius: "16px", boxShadow: tokens.shadow.card }}>
          <Box sx={{ display: "flex", alignItems: "baseline", gap: 2, mb: 2.5 }}><Typography sx={{ fontSize: 20, fontWeight: 700 }}>Add-ons</Typography><Typography color="text.secondary" sx={{ fontSize: 14 }}>{visible.length} {visible.length === 1 ? "add-on" : "add-ons"}</Typography></Box>
          {visible.length === 0 ? <Typography color="text.secondary">No add-ons match your search.</Typography> : <Box sx={{ border: `1px solid ${tokens.color.border}`, borderRadius: "12px", overflow: "hidden" }}>
            {groups.map((group) => { const rows = visible.filter((item) => (categories.find((c) => c.id === item.categoryId)?.name || "Other") === group); return <Box key={group}>
              <Box sx={{ px: 2, py: 1, bgcolor: tokens.color.muted, display: "flex", gap: 1.5, alignItems: "baseline" }}><Typography sx={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase" }}>{group}</Typography><Typography sx={{ fontSize: 12, color: tokens.color.textMuted }}>{rows.length} {rows.length === 1 ? "add-on" : "add-ons"}</Typography></Box>
              {rows.map((addOn) => <Box key={addOn.id} sx={{ display: "flex", alignItems: "center", gap: 1.5, px: 2, py: 1.5, borderTop: `1px solid ${tokens.color.borderSubtle}` }}>
                <MenuItemThumb images={addOn.imageUrl ? [addOn.imageUrl] : []} name={addOn.name} size={48} />
                <Box sx={{ flex: 1, minWidth: 0 }}><Typography noWrap sx={{ fontWeight: 600, fontSize: 15 }}>{addOn.name}</Typography><Typography sx={{ fontSize: 13, fontWeight: 700 }}>{addOn.price ? formatRupees(addOn.price) : "Free"}</Typography></Box>
                <IconButton aria-label={`More actions for ${addOn.name}`} aria-haspopup="menu" onClick={(event) => setActions({ anchor: event.currentTarget, addOn })}><MoreVert /></IconButton>
              </Box>)}
            </Box>})}
          </Box>}
          <Menu anchorEl={actions?.anchor} open={!!actions} onClose={() => setActions(null)}>
            <MenuItem onClick={() => { if (actions) setEditing({ addOn: actions.addOn }); setActions(null); }}>Edit add-on</MenuItem>
            <MenuItem disabled={saving} sx={{ color: tokens.color.error }} onClick={() => { if (actions) setDeleting(actions.addOn); setActions(null); }}>Delete add-on</MenuItem>
          </Menu>
        </Box>
      )}
      {editing && (
        <AddOnDialog
          addOn={editing.addOn}
          categories={categories}
          saving={saving}
          onClose={() => setEditing(null)}
          onSave={(form) =>
            void onSave(editing.addOn, form).then(
              (ok) => ok && setEditing(null),
            )
          }
        />
      )}
      <Dialog
        open={!!deleting}
        onClose={saving ? undefined : () => setDeleting(null)}
      >
        <DialogTitle>Delete {deleting?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Customers will no longer be offered this add-on.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <CommonButton onClick={() => setDeleting(null)} disabled={saving}>
            Cancel
          </CommonButton>
          <CommonButton
            color="error"
            variant="contained"
            disabled={saving}
            onClick={() =>
              deleting &&
              void onDelete(deleting).then((ok) => ok && setDeleting(null))
            }
          >
            {saving ? "Deleting…" : "Delete"}
          </CommonButton>
        </DialogActions>
      </Dialog>
    </>
  );
}


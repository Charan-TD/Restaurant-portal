"use client";
import { LoadingPlaceholder } from "@/shared/components/LoadingPlaceholder";
import { useId, useRef, useState } from "react";
import {
  Box,
  ButtonBase,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Menu,
  MenuItem,
  Popover,
  InputAdornment,
  Radio,
  RadioGroup,
  Switch,
  Typography,
} from "@mui/material";
import CalendarMonthOutlined from "@mui/icons-material/CalendarMonthOutlined";
import LocalOfferOutlined from "@mui/icons-material/LocalOfferOutlined";
import MoreVert from "@mui/icons-material/MoreVert";
import NewReleases from "@mui/icons-material/NewReleases";
import PercentOutlined from "@mui/icons-material/PercentOutlined";
import ScheduleOutlined from "@mui/icons-material/ScheduleOutlined";
import { TimeField } from "@/shared/components/form/TimeField";
import { DEMO_MODE } from "@/core/constants/config";
import { ToastAlert, useToast } from "@/core/providers/ToastProvider";
import { cardHeaderSx, cardSx, tokens } from "@/core/theme/tokens";
import { errorMessage } from "@/shared/utils/errors";
import { formatRupees } from "@/shared/utils/format";
import { CommonButton } from "@/shared/components/actions/CommonButton";
import { CommonSelect } from "@/shared/components/form/CommonSelect";
import { CommonTextField } from "@/shared/components/form/CommonTextField";
import { FormField } from "@/shared/components/form/FormField";
import { ScreenSurface } from "@/shared/components/layout/ScreenSurface";
import { StatTile } from "@/shared/components/layout/StatTile";
import { CountTabs } from "@/shared/components/navigation/CountTabs";
import {
  CUSTOMER_TYPES,
  OFFER_TYPES,
  emptyOfferForm,
  offerDetail,
  offerHeadline,
  offerProblem,
  valueLabel,
  valuePrefix,
  type Offer,
  type OfferForm,
  type OfferStatus,
} from "../models/offer";
import {
  useCreateOfferMutation,
  useDeleteOfferMutation,
  useGetOfferMetricsQuery,
  useGetOffersQuery,
  useSetOfferActiveMutation,
  useUpdateOfferMutation,
} from "../services/offerApi";

const TABS: { id: OfferStatus; label: string }[] = [
  { id: "live", label: "Live" },
  { id: "paused", label: "Paused" },
  { id: "scheduled", label: "Scheduled" },
  { id: "ended", label: "Ended" },
];

const day = (iso: string, year = false) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(year && { year: "numeric" }),
  });

function timeText(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  if (!value) return "Select time";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

const rangeSx = {
  display: "flex",
  alignItems: "center",
  gap: 0.75,
  minHeight: 44,
  px: 1.5,
  borderRadius: tokens.radius.input,
  border: `1px solid ${tokens.color.borderInput}`,
  bgcolor: tokens.color.card,
  "&:focus-within": { borderColor: tokens.color.borderStrong },
} as const;

function RangeField({
  type,
  from,
  to,
  onFrom,
  onTo,
}: {
  type: "date" | "time";
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const startDate = useRef<HTMLInputElement>(null);
  const endDate = useRef<HTMLInputElement>(null);
  const pickerId = useId();
  if (type === "time")
    return (
      <>
        <ButtonBase
          aria-label={`Daily time slot, ${timeText(from)} to ${timeText(to)}`}
          aria-haspopup="dialog"
          aria-expanded={!!anchor}
          aria-controls={anchor ? pickerId : undefined}
          onClick={(e) => setAnchor(e.currentTarget)}
          sx={{ ...rangeSx, width: "100%", justifyContent: "space-between", fontSize: 14 }}
        >
          {timeText(from)} – {timeText(to)}
          <ScheduleOutlined sx={{ fontSize: 17, color: tokens.color.textMuted }} />
        </ButtonBase>
        <Popover
          open={!!anchor}
          anchorEl={anchor}
          onClose={() => setAnchor(null)}
          anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
          slotProps={{ paper: { id: pickerId, role: "dialog", "aria-label": "Daily time slot", sx: { p: 2, mt: 0.5 } } }}
        >
          <Box sx={{ display: "flex", gap: 1 }}>
            <TimeField compact label="Time slot from" value={from} onChange={onFrom} />
            <TimeField compact label="Time slot to" value={to} onChange={onTo} />
          </Box>
          <CommonButton variant="text" onClick={() => setAnchor(null)} sx={{ mt: 1 }}>
            Done
          </CommonButton>
        </Popover>
      </>
    );
  return (
    <Box
      sx={{
        ...rangeSx,
        "& input": {
          border: 0,
          outline: 0,
          background: "transparent",
          font: "inherit",
          fontSize: 13,
          color: tokens.color.text,
          minWidth: 0,
          flex: 1,
        },
        "& input::-webkit-calendar-picker-indicator": { display: "none" },
      }}
    >
      <input ref={startDate} type="date" value={from} aria-label="Validity from" onChange={(e) => onFrom(e.target.value)} />
      <Box component="span" aria-hidden sx={{ color: tokens.color.textSubtle }}>–</Box>
      <input ref={endDate} type="date" value={to} min={from || undefined} aria-label="Validity to" onChange={(e) => onTo(e.target.value)} />
      <IconButton
        size="small"
        aria-label={from && !to ? "Choose end date" : "Choose start date"}
        onClick={() => {
          const input = (from && !to ? endDate : startDate).current;
          input?.focus();
          input?.showPicker?.();
        }}
        sx={{ p: 0.25 }}
      >
        <CalendarMonthOutlined sx={{ fontSize: 17 }} />
      </IconButton>
    </Box>
  );
}

function DiscountBadge({ size }: { size: number }) {
  return (
    <Box aria-hidden sx={{ display: "inline-grid", placeItems: "center", flexShrink: 0, width: size, height: size, "& > *": { gridArea: "1 / 1" } }}>
      <NewReleases sx={{ fontSize: size, color: tokens.color.success }} />
      <PercentOutlined sx={{ fontSize: size * 0.5, color: "#fff", bgcolor: tokens.color.success }} />
    </Box>
  );
}

const small = {
  height: 32,
  px: 1.5,
  fontSize: 12,
  fontWeight: 600,
  borderRadius: "8px",
  border: `1px solid ${tokens.color.borderInput}`,
} as const;

/** One offer in the list, with what can be done to it. */
function OfferCard({
  offer,
  selected,
  busy,
  onSelect,
  onEdit,
  onToggle,
  onDelete,
}: {
  offer: Offer;
  selected: boolean;
  busy: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const { form } = offer;
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const { currentData: metrics } = useGetOfferMetricsQuery(offer.id, { skip: DEMO_MODE || !offer.id });
  const title = offerHeadline(form) || "Offer";
  const validity = form.endDate
    ? `${form.startDate ? `${day(form.startDate, form.startDate.slice(0, 4) !== form.endDate.slice(0, 4))} – ` : ""}${day(form.endDate, true)}`
    : "No end date";
  return (
    <Box
      component="article"
      sx={{
        ...cardSx,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        borderColor: selected ? tokens.color.primarySubtleBorder : undefined,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "flex-start", flex: 1, gap: 1.25, p: 1.75 }}>
        <DiscountBadge size={42} />
        <ButtonBase
          onClick={onSelect}
          aria-pressed={selected}
          sx={{ display: "block", textAlign: "left", flex: 1, minWidth: 0, borderRadius: 1, overflowWrap: "anywhere", "&.Mui-focusVisible": { outline: "2px solid", outlineColor: tokens.color.primary } }}
        >
          <Typography sx={{ fontSize: 17, lineHeight: 1.25, fontWeight: 700 }}>{title}</Typography>
          <Typography sx={{ mt: 0.25, fontSize: 12, color: tokens.color.textMuted }}>{offerDetail(form)}</Typography>
          {metrics && (
            <Typography sx={{ mt: 0.75, fontSize: 12 }}>
              <strong>{metrics.orders.toLocaleString("en-IN")} orders</strong> · {formatRupees(metrics.discount)} off this week
            </Typography>
          )}
          <Typography sx={{ mt: 0.25, fontSize: 11, color: tokens.color.textMuted }}>{validity}</Typography>
        </ButtonBase>
        <Box sx={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
          {offer.status !== "ended" && (
            <Switch
              size="small"
              checked={offer.active}
              disabled={busy}
              onChange={onToggle}
              slotProps={{ input: { "aria-label": `${offer.active ? "Pause" : "Resume"} ${title}` } }}
              sx={{
                width: 40,
                height: 24,
                p: 0,
                "& .MuiSwitch-switchBase": { p: "3px", color: "#fff" },
                "& .MuiSwitch-thumb": { width: 18, height: 18, boxShadow: "none" },
                "& .MuiSwitch-track": { borderRadius: "12px", bgcolor: tokens.color.dashed, opacity: 1 },
                "& .MuiSwitch-switchBase.Mui-checked": { transform: "translateX(16px)", color: "#fff" },
                "& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track": { bgcolor: tokens.color.success, opacity: 1 },
                "& .MuiSwitch-switchBase.Mui-disabled + .MuiSwitch-track": { opacity: 0.5 },
              }}
            />
          )}
          <IconButton
            size="small"
            disabled={busy}
            aria-label={`Actions for ${title}`}
            aria-haspopup="menu"
            aria-expanded={!!menu}
            aria-controls={menu ? menuId : undefined}
            onClick={(e) => setMenu(e.currentTarget)}
          >
            <MoreVert sx={{ fontSize: 18 }} />
          </IconButton>
          <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)} slotProps={{ list: { id: menuId } }}>
            <MenuItem onClick={() => { setMenu(null); onEdit(); }}>Edit</MenuItem>
            {offer.status !== "ended" && (
              <MenuItem
                disabled={busy}
                onClick={() => {
                  setMenu(null);
                  onToggle();
                }}
              >
                {offer.active ? "Pause" : "Resume"}
              </MenuItem>
            )}
            <MenuItem sx={{ color: tokens.color.error }} onClick={() => { setMenu(null); onDelete(); }}>Delete</MenuItem>
          </Menu>
        </Box>
      </Box>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 42, gap: 1, px: 1.75, py: 0.75, bgcolor: tokens.color.muted }}>
        {offer.code && (
          <Typography component="span" sx={{ px: 1, py: 0.25, border: `1px dashed ${tokens.color.borderInput}`, borderRadius: "6px", fontSize: 12, fontWeight: 600 }}>
            {offer.code}
          </Typography>
        )}
        <Typography sx={{ ml: "auto", fontSize: 12, color: tokens.color.textMuted }}>
          {form.customer === "First-time customer" ? "First-time customers" : "All passengers"}
        </Typography>
      </Box>
    </Box>
  );
}

/**
 * Offers, from GET /restaurant/offers: status tabs with their counts, the
 * offers of the chosen tab, how the selected one did in the last seven days,
 * and a form to create an offer or change one.
 */
export function OffersView() {
  const toast = useToast(),
    [tab, setTab] = useState<OfferStatus>("live"),
    [page, setPage] = useState(1),
    [form, setForm] = useState<OfferForm>(emptyOfferForm),
    [editing, setEditing] = useState<string | null>(null),
    [picked, setPicked] = useState<string | null>(null),
    [deleteTarget, setDeleteTarget] = useState<Offer | null>(null),
    [problem, setProblem] = useState(""),
    formHeading = useRef<HTMLElement>(null),
    { data, isFetching, error } = useGetOffersQuery({ status: tab, page }, { skip: DEMO_MODE }),
    rows = data?.rows ?? [],
    selected = rows.find((o) => o.id === picked) ?? rows[0],
    { currentData: metrics } = useGetOfferMetricsQuery(selected?.id ?? "", { skip: DEMO_MODE || !selected }),
    [create, { isLoading: creating }] = useCreateOfferMutation(),
    [update, { isLoading: updating }] = useUpdateOfferMutation(),
    [setActive, { isLoading: toggling }] = useSetOfferActiveMutation(),
    [remove, { isLoading: removing }] = useDeleteOfferMutation(),
    saving = creating || updating,
    busy = toggling || removing,
    set = <K extends keyof OfferForm>(key: K, value: OfferForm[K]) =>
      setForm((f) => ({ ...f, [key]: value })),
    headline = offerHeadline(form),
    prefix = valuePrefix(form.type),
    numeric = form.type !== "Free item",
    unit = (text?: string) =>
      text
        ? {
            startAdornment: <InputAdornment position="start">{text}</InputAdornment>,
          }
        : undefined;
  const reset = () => {
    setForm(emptyOfferForm());
    setEditing(null);
    setProblem("");
  };
  async function save() {
    const wrong = offerProblem(form);
    if (wrong) return setProblem(wrong);
    setProblem("");
    try {
      if (editing) await update({ id: editing, form }).unwrap();
      else await create(form).unwrap();
      toast.success(editing ? "Offer updated." : "Offer saved.");
      reset();
    } catch (e) {
      setProblem(errorMessage(e));
    }
  }
  async function act(run: () => Promise<unknown>, done: string) {
    try {
      await run();
      toast.success(done);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }
  if (isFetching && !data) return <LoadingPlaceholder label="Loading offers" />;
  return (
    <Box
      sx={{
        "& > .MuiBox-root": { bgcolor: "#f2f3f5" },
        "& .MuiTabs-root, & .MuiTab-root": { minHeight: 46 },
        "& .MuiTab-root": { mr: { xs: 1.5, sm: 3 }, fontSize: { xs: 13, sm: 14 } },
      }}
    >
      <ScreenSurface>
        <CountTabs
          label="Offers by status"
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPage(1);
            setPicked(null);
          }}
          tabs={TABS.map((t) => ({ ...t, count: data?.counts[t.id] ?? 0 }))}
          trailing="Passengers see live offers on your menu and at checkout"
        />
        <Box
          sx={{
            display: "grid",
            gap: 2.5,
            alignItems: "start",
            gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(300px, 27%)" },
          }}
        >
          <Box sx={{ display: "grid", minWidth: 0, gap: 2, containerType: "inline-size" }}>
            {DEMO_MODE && <ToastAlert severity="info">Offers are not available in demo mode.</ToastAlert>}
            {error && <ToastAlert severity="error">{errorMessage(error)}</ToastAlert>}
            <Box
              sx={{
                display: "grid",
                gap: 1.5,
                gridTemplateColumns: "minmax(0, 1fr)",
                "@container (min-width: 480px)": { gridTemplateColumns: "repeat(3, minmax(0, 1fr))" },
                "& > div": { px: 2, py: 1.5 },
                "& > div > :nth-of-type(2)": { mt: 0, fontSize: 22, lineHeight: "28px" },
                "& > div > :last-child": { fontSize: 11 },
              }}
            >
              <StatTile
                label="Orders with offers"
                value={metrics ? metrics.orders.toLocaleString("en-IN") : "—"}
                note={selected ? "Selected offer · last 7 days" : "Last 7 days"}
              />
              <StatTile
                label="Discount you gave"
                value={metrics ? formatRupees(metrics.discount) : "—"}
                note="Comes out of your payout"
              />
              <StatTile
                label="Sales from offers"
                value={metrics ? formatRupees(metrics.sales) : "—"}
                note="Order value of those orders"
              />
            </Box>
            {rows.length === 0 ? (
              <Box
                sx={{
                  ...cardSx,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 1,
                  py: 8,
                  textAlign: "center",
                }}
              >
                <LocalOfferOutlined sx={{ fontSize: 44, color: tokens.color.dashed }} />
                <Typography sx={{ fontSize: 18, fontWeight: 700 }}>
                  {isFetching ? "Loading offers…" : `No ${TABS.find((t) => t.id === tab)?.label.toLowerCase()} offers`}
                </Typography>
                <Typography sx={{ maxWidth: 380, fontSize: 15, color: tokens.color.textMuted }}>
                  Offers you create will be listed here.
                </Typography>
              </Box>
            ) : (
              <Box
                sx={{
                  display: "grid",
                  gap: 1.5,
                  gridTemplateColumns: "minmax(0, 1fr)",
                  "@container (min-width: 600px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
                }}
              >
                {rows.map((o) => (
                  <OfferCard
                    key={o.id}
                    offer={o}
                    selected={o.id === selected?.id}
                    busy={busy}
                    onSelect={() => setPicked(o.id)}
                    onEdit={() => {
                      setForm(o.form);
                      setEditing(o.id);
                      setProblem("");
                      formHeading.current?.scrollIntoView({ block: "nearest" });
                    }}
                    onToggle={() =>
                      void act(
                        () => setActive({ id: o.id, active: !o.active }).unwrap(),
                        o.active ? "Offer paused." : "Offer is on again.",
                      )
                    }
                    onDelete={() => {
                      setDeleteTarget(o);
                    }}
                  />
                ))}
              </Box>
            )}
            {data && data.pages > 1 && (
              <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 2 }}>
                <ButtonBase disabled={page <= 1} onClick={() => setPage((p) => p - 1)} sx={{ ...small, "&.Mui-disabled": { opacity: 0.4 } }}>
                  Previous
                </ButtonBase>
                <Typography sx={{ fontSize: 12, color: tokens.color.textMuted }}>
                  Page {data.page} of {data.pages}
                </Typography>
                <ButtonBase disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)} sx={{ ...small, "&.Mui-disabled": { opacity: 0.4 } }}>
                  Next
                </ButtonBase>
              </Box>
            )}
          </Box>
          <Box
            component="form"
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void save();
            }}
            sx={{
              ...cardSx,
              overflow: "hidden",
              "& .MuiOutlinedInput-root": {
                minHeight: 44,
                fontSize: 14,
                "& fieldset": { borderWidth: 1 },
              },
              "& .MuiOutlinedInput-input": { py: 1.25 },
              "& .MuiFormHelperText-root": { mx: 0, fontSize: 11 },
              "& .MuiFormControlLabel-label": { fontSize: 14 },
              "& .MuiRadio-root": { py: 0.75 },
              "& .MuiRadio-root svg": { fontSize: 20 },
            }}
          >
            <Box
            sx={{
              ...cardHeaderSx,
              px: 2,
              py: 1.75,
              "& .title": { ...cardHeaderSx["& .title"], fontSize: 17 },
              "& .subtitle": { ...cardHeaderSx["& .subtitle"], fontSize: 12 },
            }}
          >
              <Typography ref={formHeading} className="title">{editing ? "Edit offer" : "Create offer"}</Typography>
              <Typography className="subtitle">You fund the discount from your payout</Typography>
            </Box>
            <Box sx={{ p: 2, display: "grid", gap: 1.75 }}>
              <FormField label="Type of discount" htmlFor="offer-type">
                <CommonSelect
                  id="offer-type"
                  value={form.type}
                  options={OFFER_TYPES}
                  onChange={(e) => {
                    set("type", e.target.value as OfferForm["type"]);
                    set("value", "");
                  }}
                  helperText="% off, flat ₹ off or a free item"
                />
              </FormField>
              <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: "1fr 1fr" }}>
                <FormField label={valueLabel(form.type)} htmlFor="offer-value">
                  <CommonTextField
                    id="offer-value"
                    value={form.value}
                    onChange={(e) =>
                      set("value", numeric ? e.target.value.replace(/\D/g, "") : e.target.value)
                    }
                    slotProps={{
                      htmlInput: {
                        inputMode: numeric ? "numeric" : "text",
                        maxLength: numeric ? 5 : 150,
                      },
                      input: unit(prefix),
                    }}
                  />
                </FormField>
                <FormField label="Min order value" htmlFor="offer-min">
                  <CommonTextField
                    id="offer-min"
                    value={form.minOrder}
                    onChange={(e) => set("minOrder", e.target.value.replace(/\D/g, ""))}
                    slotProps={{
                      htmlInput: { inputMode: "numeric", maxLength: 6 },
                      input: unit("₹"),
                    }}
                  />
                </FormField>
              </Box>
              <FormField label="Validity period">
                <RangeField
                  type="date"
                  from={form.startDate}
                  to={form.endDate}
                  onFrom={(v) => set("startDate", v)}
                  onTo={(v) => set("endDate", v)}
                />
              </FormField>
              <FormField label="Daily time slot">
                <RangeField
                  type="time"
                  from={form.startTime}
                  to={form.endTime}
                  onFrom={(v) => set("startTime", v)}
                  onTo={(v) => set("endTime", v)}
                />
                <Typography sx={{ mt: 0.75, fontSize: 12, color: tokens.color.textSubtle }}>
                  Offer shows only in this window each day
                </Typography>
              </FormField>
              <Box>
                <Typography sx={{ fontWeight: 600, fontSize: 14 }}>Type of customer</Typography>
                <RadioGroup
                  value={form.customer}
                  onChange={(e) => set("customer", e.target.value as OfferForm["customer"])}
                >
                  {CUSTOMER_TYPES.map((c) => (
                    <FormControlLabel
                      key={c}
                      value={c}
                      control={
                        <Radio
                          sx={{
                            color: tokens.color.borderInput,
                            "&.Mui-checked": { color: tokens.color.primary },
                          }}
                        />
                      }
                      label={c}
                    />
                  ))}
                </RadioGroup>
              </Box>
              <Box sx={{ p: 1.5, borderRadius: "12px", bgcolor: tokens.color.muted }}>
                <Typography
                  sx={{
                    fontSize: 11,
                    lineHeight: "16px",
                    fontWeight: 700,
                    letterSpacing: "0.4px",
                    color: tokens.color.textMuted,
                  }}
                >
                  PASSENGERS SEE
                </Typography>
                <Box
                  sx={{
                    mt: 1,
                    p: 1.5,
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    borderRadius: "12px",
                    bgcolor: tokens.color.card,
                    border: `1px solid ${tokens.color.border}`,
                    minHeight: 54,
                  }}
                >
                  <DiscountBadge size={34} />
                  {headline ? (
                    <Box>
                      <Typography sx={{ fontWeight: 700, fontSize: 15 }}>{headline}</Typography>
                      <Typography sx={{ fontSize: 12, color: tokens.color.textMuted }}>
                        {offerDetail(form)}
                      </Typography>
                    </Box>
                  ) : (
                    <Typography sx={{ fontSize: 14, color: tokens.color.textSubtle }}>
                      Fill in the discount to preview the offer.
                    </Typography>
                  )}
                </Box>
              </Box>
              {problem && <Typography sx={{ fontSize: 13, color: tokens.color.error }}>{problem}</Typography>}
            </Box>
            <Box
              sx={{
                p: 2,
                display: "grid",
                gap: 1,
                gridTemplateColumns: "1fr 2fr",
                "& .MuiButton-root": { minHeight: 44, px: 1.25, fontSize: 14 },
                borderTop: `1px solid ${tokens.color.borderSubtle}`,
              }}
            >
              <CommonButton variant="text" onClick={reset} sx={{ bgcolor: tokens.color.muted }}>
                Cancel
              </CommonButton>
              <CommonButton variant="contained" type="submit" disabled={saving || DEMO_MODE}>
                {saving ? "Saving…" : editing ? "Save changes" : "Schedule offer"}
              </CommonButton>
            </Box>
          </Box>
        </Box>
      </ScreenSurface>
      <Dialog
        open={!!deleteTarget}
        onClose={() => !removing && setDeleteTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Delete this offer?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {deleteTarget && offerHeadline(deleteTarget.form)} will be removed.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <CommonButton disabled={removing} onClick={() => setDeleteTarget(null)}>
            Cancel
          </CommonButton>
          <CommonButton
            color="error"
            variant="contained"
            disabled={removing || !deleteTarget}
            onClick={() => {
              if (!deleteTarget) return;
              const target = deleteTarget;
              void remove(target.id)
                .unwrap()
                .then(() => {
                  toast.success("Offer deleted.");
                  setDeleteTarget(null);
                })
                .catch((e: unknown) => toast.error(errorMessage(e)));
            }}
          >
            {removing ? "Deleting…" : "Delete offer"}
          </CommonButton>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

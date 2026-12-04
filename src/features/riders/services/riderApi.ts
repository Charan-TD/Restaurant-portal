import { baseApi, flow } from "@/core/api/baseApi";
import { API_PATHS, DEMO_MODE, endpoint } from "@/core/constants/config";
import type { Rider, RiderForm, RiderList } from "../models/rider";
type Row = Record<string, unknown>;
const asRow = (value: unknown): Row =>
  value && typeof value === "object" ? (value as Row) : {};
const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value.trim() : undefined;
const flag = (value: unknown) =>
  typeof value === "boolean" ? value : undefined;
function toRider(raw: unknown, i = 0): Rider {
  const row = asRow(raw);
  return {
    id: text(row.rider_uuid) ?? text(row.rider_id) ?? text(row.id) ?? `rider-${i}`,
    // The compact roster calls this rider_uuid; the detail endpoint returns it as id.
    uuid: text(row.rider_uuid) ?? text(row.id),
    statusId: text(row.rider_uuid) ?? text(row.id) ?? text(row.rider_id),
    name: text(row.rider_name) ?? "Rider",
    phone: text(row.phone_number) ?? "",
    // The API returns a temporary signed link for the profile photo.
    photoUrl: text(row.rider_profile_img)?.startsWith("http")
      ? text(row.rider_profile_img)
      : undefined,
    addedAt: text(row.created_at),
    dob: text(row.date_of_birth)?.slice(0, 10),
    gender: text(row.gender),
    aadhaarNumber: text(row.aadhaar_number),
    panNumber: text(row.pan_number),
    licenseNumber: text(row.license_number),
    rcNumber: text(row.Bike_RC_number),
    policeClearanceNumber: text(row.police_clearance_number),
    onDuty: flag(row.status),
    adminApproved: flag(row.admin_status),
    onDelivery:
      flag(row.on_delivery) ??
      (text(row.status)?.toUpperCase() === "ON_DELIVERY" ? true : undefined),
    deliveriesToday: typeof row.today_deliveries === "number" ? row.today_deliveries : undefined,
    documents: [
      ["Aadhaar card", row.aadhaar_img],
      ["PAN card", row.pan_img],
      ["Driving licence", row.license_img],
      ["Vehicle RC", row.bike_rc_img ?? row.Bike_RC],
      ["Police clearance", row.police_clearance_doc],
    ].map(([title, url]) => ({ title: String(title), url: text(url) })),
  };
}
const demoRiders: Rider[] = [];
export const riderApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    /** GET /restaurant/riders: the riders this restaurant has added. */
    getRiders: build.query<RiderList, void>({
      queryFn: flow<void, RiderList>(async (_, send) => {
        if (DEMO_MODE) return { riders: demoRiders.map((rider) => ({ ...rider })) };
        const data = asRow(
          asRow(await send({ url: endpoint(API_PATHS.riders) })).data,
        );
        return {
          riders: Array.isArray(data.riders) ? data.riders.map(toRider) : [],
        };
      }),
      providesTags: ["Riders"],
    }),
    getRiderDetails: build.query<Rider, string>({
      query: (id) => ({
        url: endpoint(API_PATHS.riderDetails).replace("{id}", encodeURIComponent(id)),
      }),
      transformResponse: (response: unknown) => {
        const body = asRow(response);
        // Detail responses wrap the rider in `{ success, message, data }`.
        const data = asRow(body.data);
        return toRider(data.rider ?? data);
      },
      providesTags: (_result, _error, id) => [{ type: "Riders", id }],
    }),
    /** POST /restaurant/riders (multipart): only the name and phone are required; the rest is optional. */
    addRider: build.mutation<void, RiderForm>({
      query: (form) => {
        const data = new FormData();
        const put = (key: string, value?: string | File) => {
          if (value instanceof File) data.append(key, value);
          else if (value?.trim()) data.append(key, value.trim());
        };
        put("rider_name", form.name);
        put("phone_number", form.phone);
        put("date_of_birth", form.dob);
        put("gender", form.gender);
        put("aadhaar_number", form.aadhaarNumber);
        put("pan_number", form.panNumber);
        put("license_number", form.licenseNumber);
        put("Bike_RC_number", form.rcNumber);
        put("police_clearance_number", form.policeClearanceNumber);
        put("rider_profile_img", form.photo);
        put("aadhaar_img", form.aadhaarFile);
        put("pan_img", form.panFile);
        put("license_img", form.licenseFile);
        put("bike_rc_img", form.rcFile);
        put("police_clearance_doc", form.policeClearanceFile);
        return { url: endpoint(API_PATHS.riders), method: "post", data };
      },
      invalidatesTags: ["Riders"],
    }),
    setRiderStatus: build.mutation<void, { id: string; status: boolean }>({
      query: ({ id, status }) => ({
        url: `${endpoint(API_PATHS.riders)}/${encodeURIComponent(id)}/status`,
        method: "patch",
        data: { status },
      }),
      async onQueryStarted({ id, status }, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(riderApi.util.updateQueryData("getRiders", undefined, (draft) => {
            const rider = draft.riders.find((item) => item.id === id);
            if (rider) rider.onDuty = status;
          }));
        } catch {
          // The caller displays the server error; leave the saved status unchanged.
        }
      },
    }),
    updateRider: build.mutation<void, { id: string; changes: FormData }>({
      query: ({ id, changes }) => ({
        url: `${endpoint(API_PATHS.riders)}/${encodeURIComponent(id)}`,
        method: "patch",
        data: changes,
      }),
      invalidatesTags: ["Riders"],
    }),
    /** DELETE /restaurant/riders/{rider_id}. Not in the API docs yet, see updateRider. */
    removeRider: build.mutation<void, string>({
      query: (id) => ({
        url: `${endpoint(API_PATHS.riders)}/${encodeURIComponent(id)}`,
        method: "delete",
      }),
      invalidatesTags: ["Riders"],
    }),
  }),
});
export const {
  useGetRidersQuery,
  useLazyGetRiderDetailsQuery,
  useAddRiderMutation,
  useSetRiderStatusMutation,
  useUpdateRiderMutation,
  useRemoveRiderMutation,
} = riderApi;

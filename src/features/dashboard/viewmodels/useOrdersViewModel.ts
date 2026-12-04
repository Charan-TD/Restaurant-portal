"use client";
import { useEffect, useMemo, useState } from "react";
import { usePortal } from "@/core/providers/PortalProvider";
import { useToast } from "@/core/providers/ToastProvider";
import { DEMO_MODE, VENDOR_CONFIRMS_TRAINDHABA_DELIVERY } from "@/core/constants/config";
import { clearTokens } from "@/core/api/session";
import { useLazyGetMyRestaurantQuery } from "@/features/profile/services/restaurantApi";
import {
  useGetOrdersQuery,
  useUpdateOrderMutation,
} from "../services/orderApi";
import type { OrderRider, OrderStatus } from "../models/order";
import { errorMessage } from "@/shared/utils/errors";
import { usePickedRiders } from "@/features/riders/viewmodels/usePickedRiders";
import { useRidersOwner } from "@/features/riders/viewmodels/useRidersOwner";
/** Where an order's chosen rider is remembered. */
const riderKey = (id: string) => `order:${id}`;
/**
 * Works out why the orders API refused a request. The profile endpoint takes
 * the same restaurant login: if it refuses too, the session has expired;
 * if it works, the orders API simply does not accept this account.
 */
async function ordersAuthProblem(
  error: unknown,
  checkProfile: ReturnType<typeof useLazyGetMyRestaurantQuery>[0],
): Promise<"expired" | "not-allowed" | null> {
  const status = (error as { status?: number } | undefined)?.status;
  if (status !== 401 && status !== 403) return null;
  try {
    await checkProfile().unwrap();
    return "not-allowed";
  } catch (e) {
    return (e as { status?: number })?.status === 401
      ? "expired"
      : "not-allowed";
  }
}
export function useOrdersViewModel() {
  const { orders, setOrders, setAuthenticated } = usePortal(),
    toast = useToast(),
    [problem, setProblem] = useState<"expired" | "not-allowed" | null>(null),
    [actionError, setActionError] = useState(""),
    [busyId, setBusyId] = useState<string | null>(null),
    [historyVersion, setHistoryVersion] = useState(0),
    // New orders arrive while the vendor is on the page, so poll every 30s.
    { data, isLoading, error: queryError } = useGetOrdersQuery(undefined, {
      skip: DEMO_MODE,
      pollingInterval: 30_000,
    }),
    [updateOrder] = useUpdateOrderMutation(),
    [checkProfile] = useLazyGetMyRestaurantQuery(),
    riders = usePickedRiders(),
    { trainDhabaRiders } = useRidersOwner();
  // The dashboard and the navbar read the shared order list.
  useEffect(() => {
    if (data) setOrders(data);
  }, [data, setOrders]);
  useEffect(() => {
    if (!queryError) return;
    let active = true;
    void ordersAuthProblem(queryError, checkProfile).then((result) => {
      if (!active) return;
      if (result === "expired") {
        // The login ran out; sign in again instead of showing a raw token error.
        clearTokens();
        setAuthenticated(false);
      } else if (result === "not-allowed") {
        setProblem(result);
      }
    });
    return () => {
      active = false;
    };
  }, [queryError, checkProfile, setAuthenticated]);
  const error =
    actionError ||
    (problem === "not-allowed"
      ? "The orders API does not accept this restaurant account."
      : queryError
        ? errorMessage(queryError)
        : "");
  /**
   * Assigns a rider while the order is being prepared. The API only takes the
   * rider when marking it ready, so it is remembered here and sent then.
   */
  function assignRider(id: string, rider: OrderRider) {
    if (!rider.id) return;
    riders.pick(riderKey(id), { ...rider, id: rider.id });
    toast.success(`${rider.name} assigned to this order.`);
  }
  /**
   * Moves an order on. With the restaurant's own riders, the rider assigned
   * while preparing is remembered here; the API takes it (and requires it)
   * when marking the order ready. With TrainDhaba riders the server handles
   * assignment, and the vendor temporarily records pickup and delivery.
   */
  async function changeOrder(
    id: string,
    state: OrderStatus,
    rider?: OrderRider,
    reason?: string,
  ) {
    if (trainDhabaRiders && !VENDOR_CONFIRMS_TRAINDHABA_DELIVERY) {
      const outForDelivery = orders.some((order) => order.id === id && order.state === "HandedOver");
      if (state === "HandedOver" || state === "Delivered" || (state === "NotDelivered" && outForDelivery))
        return;
    }
    setActionError("");
    setBusyId(id);
    try {
      if (!DEMO_MODE)
        await updateOrder({
          id,
          state,
          // The server refuses a rider from restaurants on TrainDhaba riders.
          // The server wants it when the order goes PREPARING → READY.
          riderId:
            state === "Ready" && !trainDhabaRiders ? rider?.id : undefined,
          reason,
          // TEMPORARY: until the rider app exists, the owner confirms a
          // TrainDhaba rider delivery through the fake rider callback.
          viaRiderCallback: state === "Delivered" && trainDhabaRiders,
        }).unwrap();
      setOrders((old) =>
        old.map((o) =>
          o.id === id
            ? {
                ...o,
                state,
              }
            : o,
        ),
      );
      if (rider?.id) riders.pick(riderKey(id), { ...rider, id: rider.id });
      if (state === "Delivered" || state === "NotDelivered" || state === "Rejected") {
        riders.forget(riderKey(id));
        setHistoryVersion((version) => version + 1);
      }
      toast.success(
        state === "Preparing"
          ? trainDhabaRiders
            ? "Order accepted. Searching for a TrainDhaba rider."
            : "Order accepted. Assign a rider while it is prepared."
          : state === "Ready"
            ? rider
              ? `Order ready. ${rider.name} will pick it up.`
              : "Order ready for the rider to pick up."
            : state === "HandedOver" && rider
              ? `Order picked up by ${rider.name}.`
              : state === "Rejected"
                ? "Order rejected."
                : state === "Delivered"
                  ? "Order marked as delivered."
                  : state === "NotDelivered"
                    ? "Order marked as not delivered."
                    : "Order updated.",
      );
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }
  return {
    // The rider the server reports wins over the one chosen here.
    orders: useMemo(
      () =>
        orders.map((o) => {
          const picked = riders.picks[riderKey(o.id)];
          return o.rider || !picked ? o : { ...o, rider: picked };
        }),
      [orders, riders.picks],
    ),
    error,
    loading: isLoading && !DEMO_MODE,
    busyId,
    historyVersion,
    changeOrder,
    assignRider,
    trainDhabaRiders,
  };
}

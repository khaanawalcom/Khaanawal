"use client";

import { useState } from "react";
import { Order } from "@/lib/types";
import { VendorTranslationStrings } from "@/lib/vendorI18n";

export type OrderFilterTab = "ALL" | "PENDING" | "ACTIVE" | "SERVED" | "CLOSED";

interface VendorOrderDetailsSectionProps {
  orders: Order[];
  v: VendorTranslationStrings;
  readOnly?: boolean;
  onOrderDecision: (
    orderId: string,
    decision: "ACCEPT" | "REJECT",
    rejectionReason?: string
  ) => Promise<void>;
  onOrderStage: (orderId: string, stage: "PREPARING" | "READY" | "SERVED") => Promise<void>;
}

function formatOrderTime(iso?: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export function VendorOrderKpiStrip({
  orders,
  v,
  onSelectFilter,
}: {
  orders: Order[];
  v: VendorTranslationStrings;
  onSelectFilter?: (filter: OrderFilterTab) => void;
}) {
  const pendingCount = orders.filter((o) => o.status === "PENDING_VENDOR").length;
  const activeCount = orders.filter((o) =>
    ["ACCEPTED", "PAID", "PREPARING", "READY"].includes(o.status)
  ).length;
  const servedCount = orders.filter((o) => o.status === "SERVED").length;
  const paidRevenue = orders
    .filter((o) => o.paymentStatus === "PAID")
    .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

  return (
    <section className="grid grid-cols-2 sm:grid-cols-5 gap-3">
      {[
        { label: v.kpiTotalOrders, value: String(orders.length), filter: "ALL" as const, accent: "text-[#202b24]" },
        { label: v.kpiPending, value: String(pendingCount), filter: "PENDING" as const, accent: "text-[#b9493f]" },
        { label: v.kpiActiveKitchen, value: String(activeCount), filter: "ACTIVE" as const, accent: "text-[#617947]" },
        { label: v.kpiServed, value: String(servedCount), filter: "SERVED" as const, accent: "text-[#617947]" },
        { label: v.kpiPaidRevenue, value: `₹${paidRevenue}`, filter: "ALL" as const, accent: "text-[#617947]" },
      ].map((stat) => (
        <a
          key={stat.label}
          href="#vendor-orders"
          onClick={() => onSelectFilter?.(stat.filter)}
          className="bg-white border border-[#e7e9e2] hover:border-[#617947] rounded-[16px] p-4 shadow-[0_6px_18px_#25382a06] transition block"
        >
          <div className="text-[11px] font-bold text-[#738078] uppercase tracking-wider">
            {stat.label}
          </div>
          <div className={`font-playfair font-bold text-[28px] mt-1 ${stat.accent}`}>
            {stat.value}
          </div>
        </a>
      ))}
    </section>
  );
}

export default function VendorOrderDetailsSection({
  orders,
  v,
  readOnly = false,
  onOrderDecision,
  onOrderStage,
  orderFilter,
  onChangeFilter,
}: VendorOrderDetailsSectionProps & {
  orderFilter: OrderFilterTab;
  onChangeFilter: (next: OrderFilterTab) => void;
}) {
  const [orderSearch, setOrderSearch] = useState("");
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const pendingOrders = orders.filter((o) => o.status === "PENDING_VENDOR");
  const activePaidOrders = orders.filter((o) =>
    ["ACCEPTED", "PAID", "PREPARING", "READY"].includes(o.status)
  );
  const servedOrders = orders.filter((o) => o.status === "SERVED");
  const closedOrders = orders.filter((o) => ["REJECTED", "EXPIRED", "CANCELLED"].includes(o.status));

  function translateStage(stage: "PREPARING" | "READY" | "SERVED"): string {
    if (stage === "PREPARING") return v.stagePreparing;
    if (stage === "READY") return v.stageReady;
    return v.stageServed;
  }

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === "PENDING" && o.status !== "PENDING_VENDOR") return false;
    if (
      orderFilter === "ACTIVE" &&
      !["ACCEPTED", "PAID", "PREPARING", "READY"].includes(o.status)
    ) {
      return false;
    }
    if (orderFilter === "SERVED" && o.status !== "SERVED") return false;
    if (orderFilter === "CLOSED" && !["REJECTED", "EXPIRED", "CANCELLED"].includes(o.status)) return false;

    const q = orderSearch.trim().toLowerCase();
    if (!q) return true;
    const haystack = [
      o.orderCode,
      o.customer?.name || "",
      o.customer?.phone || "",
      o.customer?.email || "",
      o.arrivalWindow,
      o.paymentRef || "",
      o.customizationNote || "",
      ...o.items.map((it) => it.name),
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });

  return (
    <section
      id="vendor-orders"
      className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 shadow-[0_10px_26px_#25382a08] space-y-4"
    >
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <h2 className="font-playfair font-bold text-[24px] m-0">
            {v.orderDetailsTitle} ({orders.length})
          </h2>
          <p className="text-[13px] text-[#738078] m-0 mt-0.5">{v.orderDetailsDesc}</p>
        </div>
        <input
          value={orderSearch}
          onChange={(e) => setOrderSearch(e.target.value)}
          placeholder={v.searchOrdersPlaceholder}
          className="w-full sm:w-[290px] px-3.5 py-2 rounded-full border border-[#dce4d7] bg-[#fbfcf9] text-[13px] outline-[#617947]"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "ALL", label: `${v.filterAll} (${orders.length})` },
            { key: "PENDING", label: `${v.filterPending} (${pendingOrders.length})` },
            { key: "ACTIVE", label: `${v.filterActive} (${activePaidOrders.length})` },
            { key: "SERVED", label: `${v.filterServed} (${servedOrders.length})` },
            { key: "CLOSED", label: `${v.filterClosed} (${closedOrders.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => onChangeFilter(tab.key)}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold border cursor-pointer transition ${
              orderFilter === tab.key
                ? "bg-[#617947] border-[#617947] text-white"
                : "bg-white border-[#e2e7dd] text-[#536058] hover:border-[#617947]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <p className="text-[#738078] text-[14px] m-0 py-3">{v.noMatchingOrders}</p>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredOrders.map((order) => {
            const isRejectedOrExpired =
              order.status === "REJECTED" || order.status === "EXPIRED";
            const isPending = order.status === "PENDING_VENDOR";
            const isPaid = order.paymentStatus === "PAID";
            return (
              <div
                key={order.id}
                className={`p-4 rounded-[16px] border space-y-3 ${
                  isPending
                    ? "border-[#617947] bg-[#f4f9f3]"
                    : isRejectedOrExpired
                    ? "border-[#edd2ce] bg-[#fdf9f8]"
                    : "border-[#e7e9e2] bg-[#fbfcf9]"
                }`}
              >
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[16px] text-[#202b24]">
                        {order.orderCode}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-[#e2e7dd] text-[11px] font-semibold text-[#637067]">
                        {v.channelLabel}: {order.orderChannel.replace("_", " ")}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#738078] mt-0.5">
                      {v.orderedAtLabel}: {formatOrderTime(order.createdAt)} ·{" "}
                      <b>{v.arrival}:</b> {order.arrivalWindow}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        isPaid
                          ? "bg-[#edf1e6] text-[#617947]"
                          : "bg-[#fff4e5] text-[#9a5414]"
                      }`}
                    >
                      {isPaid ? v.paidBadge : v.unpaidBadge}
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        isRejectedOrExpired
                          ? "bg-[#fdf2f0] text-[#b9493f]"
                          : "bg-[#617947] text-white"
                      }`}
                    >
                      {order.status.replace("_", " ")}
                    </span>
                  </div>
                </div>

                <div className="bg-white rounded-[12px] border border-[#eaede5] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
                  <div>
                    <span className="text-[#738078]">{v.customer}: </span>
                    <b className="text-[#202b24]">{order.customer?.name || v.guest}</b>
                    {order.customer?.email && (
                      <span className="text-[#738078] ml-2">({order.customer.email})</span>
                    )}
                  </div>
                  {order.customer?.phone && (
                    <a
                      href={`tel:${order.customer.phone.replace(/\s+/g, "")}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f4f7ef] text-[#617947] font-bold hover:bg-[#edf1e6] transition"
                    >
                      📞 {order.customer.phone}
                    </a>
                  )}
                </div>

                <div className="bg-white rounded-[12px] border border-[#eaede5] p-3 text-[13px] space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#738078]">
                    {v.itemsBreakdownLabel}
                  </div>
                  {order.items.map((it) => (
                    <div key={it.id} className="flex justify-between items-center text-[#202b24]">
                      <span>
                        <b>{it.quantity} ×</b> {it.name}{" "}
                        <span className="text-[11.5px] text-[#738078]">(@ ₹{it.price})</span>
                      </span>
                      <b>₹{it.price * it.quantity}</b>
                    </div>
                  ))}
                  {order.customizationNote && (
                    <div className="text-[12px] text-[#9a4d17] bg-[#fff7ed] border border-[#f2cca8] rounded-[8px] px-2.5 py-1.5 mt-1">
                      <b>{v.noteLabel}:</b> {order.customizationNote}
                    </div>
                  )}
                  <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-[#e7e9e2] font-bold text-[14px]">
                    <span>
                      {v.total} ({v.paymentLabel}: {isPaid ? v.paidBadge : v.unpaidBadge})
                    </span>
                    <span className="text-[#617947]">₹{order.totalAmount}</span>
                  </div>
                </div>

                {(order.paymentRef || order.acceptedAt || order.paidAt || order.servedAt) && (
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#637067]">
                    {order.paymentRef && (
                      <span>
                        💳 {v.paymentRefLabel}: <b>{order.paymentRef}</b>
                      </span>
                    )}
                    {order.acceptedAt && (
                      <span>✓ Accepted: {formatOrderTime(order.acceptedAt)}</span>
                    )}
                    {order.paidAt && <span>💰 Paid: {formatOrderTime(order.paidAt)}</span>}
                    {order.servedAt && <span>🍲 Served: {formatOrderTime(order.servedAt)}</span>}
                  </div>
                )}

                {(order.rejectionReason || order.cancelReason) && (
                  <div className="text-[12px] text-[#a73c31] bg-[#fdf2f0] border border-[#e7b9b2] rounded-[9px] px-3 py-1.5">
                    <b>{order.status === "CANCELLED" ? "Cancel reason:" : "Rejection reason:"}</b>{" "}
                    {order.cancelReason || order.rejectionReason}
                  </div>
                )}

                {!readOnly && isPending && (
                  <div className="space-y-2 pt-1">
                    <input
                      value={rejectReasons[order.id] || ""}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [order.id]: e.target.value }))
                      }
                      placeholder="Optional rejection reason (sent to customer)"
                      className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => onOrderDecision(order.id, "ACCEPT")}
                        className="flex-1 bg-[#617947] text-white py-2 rounded-[10px] font-bold text-[12.5px] cursor-pointer hover:bg-[#4f6439]"
                      >
                        {v.acceptRequest}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOrderDecision(order.id, "REJECT", rejectReasons[order.id])}
                        className="px-4 py-2 bg-white border border-[#e7b9b2] text-[#b9493f] rounded-[10px] font-bold text-[12.5px] cursor-pointer"
                      >
                        {v.reject}
                      </button>
                    </div>
                  </div>
                )}

                {order.status === "ACCEPTED" && !isPaid && (
                  <div className="text-[12px] font-semibold text-[#9a5414] bg-[#fff4e5] rounded-[9px] px-3 py-2">
                    ⏳ {v.waitingCustomerPay}
                  </div>
                )}

                {!readOnly && isPaid && order.status !== "SERVED" && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(["PREPARING", "READY", "SERVED"] as const).map((stage) => (
                      <button
                        key={stage}
                        type="button"
                        disabled={order.status === stage}
                        onClick={() => onOrderStage(order.id, stage)}
                        className={`px-3 py-1.5 rounded-[8px] text-[12px] font-bold cursor-pointer ${
                          order.status === stage
                            ? "bg-[#617947] text-white"
                            : "bg-white border border-[#c6d3b6] text-[#617947] hover:bg-[#f4f7ef]"
                        }`}
                      >
                        {v.markPrefix} {translateStage(stage)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

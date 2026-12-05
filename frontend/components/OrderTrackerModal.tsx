"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { Order } from "@/lib/types";

interface OrderTrackerModalProps {
  open: boolean;
  orders: Order[];
  activeOrderId: string | null;
  onClose: () => void;
  onRefreshOrders: () => Promise<void>;
}

const ROADMAP_STEPS = [
  { key: "PENDING_VENDOR", label: "Pending vendor decision" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "PAID", label: "Paid" },
  { key: "PREPARING", label: "Preparing" },
  { key: "READY", label: "Ready" },
  { key: "SERVED", label: "Served" },
];

export default function OrderTrackerModal({
  open,
  orders,
  activeOrderId,
  onClose,
  onRefreshOrders,
}: OrderTrackerModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(activeOrderId);
  const [paying, setPaying] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [emoji, setEmoji] = useState<"BAD" | "GOOD" | "VERY_GOOD">("VERY_GOOD");
  const [comment, setComment] = useState("");
  const [reviewSubmitted, setReviewSubmitted] = useState(false);

  useEffect(() => {
    if (activeOrderId) setSelectedId(activeOrderId);
    else if (orders.length > 0 && !selectedId) setSelectedId(orders[0].id);
  }, [activeOrderId, orders, selectedId]);

  // Poll for live Vendor decision / Preparing / Ready updates while modal is open
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => {
      onRefreshOrders();
    }, 4000);
    return () => clearInterval(timer);
  }, [open, onRefreshOrders]);

  if (!open) return null;

  const order = orders.find((o) => o.id === selectedId) || orders[0] || null;

  async function handlePay(orderId: string) {
    setPaying(true);
    setFeedbackMsg("");
    try {
      await apiFetch(`/api/orders/${orderId}/pay`, { method: "POST" });
      await onRefreshOrders();
      setFeedbackMsg("Payment confirmed! Head to the Khanaval for your freshly prepared meal.");
    } catch (err: unknown) {
      setFeedbackMsg(err instanceof Error ? err.message : "Payment error");
    } finally {
      setPaying(false);
    }
  }

  async function handlePostMealReview(e: React.FormEvent) {
    e.preventDefault();
    if (!order?.khanawal || !comment.trim()) return;
    await apiFetch("/api/reviews", {
      method: "POST",
      body: JSON.stringify({
        khanawalId: order.khanawal.id,
        orderId: order.id,
        emojiSentiment: emoji,
        rating: emoji === "VERY_GOOD" ? 5 : emoji === "GOOD" ? 4 : 2,
        comment,
        tags: ["Verified Dine-In"],
      }),
    });
    setReviewSubmitted(true);
    setComment("");
    await onRefreshOrders();
  }

  const currentIdx = order
    ? ROADMAP_STEPS.findIndex((s) => s.key === order.status)
    : -1;

  return (
    <div
      className="fixed inset-0 bg-[#17221db0] flex items-center justify-center p-[18px] z-30"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-[22px] w-[min(640px,100%)] max-h-[92vh] overflow-auto shadow-[0_25px_80px_#0003] p-[25px]">
        <div className="flex justify-between items-start mb-3">
          <div>
            <div className="text-[#286647] text-[12px] font-bold tracking-[1.8px] uppercase">
              Dine-In Order Journey
            </div>
            <h2 className="font-playfair font-bold text-[26px] my-1">My Advance Requests</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="bg-[#f1f3ed] rounded-[9px] w-[34px] h-[34px] text-[19px] text-[#536058] cursor-pointer"
          >
            ×
          </button>
        </div>

        {orders.length === 0 ? (
          <div className="p-6 text-center text-[#738078] bg-[#f8f8f1] rounded-[14px]">
            No advance dine-in requests yet. Pick a Khanaval to request a meal or visit directly!
          </div>
        ) : (
          <>
            {orders.length > 1 && (
              <div className="flex gap-2 overflow-auto pb-2 mb-3">
                {orders.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(o.id);
                      setReviewSubmitted(false);
                    }}
                    className={`px-3 py-1.5 rounded-full text-[12px] font-semibold border whitespace-nowrap cursor-pointer ${
                      o.id === order?.id
                        ? "border-[#286647] bg-[#e8f1e7] text-[#286647]"
                        : "border-[#e7e9e2] bg-white text-[#536058]"
                    }`}
                  >
                    {o.orderCode} · {o.khanawal?.name}
                  </button>
                ))}
              </div>
            )}

            {order && (
              <div className="space-y-4">
                <div className="p-4 rounded-[16px] border border-[#e7e9e2] bg-[#fbfcf9]">
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="text-[12px] font-bold text-[#286647]">{order.orderCode}</div>
                      <h3 className="font-bold text-[18px]">{order.khanawal?.name}</h3>
                      <div className="text-[13px] text-[#738078]">
                        Arrival: {order.arrivalWindow} · {order.khanawal?.area}
                      </div>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                        order.status === "REJECTED" || order.status === "EXPIRED"
                          ? "bg-[#fdf2f0] text-[#b9493f]"
                          : "bg-[#e8f1e7] text-[#286647]"
                      }`}
                    >
                      {order.status.replace("_", " ")}
                    </span>
                  </div>

                  {/* Roadmap Stepper */}
                  {order.status !== "REJECTED" && order.status !== "EXPIRED" ? (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mt-4">
                      {ROADMAP_STEPS.map((step, idx) => {
                        const done = currentIdx >= idx;
                        return (
                          <div
                            key={step.key}
                            className={`p-2 rounded-[9px] text-center text-[11px] font-semibold border ${
                              done
                                ? "bg-[#e8f1e7] border-[#a8c4aa] text-[#286647]"
                                : "bg-white border-[#e7e9e2] text-[#738078]"
                            }`}
                          >
                            {done ? "✓ " : ""}
                            {step.label}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-3 p-3 rounded-[10px] bg-[#fdf2f0] text-[#b9493f] text-[13px]">
                      This request was {order.status.toLowerCase()}. <b>No charge was taken.</b> You can explore another nearby Khanaval.
                    </div>
                  )}

                  <div className="mt-3 pt-3 border-t border-[#e7e9e2] text-[13px] space-y-1">
                    {order.items.map((it) => (
                      <div key={it.id} className="flex justify-between">
                        <span>
                          {it.quantity} × {it.name}
                        </span>
                        <b>₹{it.price * it.quantity}</b>
                      </div>
                    ))}
                    {order.customizationNote && (
                      <div className="text-[12px] text-[#738078] pt-1">
                        Note: {order.customizationNote}
                      </div>
                    )}
                    <div className="flex justify-between pt-2 border-t border-[#e7e9e2] font-bold text-[15px]">
                      <span>Total ({order.paymentStatus === "PAID" ? "Paid" : "Pay after acceptance"})</span>
                      <span>₹{order.totalAmount}</span>
                    </div>
                  </div>
                </div>

                {feedbackMsg && (
                  <div className="p-3 rounded-[11px] bg-[#e8f1e7] text-[#286647] text-[13px] font-semibold">
                    {feedbackMsg}
                  </div>
                )}

                {order.status === "PENDING_VENDOR" && (
                  <div className="bg-[#f3f6ee] text-[#617366] rounded-[11px] p-3 text-[13px]">
                    ⏳ Waiting for <b>{order.khanawal?.name}</b> to accept your request. No charge has been taken yet. (You can accept this order from the{" "}
                    <a href="/vendor" className="underline font-bold text-[#286647]">
                      Vendor Panel
                    </a>
                    .)
                  </div>
                )}

                {order.status === "ACCEPTED" && (
                  <div className="p-4 rounded-[14px] bg-[#f8f8f1] border border-[#b7cfb8] text-center space-y-2">
                    <div className="text-[28px] text-[#286647]">✓</div>
                    <h4 className="font-playfair font-bold text-[20px]">
                      Vendor accepted your request!
                    </h4>
                    <p className="text-[13px] text-[#738078]">
                      Complete payment of <b>₹{order.totalAmount}</b> so the kitchen starts preparing for your arrival.
                    </p>
                    <button
                      type="button"
                      disabled={paying}
                      onClick={() => handlePay(order.id)}
                      className="bg-[#286647] text-white rounded-[11px] px-5 py-3 font-bold w-full cursor-pointer"
                    >
                      {paying ? "Confirming payment..." : `Pay ₹${order.totalAmount} & confirm dine-in`}
                    </button>
                  </div>
                )}

                {order.paymentStatus === "PAID" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-[12px] bg-[#e8f1e7] text-[#286647] text-[13px]">
                    <span>
                      ✓ Confirmed ({order.paymentRef}) · Dine in at {order.khanawal?.address}
                    </span>
                    {order.khanawal?.googleMapsUrl && (
                      <a
                        href={order.khanawal.googleMapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-[8px] bg-white font-bold text-[#286647]"
                      >
                        Open Directions ↗
                      </a>
                    )}
                  </div>
                )}

                {order.status === "SERVED" && !reviewSubmitted && (
                  <form
                    onSubmit={handlePostMealReview}
                    className="p-3.5 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-2"
                  >
                    <div className="text-[13px] font-bold">
                      Meal served! Leave your post-dining emoji feedback
                    </div>
                    <div className="flex gap-2">
                      {(
                        [
                          { k: "BAD", l: "😞 Bad" },
                          { k: "GOOD", l: "🙂 Good" },
                          { k: "VERY_GOOD", l: "🤩 Very Good" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.k}
                          type="button"
                          onClick={() => setEmoji(opt.k)}
                          className={`flex-1 py-1.5 rounded-[8px] border text-[12px] font-semibold cursor-pointer ${
                            emoji === opt.k
                              ? "border-[#286647] bg-[#e8f1e7] text-[#286647]"
                              : "border-[#e7e9e2] bg-white"
                          }`}
                        >
                          {opt.l}
                        </button>
                      ))}
                    </div>
                    <input
                      required
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Share how the meal tasted..."
                      className="w-full p-2.5 border border-[#e7e9e2] rounded-[9px] text-[13px]"
                    />
                    <button
                      type="submit"
                      className="bg-[#286647] text-white rounded-[9px] px-4 py-2 text-[12px] font-bold cursor-pointer"
                    >
                      Submit Review
                    </button>
                  </form>
                )}

                {reviewSubmitted && (
                  <div className="p-3 rounded-[10px] bg-[#e8f1e7] text-[#286647] text-[13px] font-semibold">
                    ✓ Thank you for sharing your verified dine-in feedback!
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import LoginModal from "@/components/LoginModal";
import { apiFetch, clearStoredAuth, getStoredToken, setStoredAuth } from "@/lib/api";
import { showToast } from "@/components/Toaster";
import { usePersistedLang } from "@/lib/i18n";
import { Order, User } from "@/lib/types";

const STATUS_BADGE: Record<string, string> = {
  PENDING_VENDOR: "bg-[#fff7ed] text-[#9a4d17] border-[#f2cca8]",
  ACCEPTED: "bg-[#edf1e6] text-[#617947] border-[#c6d3b6]",
  PAID: "bg-[#edf1e6] text-[#4f6439] border-[#617947]",
  PREPARING: "bg-[#eef4fb] text-[#255c92] border-[#bfd7f2]",
  READY: "bg-[#617947] text-white border-[#617947]",
  SERVED: "bg-[#f4f6f0] text-[#35423a] border-[#dce3d4]",
  REJECTED: "bg-[#fdf2f0] text-[#a73c31] border-[#e7b9b2]",
  CANCELLED: "bg-[#fdf2f0] text-[#a73c31] border-[#e7b9b2]",
  EXPIRED: "bg-[#f5f6f0] text-[#738078] border-[#e7e9e2]",
};

export default function CustomerOrdersPage() {
  const [lang, setLang] = usePersistedLang("en");
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loginOpen, setLoginOpen] = useState(false);
  const [toast, setToastBanner] = useState("");
  const [error, setErrorBanner] = useState("");
  const setToast = useCallback((msg: string) => {
    setToastBanner(msg);
    if (msg) showToast.success(msg);
  }, []);
  const setError = useCallback((msg: string) => {
    setErrorBanner(msg);
    if (msg) showToast.error(msg);
  }, []);
  const [cancelReasons, setCancelReasons] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!getStoredToken()) {
      await Promise.resolve();
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ orders: Order[] }>("/api/orders/mine");
      setOrders(res.orders || []);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not fetch your orders.");
    } finally {
      setLoading(false);
    }
  }, [setError]);

  useEffect(() => {
    if (!getStoredToken()) {
      queueMicrotask(() => {
        setAuthChecked(true);
        setLoading(false);
      });
      return;
    }
    apiFetch<{ user: User }>("/api/auth/me")
      .then((res) => {
        setUser(res.user);
        setAuthChecked(true);
      })
      .catch(() => {
        clearStoredAuth();
        setAuthChecked(true);
        setLoading(false);
      });
  }, []);

  useEffect(() => {
    if (!user) return;
    queueMicrotask(() => {
      void loadOrders();
    });
    const id = setInterval(loadOrders, 10000);
    return () => clearInterval(id);
  }, [user, loadOrders]);

  async function handlePayOrder(orderId: string) {
    setBusyOrderId(orderId);
    setError("");
    setToast("");
    try {
      await apiFetch(`/api/orders/${orderId}/pay`, { method: "POST" });
      setToast("Payment confirmed! Your meal preparation request is now active.");
      await loadOrders();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Payment confirmation failed.");
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleCancelOrder(orderId: string) {
    setBusyOrderId(orderId);
    setError("");
    setToast("");
    try {
      const reason = cancelReasons[orderId]?.trim() || "Cancelled by customer";
      await apiFetch(`/api/orders/${orderId}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason }),
      });
      setToast("Order cancelled and scheduled reminders stopped.");
      await loadOrders();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not cancel order.");
    } finally {
      setBusyOrderId(null);
    }
  }

  async function updateNotificationPrefs(patch: {
    whatsappOptIn?: boolean;
    smsOptIn?: boolean;
    preferredNotifyChannel?: string;
  }) {
    if (!user) return;
    setSavingPrefs(true);
    setError("");
    try {
      const res = await apiFetch<{ user: User }>("/api/auth/notification-preferences", {
        method: "PATCH",
        body: JSON.stringify(patch),
      });
      setUser(res.user);
      const tok = getStoredToken();
      if (tok) setStoredAuth(tok, res.user);
      setToast("Notification preferences updated.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save notification preferences.");
    } finally {
      setSavingPrefs(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#fbfcf9] text-[#202b24]">
      <Header
        lang={lang}
        onChangeLang={setLang}
        user={user}
        onOpenLogin={() => setLoginOpen(true)}
        onLogout={() => {
          clearStoredAuth();
          setUser(null);
          setOrders([]);
        }}
      />

      <main className="max-w-4xl mx-auto px-3 sm:px-5 py-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/" className="text-[13px] font-semibold text-[#617947] hover:underline">
              ← Back to Nearby Khaanawals
            </Link>
            <h1 className="font-playfair font-bold text-[30px] m-0 mt-1">
              My Advance Orders &amp; Updates
            </h1>
          </div>
          {process.env.NEXT_PUBLIC_ENABLE_OTP === "true" && user && (
            <span
              className={`px-3 py-1 rounded-full text-[12px] font-bold border ${
                user.phoneVerified
                  ? "bg-[#edf1e6] text-[#617947] border-[#c6d3b6]"
                  : "bg-[#fff7ed] text-[#9a4d17] border-[#f2cca8]"
              }`}
            >
              {user.phoneVerified ? `Verified Mobile (${user.phone})` : "Mobile Verification Pending"}
            </span>
          )}
        </div>

        {toast && (
          <div className="p-3 rounded-[12px] bg-[#edf1e6] border border-[#c6d3b6] text-[#4f6439] text-[13px] font-semibold">
            ✓ {toast}
          </div>
        )}
        {error && (
          <div className="p-3 rounded-[12px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
            {error}
          </div>
        )}

        {!authChecked || loading ? (
          <div className="p-10 bg-white border border-[#e7e9e2] rounded-[20px] text-center text-[#738078]">
            Loading your orders...
          </div>
        ) : !user ? (
          <div className="p-8 bg-white border border-[#e7e9e2] rounded-[20px] text-center space-y-3">
            <h2 className="font-playfair font-bold text-[24px] m-0">
              {process.env.NEXT_PUBLIC_ENABLE_OTP === "true"
                ? "Sign in with Mobile OTP to view your orders"
                : "Sign in to view your orders"}
            </h2>
            <p className="text-[14px] text-[#738078] m-0">
              Track vendor acceptance, view your arrival slot, and complete advance payment.
            </p>
            <button
              type="button"
              onClick={() => setLoginOpen(true)}
              className="px-6 py-2.5 rounded-full bg-[#617947] text-white font-bold text-[13.5px] cursor-pointer"
            >
              {process.env.NEXT_PUBLIC_ENABLE_OTP === "true"
                ? "Verify Mobile / Sign In →"
                : "Sign In →"}
            </button>
          </div>
        ) : (
          <>
            {process.env.NEXT_PUBLIC_ENABLE_OTP === "true" && (
              <section className="bg-white border border-[#e7e9e2] rounded-[18px] p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-[13px] font-bold text-[#202b24]">
                    Order Notification Preferences (WhatsApp &amp; SMS)
                  </div>
                  <div className="text-[12px] text-[#738078]">
                    Opt in or out anytime. SMS fallback triggers automatically if WhatsApp is unavailable.
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[12.5px]">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      disabled={savingPrefs}
                      checked={user.whatsappOptIn !== false}
                      onChange={(e) => updateNotificationPrefs({ whatsappOptIn: e.target.checked })}
                      className="accent-[#617947]"
                    />
                    WhatsApp
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      disabled={savingPrefs}
                      checked={user.smsOptIn !== false}
                      onChange={(e) => updateNotificationPrefs({ smsOptIn: e.target.checked })}
                      className="accent-[#617947]"
                    />
                    SMS
                  </label>
                </div>
              </section>
            )}

            {/* Orders List */}
            {orders.length === 0 ? (
              <div className="p-10 bg-white border border-[#e7e9e2] rounded-[20px] text-center space-y-3">
                <div className="text-[15px] text-[#738078]">No advance dine-in orders placed yet.</div>
                <Link
                  href="/"
                  className="inline-block px-5 py-2.5 rounded-full bg-[#617947] text-white font-bold text-[13px]"
                >
                  Explore Nearby Kitchens →
                </Link>
              </div>
            ) : (
              <div className="space-y-3.5">
                {orders.map((o) => (
                  <article
                    key={o.id}
                    className="bg-white border border-[#e7e9e2] rounded-[18px] p-4 sm:p-5 space-y-3 shadow-[0_6px_20px_rgba(37,56,42,0.04)]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-[15px]">{o.orderCode}</span>
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                              STATUS_BADGE[o.status] || "bg-[#f4f6f0] border-[#e7e9e2]"
                            }`}
                          >
                            {o.status}
                          </span>
                          <span className="text-[11.5px] font-semibold text-[#536058]">
                            · Payment: <b>{o.paymentStatus}</b>
                          </span>
                        </div>
                        <div className="text-[13px] text-[#536058] mt-1">
                          {o.khanawal ? (
                            <Link
                              href={`/khanawal/${o.khanawal.slug}`}
                              className="font-bold text-[#617947] hover:underline"
                            >
                              {o.khanawal.name}
                            </Link>
                          ) : (
                            "Khaanawal"
                          )}{" "}
                          · Arrival: <b>{o.arrivalWindow}</b>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-playfair font-bold text-[22px] text-[#202b24]">
                          ₹{o.totalAmount}
                        </div>
                        <div className="text-[11px] text-[#738078]">
                          {new Date(o.createdAt).toLocaleString("en-IN")}
                        </div>
                      </div>
                    </div>

                    <div className="bg-[#fbfcf9] border border-[#eef1ea] rounded-[12px] p-3 text-[13px] space-y-1">
                      {o.items.map((it) => (
                        <div key={it.id} className="flex justify-between">
                          <span>
                            {it.quantity} × {it.name}
                          </span>
                          <b>₹{it.price * it.quantity}</b>
                        </div>
                      ))}
                      {o.customizationNote && (
                        <div className="text-[12px] text-[#9a4d17] pt-1">
                          Note: {o.customizationNote}
                        </div>
                      )}
                    </div>

                    {o.rejectionReason && (
                      <div className="text-[12.5px] text-[#a73c31] bg-[#fdf2f0] border border-[#e7b9b2] rounded-[10px] p-2.5">
                        <b>Rejection reason:</b> {o.rejectionReason}
                      </div>
                    )}
                    {o.cancelReason && (
                      <div className="text-[12.5px] text-[#a73c31] bg-[#fdf2f0] border border-[#e7b9b2] rounded-[10px] p-2.5">
                        <b>Cancelled:</b> {o.cancelReason}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {o.status === "ACCEPTED" && (
                        <button
                          type="button"
                          disabled={busyOrderId === o.id}
                          onClick={() => handlePayOrder(o.id)}
                          className="px-4 py-2 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[12.5px] cursor-pointer disabled:opacity-60"
                        >
                          {busyOrderId === o.id ? "Confirming..." : `Pay ₹${o.totalAmount} Now →`}
                        </button>
                      )}

                      {["PENDING_VENDOR", "ACCEPTED", "PAID"].includes(o.status) && (
                        <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                          <input
                            value={cancelReasons[o.id] || ""}
                            onChange={(e) =>
                              setCancelReasons((p) => ({ ...p, [o.id]: e.target.value }))
                            }
                            placeholder="Cancel reason (optional)"
                            className="p-1.5 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white w-[170px]"
                          />
                          <button
                            type="button"
                            disabled={busyOrderId === o.id}
                            onClick={() => handleCancelOrder(o.id)}
                            className="px-3.5 py-1.5 rounded-[9px] bg-white border border-[#e7b9b2] text-[#b9493f] font-bold text-[12px] cursor-pointer"
                          >
                            Cancel Order
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <LoginModal
        open={loginOpen}
        lang={lang}
        defaultRole="CUSTOMER"
        lockRole={true}
        initialPhone={user?.phone}
        forceVerifyMobile={
          process.env.NEXT_PUBLIC_ENABLE_OTP === "true" && Boolean(user && !user.phoneVerified)
        }
        onClose={() => setLoginOpen(false)}
        onVerified={(verifiedUser) => {
          setUser(verifiedUser);
          setLoginOpen(false);
        }}
      />
    </div>
  );
}

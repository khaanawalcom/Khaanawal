"use client";

import { CSSProperties, Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Header from "@/components/Header";
import KhanawalLiveMap from "@/components/KhanawalLiveMap";
import KitchenMediaCarousel from "@/components/KitchenMediaCarousel";
import LoginModal, { AuthMode, AuthRole } from "@/components/LoginModal";
import SmartVideoPlayer from "@/components/SmartVideoPlayer";
import { apiFetch, clearStoredAuth, getStoredToken } from "@/lib/api";
import { showToast } from "@/components/Toaster";
import { usePersistedLang } from "@/lib/i18n";
import { DETAIL_I18N, localizeKindLabel } from "@/lib/khanawalI18n";
import { getLocalizedOpenStatusText, getShopOpenStatus } from "@/lib/shifts";
import { useAutoTranslate } from "@/lib/useAutoTranslate";
import { Khanawal, Order, User } from "@/lib/types";

const STAR_REACTIONS: Record<
  1 | 2 | 3 | 4 | 5,
  {
    emoji: string;
    burstEmojis: string[];
    sentiment: "BAD" | "GOOD" | "VERY_GOOD";
    barClass: string;
    pillClass: string;
    runnerSizeClass: string;
    particleSizeClass: string;
    shockwaveClass: string;
    blastSpread: number;
  }
> = {
  1: {
    emoji: "😞",
    burstEmojis: ["😞", "😣", "💧", "😔"],
    sentiment: "BAD",
    barClass: "from-[#e25348] to-[#f07b71]",
    pillClass: "bg-[#fde8e6] text-[#9b2f25] border-[#f3c5c0]",
    runnerSizeClass: "w-7 h-7 text-[15px] border-[#e25348]",
    particleSizeClass: "text-[16px] sm:text-[18px]",
    shockwaveClass: "border-[#e25348]/50",
    blastSpread: 0.7,
  },
  2: {
    emoji: "😕",
    burstEmojis: ["😕", "😐", "💭", "🫤"],
    sentiment: "BAD",
    barClass: "from-[#ea7a2b] to-[#f5a145]",
    pillClass: "bg-[#fef0d9] text-[#9c5a11] border-[#f5d5a7]",
    runnerSizeClass: "w-8 h-8 text-[19px] border-[#ea7a2b]",
    particleSizeClass: "text-[19px] sm:text-[21px]",
    shockwaveClass: "border-[#ea7a2b]/55",
    blastSpread: 0.85,
  },
  3: {
    emoji: "🙂",
    burstEmojis: ["🙂", "👍", "✨", "💫"],
    sentiment: "GOOD",
    barClass: "from-[#eab308] to-[#87b838]",
    pillClass: "bg-[#f4f7ef] text-[#3b6c22] border-[#cde3ad]",
    runnerSizeClass: "w-9 h-9 text-[23px] border-[#87b838]",
    particleSizeClass: "text-[22px] sm:text-[25px]",
    shockwaveClass: "border-[#87b838]/60",
    blastSpread: 1.05,
  },
  4: {
    emoji: "😊",
    burstEmojis: ["😊", "🌿", "✨", "👏"],
    sentiment: "GOOD",
    barClass: "from-[#738e55] to-[#617947]",
    pillClass: "bg-[#edf1e6] text-[#617947] border-[#c6d3b6]",
    runnerSizeClass: "w-11 h-11 text-[27px] border-[#617947]",
    particleSizeClass: "text-[26px] sm:text-[29px]",
    shockwaveClass: "border-[#617947]/65",
    blastSpread: 1.25,
  },
  5: {
    emoji: "🤩",
    burstEmojis: ["🤩", "⭐", "✨", "🎉", "🔥"],
    sentiment: "VERY_GOOD",
    barClass: "from-[#617947] via-[#738e55] to-[#eab308]",
    pillClass: "bg-[#617947] text-white border-[#617947]",
    runnerSizeClass:
      "w-12 h-12 sm:w-14 sm:h-14 text-[30px] sm:text-[35px] border-[#617947] ring-4 ring-[#eab308]/35",
    particleSizeClass: "text-[30px] sm:text-[36px]",
    shockwaveClass: "border-[#eab308]/80",
    blastSpread: 1.5,
  },
};

const BLAST_PARTICLES = [
  { tx: "-74px", ty: "-58px", rot: "-28deg", sc: 1.35, delay: "0ms" },
  { tx: "-48px", ty: "-82px", rot: "-16deg", sc: 1.5, delay: "25ms" },
  { tx: "-18px", ty: "-94px", rot: "10deg", sc: 1.45, delay: "40ms" },
  { tx: "16px", ty: "-96px", rot: "-12deg", sc: 1.55, delay: "15ms" },
  { tx: "46px", ty: "-80px", rot: "22deg", sc: 1.4, delay: "35ms" },
  { tx: "76px", ty: "-54px", rot: "30deg", sc: 1.35, delay: "20ms" },
  { tx: "-86px", ty: "-18px", rot: "-35deg", sc: 1.2, delay: "45ms" },
  { tx: "86px", ty: "-18px", rot: "35deg", sc: 1.25, delay: "50ms" },
  { tx: "-58px", ty: "26px", rot: "-24deg", sc: 1.15, delay: "60ms" },
  { tx: "60px", ty: "24px", rot: "24deg", sc: 1.15, delay: "55ms" },
  { tx: "-28px", ty: "-48px", rot: "-18deg", sc: 1.65, delay: "10ms" },
  { tx: "30px", ty: "-46px", rot: "18deg", sc: 1.65, delay: "30ms" },
] as const;

function KhanawalProfileContent() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;

  const [lang, setLang] = usePersistedLang("en");
  const [user, setUser] = useState<User | null>(null);
  const [detail, setDetail] = useState<Khanawal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [nowClock, setNowClock] = useState<Date | null>(null);

  useEffect(() => {
    queueMicrotask(() => setNowClock(new Date()));
    const id = setInterval(() => setNowClock(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const [basket, setBasket] = useState<Record<string, number>>({});
  const [arrivalWindow, setArrivalWindow] = useState("In 30 minutes");
  const [customizationNote, setCustomizationNote] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderSuccessMsg, setOrderSuccessMsg] = useState("");
  const [myKitchenOrders, setMyKitchenOrders] = useState<Order[]>([]);
  const [pendingCheckoutAutoSubmit, setPendingCheckoutAutoSubmit] = useState(false);
  const [forceVerifyMobileModal, setForceVerifyMobileModal] = useState(false);

  // Review form
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [hoverRating, setHoverRating] = useState<0 | 1 | 2 | 3 | 4 | 5>(0);
  const [blastSeed, setBlastSeed] = useState(0);
  const [isDraggingBar, setIsDraggingBar] = useState(false);
  const [reviewerName, setReviewerName] = useState("");
  const [emojiSentiment, setEmojiSentiment] = useState<"BAD" | "GOOD" | "VERY_GOOD">("VERY_GOOD");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewVideoUrl, setReviewVideoUrl] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState("");
  const [reviewError, setReviewError] = useState("");

  // Modals
  const [loginOpen, setLoginOpen] = useState(false);
  const [authRole, setAuthRole] = useState<AuthRole>("CUSTOMER");
  const [authMode, setAuthMode] = useState<AuthMode>("LOGIN");
  const [viewerCoords, setViewerCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [viewerAccuracy, setViewerAccuracy] = useState<number | null>(null);
  const [viewerHeading, setViewerHeading] = useState<number | null>(null);
  const [liveRouteDistanceKm, setLiveRouteDistanceKm] = useState<number | null>(null);
  const [liveRouteDurationMin, setLiveRouteDurationMin] = useState<number | null>(null);
  const [innerFocusSeq, setInnerFocusSeq] = useState(0);

  const requestViewerLocation = useCallback((silent = false) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setViewerCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        setViewerAccuracy(Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null);
        setViewerHeading(pos.coords.heading !== null && Number.isFinite(pos.coords.heading) ? pos.coords.heading : null);
      },
      () => {
        if (!silent) {
          showToast.error("Please allow location access to track distance from your live spot.", "Location Access");
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
    );
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !navigator.geolocation) return;
    let watchId: number | null = null;
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "geolocation" as PermissionName })
        .then((perm) => {
          if (perm.state === "granted") {
            requestViewerLocation(true);
            watchId = navigator.geolocation.watchPosition(
              (pos) => {
                setViewerCoords({
                  lat: Number(pos.coords.latitude.toFixed(6)),
                  lng: Number(pos.coords.longitude.toFixed(6)),
                });
                setViewerAccuracy(Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null);
                setViewerHeading(
                  pos.coords.heading !== null && Number.isFinite(pos.coords.heading)
                    ? pos.coords.heading
                    : null
                );
              },
              () => {},
              { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
            );
          }
        })
        .catch(() => {});
    }
    return () => {
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    };
  }, [requestViewerLocation]);

  useEffect(() => {
    if (!viewerCoords || !detail || !Number.isFinite(detail.lat) || !Number.isFinite(detail.lng)) {
      return;
    }
    apiFetch<{ distanceKm?: number; durationMin?: number }>("/api/khanawals/route", {
      method: "POST",
      body: JSON.stringify({
        originLat: viewerCoords.lat,
        originLng: viewerCoords.lng,
        destLat: detail.lat,
        destLng: detail.lng,
        mode: "driving",
      }),
    })
      .then((res) => {
        if (typeof res.distanceKm === "number") setLiveRouteDistanceKm(res.distanceKm);
        if (typeof res.durationMin === "number") setLiveRouteDurationMin(res.durationMin);
      })
      .catch(() => {});
  }, [viewerCoords, detail]);

  function openAuth(role: AuthRole, mode: AuthMode) {
    setAuthRole(role);
    setAuthMode(mode);
    setLoginOpen(true);
  }
  const d = DETAIL_I18N[lang];
  const tr = useAutoTranslate(
    lang,
    detail
      ? [
        detail.name,
        detail.area,
        detail.badgeTag,
        detail.description,
        detail.todaysSpecial,
        detail.address,
        ...detail.menuItems.flatMap((m) => [m.name, m.category]),
        ...detail.reviews.flatMap((r) => {
          let tags: string[] = [];
          try {
            tags = JSON.parse(r.tagsJson || "[]");
          } catch {
            tags = [];
          }
          return [r.comment, ...tags];
        }),
      ]
      : []
  );

  const loadDetail = useCallback(async () => {
    if (!slug) return;
    await Promise.resolve();
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ khanawal: Khanawal }>(`/api/khanawals/${slug}`);
      setDetail(res.khanawal);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load Khanaval details.");
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    if (getStoredToken()) {
      apiFetch<{ user: User }>("/api/auth/me")
        .then((res) => {
          setUser(res.user);
        })
        .catch(() => clearStoredAuth());
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => setShowReviewForm(Boolean(user)));
  }, [user]);

  const detailId = detail?.id;
  const loadMyOrders = useCallback(async () => {
    if (!getStoredToken() || !detailId) {
      await Promise.resolve();
      setMyKitchenOrders([]);
      return;
    }
    try {
      const res = await apiFetch<{ orders: Order[] }>("/api/orders/mine");
      setMyKitchenOrders(
        (res.orders || []).filter((o) => o.khanawal?.id === detailId)
      );
    } catch {
      // Ignore silent background order sync errors
    }
  }, [detailId]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadDetail();
    });
  }, [loadDetail, user?.id]);

  useEffect(() => {
    queueMicrotask(() => {
      void loadMyOrders();
    });
  }, [loadMyOrders, user?.id]);

  // Restore saved checkout draft if customer refreshed during login/OTP verification
  useEffect(() => {
    if (!slug || typeof window === "undefined") return;
    try {
      const raw = sessionStorage.getItem(`khanawal_pending_checkout_${slug}`);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        basket?: Record<string, number>;
        arrivalWindow?: string;
        customizationNote?: string;
      };
      queueMicrotask(() => {
        if (saved.basket && Object.keys(saved.basket).length > 0) {
          setBasket(saved.basket);
        }
        if (saved.arrivalWindow) setArrivalWindow(saved.arrivalWindow);
        if (typeof saved.customizationNote === "string") {
          setCustomizationNote(saved.customizationNote);
        }
      });
    } catch {
      // Ignore corrupted session draft
    }
  }, [slug]);

  function adjustQty(menuItemId: string, delta: number) {
    setBasket((prev) => {
      const next = (prev[menuItemId] || 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[menuItemId];
        return copy;
      }
      return { ...prev, [menuItemId]: next };
    });
  }

  function renderAddControl(menuItemId: string, compact = false) {
    const qty = basket[menuItemId] || 0;
    if (qty === 0) {
      return (
        <button
          type="button"
          onClick={() => adjustQty(menuItemId, 1)}
          className={`border border-[#c6d3b6] bg-white text-[#617947] rounded-[9px] font-bold cursor-pointer hover:bg-[#f4f7ef] shrink-0 ${
            compact ? "px-2.5 py-1.5 text-[12px]" : "px-4 py-2 text-[13px]"
          }`}
        >
          {d.addBtn}
        </button>
      );
    }
    return (
      <div
        className={`inline-flex items-center bg-[#617947] text-white rounded-[9px] font-bold shrink-0 ${
          compact ? "gap-1.5 px-2 py-1 text-[12px]" : "gap-2.5 px-2.5 py-1.5 text-[13px]"
        }`}
      >
        <button
          type="button"
          onClick={() => adjustQty(menuItemId, -1)}
          className="px-1 cursor-pointer"
        >
          −
        </button>
        <span>{qty}</span>
        <button
          type="button"
          onClick={() => adjustQty(menuItemId, 1)}
          className="px-1 cursor-pointer"
        >
          +
        </button>
      </div>
    );
  }

  const totalItems = Object.values(basket).reduce((a, b) => a + b, 0);
  const totalAmount =
    detail?.menuItems.reduce((sum, item) => sum + (basket[item.id] || 0) * item.price, 0) || 0;

  async function submitAdvanceOrder(overrideUser?: User | null) {
    if (!detail) return;
    const activeUser = overrideUser ?? user;
    if (totalItems === 0) {
      const msg = "Please add at least one menu item from Today’s menu.";
      setOrderError(msg);
      showToast.error(msg);
      return;
    }
    if (typeof window !== "undefined" && slug) {
      sessionStorage.setItem(
        `khanawal_pending_checkout_${slug}`,
        JSON.stringify({ basket, arrivalWindow, customizationNote })
      );
    }
    if (!activeUser) {
      setPendingCheckoutAutoSubmit(true);
      setForceVerifyMobileModal(false);
      openAuth("CUSTOMER", "LOGIN");
      return;
    }
    if (process.env.NEXT_PUBLIC_ENABLE_OTP === "true" && !activeUser.phoneVerified) {
      setPendingCheckoutAutoSubmit(true);
      setForceVerifyMobileModal(true);
      openAuth("CUSTOMER", "LOGIN");
      return;
    }
    setOrderError("");
    setOrderSuccessMsg("");
    setSubmittingOrder(true);
    try {
      const items = Object.entries(basket).map(([menuItemId, quantity]) => ({
        menuItemId,
        quantity,
      }));
      const res = await apiFetch<{ order: Order }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          khanawalId: detail.id,
          arrivalWindow,
          customizationNote,
          orderChannel: "ADVANCE_WEB",
          items,
        }),
      });
      const placedMsg = `Request ${res.order.orderCode} sent to ${detail.name}!`;
      setOrderSuccessMsg(placedMsg);
      showToast.success(placedMsg, "Thank you for your order!");
      setBasket({});
      setPendingCheckoutAutoSubmit(false);
      if (typeof window !== "undefined" && slug) {
        sessionStorage.removeItem(`khanawal_pending_checkout_${slug}`);
      }
      await loadMyOrders();
    } catch (err: unknown) {
      const apiErr = err as Error & { code?: string };
      if (apiErr.code === "PHONE_VERIFICATION_REQUIRED") {
        setPendingCheckoutAutoSubmit(true);
        setForceVerifyMobileModal(true);
        openAuth("CUSTOMER", "LOGIN");
        return;
      }
      const errMsg = apiErr instanceof Error ? apiErr.message : "Could not send request.";
      setOrderError(errMsg);
      showToast.error(errMsg);
    } finally {
      setSubmittingOrder(false);
    }
  }

  function triggerRatingChange(star: 1 | 2 | 3 | 4 | 5) {
    setReviewRating(star);
    setEmojiSentiment(STAR_REACTIONS[star].sentiment);
    setReviewError("");
    setBlastSeed((prev) => prev + 1);
  }

  function ratingFromPointer(clientX: number, rect: DOMRect): 1 | 2 | 3 | 4 | 5 {
    const ratio = Math.max(0, Math.min(0.9999, (clientX - rect.left) / Math.max(1, rect.width)));
    return (Math.floor(ratio * 5) + 1) as 1 | 2 | 3 | 4 | 5;
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !reviewComment.trim()) return;
    if (reviewRating === 0) {
      setReviewError(d.selectRatingPrompt);
      showToast.error(d.selectRatingPrompt);
      return;
    }
    setSubmittingReview(true);
    setReviewError("");
    setReviewSuccess("");
    try {
      await apiFetch("/api/reviews", {
        method: "POST",
        body: JSON.stringify({
          khanawalId: detail.id,
          authorName: user?.name || reviewerName.trim() || "Guest Diner",
          emojiSentiment,
          rating: reviewRating,
          comment: reviewComment.trim(),
          tags: [],
          videoUrl: reviewVideoUrl.trim() || undefined,
        }),
      });
      setReviewComment("");
      setReviewerName("");
      setReviewVideoUrl("");
      setReviewRating(0);
      setHoverRating(0);
      setBlastSeed(0);
      setEmojiSentiment("VERY_GOOD");
      setShowReviewForm(Boolean(user));
      setReviewSuccess(d.reviewPostedToast);
      showToast.success(d.reviewPostedToast, "Thank you for your feedback!");
      await loadDetail();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Could not post review.";
      setReviewError(errMsg);
      showToast.error(errMsg);
    } finally {
      setSubmittingReview(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#fbfcf9] text-[#202b24]">
      <Header
        lang={lang}
        onChangeLang={setLang}
        user={user}
        onOpenLogin={() => openAuth("CUSTOMER", "LOGIN")}
        onLogout={() => {
          clearStoredAuth();
          setUser(null);
        }}
      />

      <main className="w-full px-3 sm:px-5 py-5">
        <div className="mb-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#617947] hover:underline"
          >
            {d.backToNearby}
          </Link>
        </div>

        {loading ? (
          <div className="p-12 text-center bg-white border border-[#e7e9e2] rounded-[22px] text-[#738078]">
            {d.loadingProfile}
          </div>
        ) : error || !detail ? (
          <div className="p-12 text-center bg-white border border-[#e7e9e2] rounded-[22px]">
            <h2 className="font-playfair font-bold text-[26px] m-0">{d.notFound}</h2>
            <p className="text-[#738078] mt-2 mb-5">{error || d.notFoundSub}</p>
            <Link
              href="/"
              className="inline-block bg-[#617947] text-white px-5 py-2.5 rounded-[11px] font-bold text-[13px]"
            >
              {d.browseNearby}
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Hero Profile Card */}
            <section className="bg-white border border-[#e7e9e2] rounded-[24px] overflow-hidden shadow-[0_16px_45px_#25382a12]">
              <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_0.95fr]">
                <KitchenMediaCarousel
                  name={tr(detail.name)}
                  typeLabel={localizeKindLabel(detail.kind, lang, detail.typeLabel)}
                  kind={detail.kind}
                  coverImage={detail.coverImage}
                  photosJson={detail.photosJson}
                  reviews={detail.reviews}
                />

                <div className="p-5 sm:p-7 flex flex-col justify-between">
                  <div>
                    <h1 className="font-playfair font-bold text-[34px] sm:text-[42px] leading-[1.1] m-0">
                      {tr(detail.name)}
                    </h1>

                    <div className="flex flex-wrap items-center gap-2.5 mt-3">
                      <span className="text-[14px] font-bold text-[#202b24]">
                        ★ {detail.rating}{" "}
                        <span className="font-normal text-[#738078]">
                          ({detail.reviewCount} {d.reviewsWord})
                        </span>
                      </span>
                      {(() => {
                        const openStatus = nowClock ? getShopOpenStatus(detail.hours, nowClock) : null;
                        const openLabel = openStatus
                          ? getLocalizedOpenStatusText(openStatus, lang)
                          : null;
                        if (!openStatus || !openLabel) return null;
                        return (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full text-[11px] px-3 py-1 font-bold border ${
                              openStatus.isOpen
                                ? "bg-[#edf1e6] text-[#617947] border-[#c6d3b6]"
                                : "bg-[#fdf1ef] text-[#a73c31] border-[#efc4be]"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                openStatus.isOpen ? "bg-[#20a153]" : "bg-[#d9483b]"
                              }`}
                            />
                            {openLabel.statusWord} · {openLabel.timingNote}
                          </span>
                        );
                      })()}
                      <span className="bg-[#f4f7ef] text-[#687a4c] rounded-full text-[11px] px-3 py-1 font-bold">
                        ✦ {tr(detail.badgeTag)}
                      </span>
                      <span className="bg-[#edf1e6] text-[#617947] rounded-full text-[11px] px-3 py-1 font-bold">
                        {d.dineInOnly}
                      </span>
                    </div>

                    <p className="text-[#69766e] text-[15px] leading-[1.6] mt-3 mb-3">
                      {tr(detail.description)}
                    </p>

                    <div className="text-[13px] text-[#536058] space-y-1">
                      <div>
                        <b className="text-[#202b24]">{d.servingHours}</b> {detail.hours}
                      </div>
                      <div>
                        <b className="text-[#202b24]">{d.typicalPrice}</b> {detail.priceRange}
                      </div>
                    </div>

                    {(() => {
                      const specialDishes = detail.menuItems.filter(
                        (m) => m.isSpecial && m.isAvailable
                      );
                      if (specialDishes.length === 0 && !detail.todaysSpecial) {
                        return null;
                      }
                      return (
                        <div className="mt-3 bg-[#f8f8f1] border border-[#e7e9e2] rounded-[12px] p-3 text-[13px] space-y-2">
                          <div className="text-[#617947] font-bold">
                            🍲 {d.todaysSpecial}
                          </div>
                          {specialDishes.length > 0 ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {specialDishes.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex items-center gap-2.5 bg-white border border-[#e7e9e2] rounded-[10px] p-2 min-w-0"
                                >
                                  <img
                                    src={item.imageUrl}
                                    alt={tr(item.name)}
                                    className="w-11 h-11 rounded-[8px] object-cover border border-[#e7e9e2] shrink-0"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold text-[13px] text-[#202b24] truncate">
                                      {tr(item.name)}
                                    </div>
                                    <div className="text-[12px] text-[#738078] truncate">
                                      {tr(item.category)} ·{" "}
                                      <b className="text-[#202b24]">₹{item.price}</b>
                                    </div>
                                  </div>
                                  {renderAddControl(item.id, true)}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-[#202b24]">{tr(detail.todaysSpecial!)}</div>
                          )}
                        </div>
                      );
                    })()}
                  </div>

                  {/* Contact, Direct Call, GMB Pin & Live Directions */}
                  <div className="mt-5 pt-4 border-t border-[#e7e9e2] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[13px] space-y-0.5">
                      <div className="font-semibold text-[#202b24]">{tr(detail.address)}</div>
                      <div className="text-[12px] text-[#617947] font-semibold">
                        {detail.area} · {detail.city}
                        {liveRouteDistanceKm !== null
                          ? ` · ${liveRouteDistanceKm} km (${liveRouteDurationMin ?? "~"} min from you)`
                          : ""}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {detail.isCallOrderEnabled && (
                        <a
                          href={`tel:${detail.phone.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#617947]/30 bg-[#f4f7ef] hover:bg-[#edf1e6] text-[#617947] font-bold text-[13px] transition"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.1"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="w-4 h-4"
                            aria-hidden="true"
                          >
                            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                          </svg>
                          <span>{d.callForAdvance}</span>
                        </a>
                      )}

                      {detail.googleMapsUrl && (
                        <a
                          href={detail.googleMapsUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-4 py-2.5 rounded-full border border-[#dfe5d9] bg-white hover:border-[#617947] text-[#35423a] font-semibold text-[13px] transition"
                        >
                          GMB Location ↗
                        </a>
                      )}

                      <a
                        href={
                          viewerCoords && Number.isFinite(detail.lat) && Number.isFinite(detail.lng)
                            ? `https://www.google.com/maps/dir/?api=1&origin=${viewerCoords.lat},${viewerCoords.lng}&destination=${detail.lat},${detail.lng}&travelmode=driving`
                            : detail.googleMapsUrl ||
                              `https://www.google.com/maps/search/?api=1&query=${detail.lat},${detail.lng}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2.5 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-semibold text-[13px] transition"
                      >
                        {d.directVisitDirections}
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {/* Inner Map synced identically with Outer Map & GMB Location */}
              <div className="mt-5 rounded-[18px] border border-[#dfe5d9] overflow-hidden h-[320px] sm:h-[360px]">
                <KhanawalLiveMap
                  khanawals={[
                    {
                      ...detail,
                      distanceKm: liveRouteDistanceKm ?? detail.distanceKm,
                      travelTimeMin: liveRouteDurationMin ?? detail.travelTimeMin,
                    },
                  ]}
                  centerLat={detail.lat}
                  centerLng={detail.lng}
                  userLat={viewerCoords ? viewerCoords.lat : null}
                  userLng={viewerCoords ? viewerCoords.lng : null}
                  userAccuracy={viewerAccuracy}
                  userHeading={viewerHeading}
                  radiusKm={5}
                  isRemoteBrowse={Boolean(
                    viewerCoords &&
                      liveRouteDistanceKm !== null &&
                      liveRouteDistanceKm > 25
                  )}
                  isLiveGps={Boolean(viewerCoords)}
                  isPinnedLocation={false}
                  locationLabel={`${detail.area}, ${detail.city}`}
                  userLocationLabel={viewerCoords ? "Your live location" : null}
                  hoveredId={detail.id}
                  focusRequest={{ id: detail.id, seq: innerFocusSeq }}
                  onHover={() => {}}
                  onSelectKhanawal={() => setInnerFocusSeq((s) => s + 1)}
                  onRequestLiveLocation={() => requestViewerLocation(false)}
                  onStopLiveLocation={() => setViewerCoords(null)}
                />
              </div>
            </section>

            {/* Menu + Reviews + Sticky Advance Request Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-5 items-start">
              <div className="space-y-5">
                {/* Today's Menu */}
                <section className="bg-white border border-[#e7e9e2] rounded-[22px] p-5 sm:p-6">
                  <div className="flex justify-between items-center mb-3">
                    <div>
                      <h2 className="font-playfair font-bold text-[26px] m-0">{d.todaysMenu}</h2>
                      <p className="text-[13px] text-[#738078] m-0 mt-0.5">
                        {d.todaysMenuSub}
                      </p>
                    </div>
                  </div>

                  <div>
                    {detail.menuItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-3.5 border-t border-[#e7e9e2] py-3.5"
                        >
                          <img
                            src={item.imageUrl}
                            alt={tr(item.name)}
                            className="w-16 h-16 rounded-[12px] object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <b className="text-[15px]">{tr(item.name)}</b>
                              {item.isSpecial && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] font-bold">
                                  {d.todaysSpecial.replace(/[:ः]$/, "")}
                                </span>
                              )}
                            </div>
                            <div className="text-[13px] text-[#738078] mt-0.5">
                              {tr(item.category)} · <b className="text-[#202b24]">₹{item.price}</b>
                            </div>
                          </div>

                          {renderAddControl(item.id)}
                        </div>
                    ))}
                  </div>
                </section>

                {/* Diner Feedback, 1-5 Star Ratings & Review Videos */}
                <section className="bg-white border border-[#e7e9e2] rounded-[22px] p-5 sm:p-6">
                  <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                    <h2 className="font-playfair font-bold text-[24px] m-0">
                      {d.dinerFeedbackTitle}
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setReviewError("");
                        if (!user) {
                          openAuth("CUSTOMER", "LOGIN");
                          return;
                        }
                        setShowReviewForm((v) => !v);
                      }}
                      className="px-3.5 py-2 rounded-[10px] border border-[#c6d3b6] text-[13px] font-semibold text-[#617947] hover:bg-[#f4f7ef] cursor-pointer"
                    >
                      {showReviewForm ? d.cancel : d.shareEmojiFeedback}
                    </button>
                  </div>

                  {reviewSuccess && (
                    <div className="mb-4 p-3 rounded-[12px] bg-[#edf1e6] border border-[#c6d3b6] text-[#617947] text-[13px] font-semibold flex justify-between items-center gap-2">
                      <span>✓ {reviewSuccess}</span>
                      <button
                        type="button"
                        onClick={() => setReviewSuccess("")}
                        className="cursor-pointer font-bold"
                      >
                        ×
                      </button>
                    </div>
                  )}

                  {showReviewForm && (() => {
                    const displayRating = (hoverRating || reviewRating) as 0 | 1 | 2 | 3 | 4 | 5;
                    const activeReaction = reviewRating > 0 ? STAR_REACTIONS[reviewRating as 1 | 2 | 3 | 4 | 5] : null;
                    const barReaction = displayRating > 0 ? STAR_REACTIONS[displayRating as 1 | 2 | 3 | 4 | 5] : null;
                    const progressPct = (displayRating / 5) * 100;
                    return (
                    <form
                      onSubmit={handleReviewSubmit}
                      className="p-4 rounded-[16px] bg-[#f8f8f1] border border-[#e7e9e2] mb-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[13px] font-semibold">
                          {d.howWasMeal}
                        </div>
                        {user && (
                          <span className="text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] border border-[#c6d3b6]">
                            {user.name || user.phone}
                          </span>
                        )}
                      </div>

                      {reviewError && (
                        <div className="p-2.5 rounded-[9px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[12.5px]">
                          {reviewError}
                        </div>
                      )}

                      {/* Interactive Progress Strip (Upper Area) + 1 to 5 Star Rating + Blasting Emoji Burst */}
                      <div className="relative bg-white border border-[#e7e9e2] rounded-[12px] p-3.5 space-y-3">
                        <div className="flex items-center justify-end gap-2">
                          {displayRating > 0 && barReaction ? (
                            <span className={`text-[12px] font-bold px-2.5 py-0.5 rounded-full border transition-colors ${barReaction.pillClass}`}>
                              {d.ratingWords[displayRating - 1]}
                            </span>
                          ) : (
                            <span className="text-[11.5px] font-semibold text-[#738078] bg-[#f4f6f0] px-2.5 py-0.5 rounded-full">
                              {d.slideOrTapStars}
                            </span>
                          )}
                        </div>

                        {/* Interactive Progress Strip right above the stars */}
                        <div className="relative pt-5 pb-2">
                          {/* Blasting Emoji Particle Explosion from active reaction runner position */}
                          {blastSeed > 0 && activeReaction && (
                            <div
                              key={`blast-${blastSeed}`}
                              aria-hidden="true"
                              className="pointer-events-none absolute top-1/2 z-20"
                              style={{ left: `${Math.min(93, Math.max(8, (reviewRating / 5) * 100))}%` }}
                            >
                              <span
                                className={`animate-emoji-shockwave absolute w-12 h-12 rounded-full border-2 ${activeReaction.shockwaveClass}`}
                              />
                              {BLAST_PARTICLES.map((p, idx) => {
                                const char =
                                  activeReaction.burstEmojis[idx % activeReaction.burstEmojis.length];
                                return (
                                  <span
                                    key={idx}
                                    className={`animate-emoji-blast absolute ${activeReaction.particleSizeClass} leading-none select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.2)]`}
                                    style={
                                      {
                                        "--tx": `calc(${p.tx} * ${activeReaction.blastSpread})`,
                                        "--ty": `calc(${p.ty} * ${activeReaction.blastSpread})`,
                                        "--rot": p.rot,
                                        "--sc": p.sc,
                                        animationDelay: p.delay,
                                      } as CSSProperties
                                    }
                                  >
                                    {char}
                                  </span>
                                );
                              })}
                            </div>
                          )}

                          {/* Interactive clickable & draggable progress track */}
                          <div
                            role="slider"
                            tabIndex={0}
                            aria-label={d.rateLabel}
                            aria-valuemin={1}
                            aria-valuemax={5}
                            aria-valuenow={reviewRating || 0}
                            onKeyDown={(e) => {
                              if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                                e.preventDefault();
                                const next = Math.min(5, (reviewRating || 0) + 1) as 1 | 2 | 3 | 4 | 5;
                                triggerRatingChange(next);
                              } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                                e.preventDefault();
                                const next = Math.max(1, (reviewRating || 2) - 1) as 1 | 2 | 3 | 4 | 5;
                                triggerRatingChange(next);
                              }
                            }}
                            onPointerDown={(e) => {
                              e.currentTarget.setPointerCapture(e.pointerId);
                              setIsDraggingBar(true);
                              const star = ratingFromPointer(
                                e.clientX,
                                e.currentTarget.getBoundingClientRect()
                              );
                              setHoverRating(star);
                              triggerRatingChange(star);
                            }}
                            onPointerMove={(e) => {
                              const star = ratingFromPointer(
                                e.clientX,
                                e.currentTarget.getBoundingClientRect()
                              );
                              setHoverRating(star);
                              if (isDraggingBar && star !== reviewRating) {
                                triggerRatingChange(star);
                              }
                            }}
                            onPointerUp={() => {
                              setIsDraggingBar(false);
                              setHoverRating(0);
                            }}
                            onPointerCancel={() => {
                              setIsDraggingBar(false);
                              setHoverRating(0);
                            }}
                            onPointerLeave={() => {
                              if (!isDraggingBar) setHoverRating(0);
                            }}
                            className="relative h-3.5 w-full rounded-full bg-[#edf1e7] border border-[#dce3d4] cursor-pointer select-none touch-none shadow-inner"
                          >
                            {/* Animated gradient progress fill */}
                            <div
                              className={`relative h-full rounded-full overflow-hidden transition-all duration-300 ease-out bg-gradient-to-r ${
                                barReaction ? barReaction.barClass : "from-[#cbd5c4] to-[#cbd5c4]"
                              }`}
                              style={{ width: `${progressPct}%` }}
                            >
                              {displayRating > 0 && (
                                <span className="animate-progress-sheen absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/45 to-transparent" />
                              )}
                            </div>

                            {/* 5 Step segment markers */}
                            <div className="pointer-events-none absolute inset-0 grid grid-cols-5 items-center">
                              {[1, 2, 3, 4, 5].map((step) => (
                                <div key={step} className="flex justify-end pr-2">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                                      displayRating >= step ? "bg-white/75" : "bg-[#c6cfc0]"
                                    }`}
                                  />
                                </div>
                              ))}
                            </div>

                            {/* Moving Emoji Runner on the Progress Tip (grows per reaction 1★ -> 5★ medium-big) */}
                            {reviewRating > 0 && activeReaction && (
                              <div
                                key={`runner-${blastSeed}`}
                                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-300 ease-out z-10"
                                style={{ left: `${Math.min(93, Math.max(8, (displayRating / 5) * 100))}%` }}
                              >
                                <span
                                  className={`animate-emoji-hero inline-flex items-center justify-center rounded-full bg-white border-2 shadow-[0_6px_18px_rgba(32,43,36,0.24)] leading-none transition-all duration-300 ${activeReaction.runnerSizeClass}`}
                                  role="img"
                                  aria-hidden="true"
                                >
                                  {activeReaction.emoji}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* 1 to 5 Star Interactive Buttons */}
                        <div className="grid grid-cols-5 gap-2">
                          {([1, 2, 3, 4, 5] as const).map((star) => {
                            const active = displayRating >= star;
                            const isPicked = reviewRating === star;
                            return (
                              <button
                                key={star}
                                type="button"
                                onMouseEnter={() => setHoverRating(star)}
                                onMouseLeave={() => setHoverRating(0)}
                                onClick={() => triggerRatingChange(star)}
                                className={`py-2 px-2 rounded-[10px] border text-[14px] font-bold cursor-pointer transition-all duration-150 flex items-center justify-center gap-1 active:scale-95 ${
                                  isPicked
                                    ? "border-[#617947] bg-[#edf1e6] text-[#617947] ring-1 ring-[#617947] shadow-[0_4px_12px_rgba(97,121,71,0.14)] -translate-y-0.5"
                                    : active
                                    ? "border-[#f0cf7d] bg-[#fff9e9] text-[#b57a09]"
                                    : "border-[#e7e9e2] bg-white text-[#738078] hover:border-[#617947] hover:bg-[#f4f7ef]"
                                }`}
                              >
                                <span
                                  className={`transition-transform duration-150 ${
                                    active ? "text-[#e59d12] scale-110" : "text-[#b6bdb7]"
                                  }`}
                                >
                                  ★
                                </span>
                                <span>{star}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {!user?.name && (
                        <input
                          value={reviewerName}
                          onChange={(e) => setReviewerName(e.target.value)}
                          placeholder={d.yourNamePlaceholder}
                          className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                        />
                      )}

                      <textarea
                        required
                        rows={2}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder={d.reviewPlaceholder}
                        className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                      />
                      <input
                        value={reviewVideoUrl}
                        onChange={(e) => setReviewVideoUrl(e.target.value)}
                        placeholder={d.reviewVideoPlaceholder}
                        className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                      />
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="bg-[#617947] text-white rounded-[9px] px-4 py-2 text-[13px] font-bold cursor-pointer disabled:opacity-60"
                      >
                        {submittingReview ? d.posting : d.submitFeedback}
                      </button>
                    </form>
                    );
                  })()}

                  <div className="space-y-3">
                    {detail.reviews.length === 0 ? (
                      <p className="text-[14px] text-[#738078]">
                        {d.noReviewsYet}
                      </p>
                    ) : (
                      detail.reviews.map((rev) => {
                        let tags: string[] = [];
                        try {
                          tags = JSON.parse(rev.tagsJson || "[]");
                        } catch {
                          tags = [];
                        }
                        const emoji =
                          rev.emojiSentiment === "VERY_GOOD"
                            ? "🤩"
                            : rev.emojiSentiment === "GOOD"
                              ? "🙂"
                              : "😞";
                        const filledStars = Math.min(5, Math.max(1, Math.round(rev.rating || 5)));
                        return (
                          <div
                            key={rev.id}
                            className="p-4 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9]"
                          >
                            <div className="flex flex-wrap justify-between items-center gap-2 text-[14px]">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <b>
                                  {emoji} {rev.authorName}
                                </b>
                                {rev.isVerifiedDineIn && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] font-bold">
                                    {d.verifiedDineIn}
                                  </span>
                                )}
                                {rev.createdAt && (
                                  <span className="text-[11px] text-[#738078]">
                                    ·{" "}
                                    {new Date(rev.createdAt).toLocaleDateString("en-IN", {
                                      day: "numeric",
                                      month: "short",
                                      year: "numeric",
                                    })}
                                  </span>
                                )}
                              </div>
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#fef7e6] border border-[#f3d99b] text-[#9b6a09] text-[12px] font-bold">
                                <span>{"★".repeat(filledStars)}{"☆".repeat(5 - filledStars)}</span>
                                <span>{rev.rating}/5</span>
                              </div>
                            </div>
                            <p className="text-[13.5px] text-[#35423a] mt-2 mb-2 leading-[1.5]">{tr(rev.comment)}</p>
                            {rev.videoUrl && (
                              <SmartVideoPlayer
                                src={rev.videoUrl}
                                title={`Review video by ${rev.authorName}`}
                                className="w-full h-[220px] sm:h-[260px] rounded-[12px] overflow-hidden mb-2"
                              />
                            )}
                            {tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="text-[10px] px-2 py-0.5 rounded-full bg-[#f4f7ef] text-[#687a4c] font-semibold"
                                  >
                                    {tr(tag)}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              </div>

              {/* Sticky Right Column: Advance Dine-In Request Card */}
              <aside className="bg-white border border-[#e7e9e2] rounded-[22px] p-5 sm:p-6 shadow-[0_16px_45px_#25382a12] lg:sticky lg:top-24 space-y-4">
                <div>
                  <div className="text-[#617947] text-[11px] font-bold tracking-[1.6px] uppercase">
                    {d.optionalAdvanceRequest}
                  </div>
                  <h2 className="font-playfair font-bold text-[24px] m-0 mt-1">
                    {d.orderForArrival}
                  </h2>
                </div>

                <div className="p-3 bg-[#f4f7ef] rounded-[11px] text-[#627266] text-[13px] leading-[1.5]">
                  {d.advanceNotice}
                </div>

                <div>
                  <label className="block text-[13px] font-semibold mb-1.5">
                    {d.whenArrive}
                  </label>
                  <select
                    value={arrivalWindow}
                    onChange={(e) => setArrivalWindow(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white outline-[#b3c4a0] text-[14px]"
                  >
                    <option value="In 30 minutes">{d.arrivalOptions[0]}</option>
                    <option value="In 45 minutes">{d.arrivalOptions[1]}</option>
                    <option value="In 1 hour">{d.arrivalOptions[2]}</option>
                    <option value="Choose a time with vendor">{d.arrivalOptions[3]}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[13px] font-semibold mb-1.5">
                    {d.customizationLabel}
                  </label>
                  <input
                    value={customizationNote}
                    onChange={(e) => setCustomizationNote(e.target.value)}
                    placeholder={d.customizationPlaceholder}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0] text-[14px]"
                  />
                </div>

                <div className="border-t border-[#e7e9e2] pt-3 space-y-1.5 text-[13px]">
                  {totalItems === 0 ? (
                    <div className="text-[#738078]">{d.noDishesSelected}</div>
                  ) : (
                    detail.menuItems
                      .filter((m) => (basket[m.id] || 0) > 0)
                      .map((m) => (
                        <div key={m.id} className="flex justify-between">
                          <span>
                            {basket[m.id]} × {tr(m.name)}
                          </span>
                          <b>₹{basket[m.id] * m.price}</b>
                        </div>
                      ))
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#e7e9e2] font-bold text-[15px]">
                    <span>{d.estimatedTotal}</span>
                    <span>₹{totalAmount}</span>
                  </div>
                </div>

                {orderError && (
                  <div className="p-2.5 rounded-[10px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
                    {orderError}
                  </div>
                )}

                {orderSuccessMsg && (
                  <div className="p-2.5 rounded-[10px] bg-[#edf1e6] border border-[#c6d3b6] text-[#617947] text-[13px] font-semibold">
                    ✓ {orderSuccessMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submittingOrder}
                  onClick={() => submitAdvanceOrder()}
                  className="w-full bg-[#617947] text-white rounded-[11px] px-4 py-3 font-bold text-[14px] cursor-pointer disabled:opacity-60"
                >
                  {submittingOrder
                    ? d.sendingRequest
                    : user
                      ? user.phoneVerified
                        ? d.requestOrderNoCharge
                        : "Verify Mobile OTP & Place Order →"
                      : d.loginAndRequest}
                </button>

                {myKitchenOrders.length > 0 && (
                  <div className="border-t border-[#e7e9e2] pt-3 space-y-2">
                    <div className="flex items-center justify-between text-[12px]">
                      <b className="text-[#202b24]">Your Recent Orders Here</b>
                      <Link href="/orders" className="text-[#617947] font-bold hover:underline">
                        View All →
                      </Link>
                    </div>
                    {myKitchenOrders.slice(0, 2).map((o) => (
                      <div
                        key={o.id}
                        className="p-2.5 rounded-[10px] bg-[#fbfcf9] border border-[#e7e9e2] text-[12px] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">
                            {o.orderCode} · ₹{o.totalAmount}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] text-[10.5px] font-bold">
                            {o.status}
                          </span>
                        </div>
                        <div className="flex gap-2">
                          {o.status === "ACCEPTED" && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/api/orders/${o.id}/pay`, { method: "POST" });
                                  showToast.success(`Payment confirmed for order ${o.orderCode}!`);
                                  await loadMyOrders();
                                } catch (err: unknown) {
                                  showToast.error(
                                    err instanceof Error ? err.message : "Payment confirmation failed."
                                  );
                                }
                              }}
                              className="flex-1 py-1 rounded-[8px] bg-[#617947] text-white font-bold text-[11.5px] cursor-pointer"
                            >
                              Pay ₹{o.totalAmount}
                            </button>
                          )}
                          {["PENDING_VENDOR", "ACCEPTED", "PAID"].includes(o.status) && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await apiFetch(`/api/orders/${o.id}/cancel`, {
                                    method: "POST",
                                    body: JSON.stringify({ reason: "Cancelled by customer" }),
                                  });
                                  showToast.info(`Order ${o.orderCode} cancelled.`);
                                  await loadMyOrders();
                                } catch (err: unknown) {
                                  showToast.error(
                                    err instanceof Error ? err.message : "Could not cancel order."
                                  );
                                }
                              }}
                              className="px-2.5 py-1 rounded-[8px] border border-[#e7b9b2] text-[#b9493f] font-bold text-[11.5px] cursor-pointer bg-white"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="text-center text-[12px] text-[#738078]">
                  {d.directVisitNote}
                </div>
              </aside>
            </div>
          </div>
        )}
      </main>

      <LoginModal
        open={loginOpen}
        lang={lang}
        defaultRole={authRole}
        defaultMode={authMode}
        lockRole={true}
        initialPhone={user?.phone}
        forceVerifyMobile={forceVerifyMobileModal}
        onClose={() => {
          setLoginOpen(false);
          setPendingCheckoutAutoSubmit(false);
          setForceVerifyMobileModal(false);
        }}
        onVerified={(verifiedUser) => {
          setUser(verifiedUser);
          setLoginOpen(false);
          setForceVerifyMobileModal(false);
          if (
            pendingCheckoutAutoSubmit &&
            (process.env.NEXT_PUBLIC_ENABLE_OTP !== "true" || verifiedUser.phoneVerified) &&
            totalItems > 0
          ) {
            setPendingCheckoutAutoSubmit(false);
            setTimeout(() => {
              submitAdvanceOrder(verifiedUser);
            }, 50);
          }
        }}
      />
    </div>
  );
}

export default function KhanawalProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#fbfcf9] flex items-center justify-center text-[#738078]">
          Loading Khanaval page...
        </div>
      }
    >
      <KhanawalProfileContent />
    </Suspense>
  );
}

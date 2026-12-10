"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import Header from "@/components/Header";
import KitchenMediaCarousel from "@/components/KitchenMediaCarousel";
import LoginModal, { AuthMode, AuthRole } from "@/components/LoginModal";
import { apiFetch, clearStoredAuth, getStoredToken } from "@/lib/api";
import { usePersistedLang } from "@/lib/i18n";
import { DETAIL_I18N, localizeKindLabel } from "@/lib/khanawalI18n";
import { useAutoTranslate } from "@/lib/useAutoTranslate";
import { Khanawal, Order, User } from "@/lib/types";

const STAR_REACTIONS: Record<
  1 | 2 | 3 | 4 | 5,
  {
    emoji: string;
    sentiment: "BAD" | "GOOD" | "VERY_GOOD";
    boxClass: string;
    badgeClass: string;
  }
> = {
  1: {
    emoji: "😞",
    sentiment: "BAD",
    boxClass: "border-[#f3c5c0] bg-[#fff5f4] text-[#9b2f25]",
    badgeClass: "bg-[#fde8e6] text-[#9b2f25]",
  },
  2: {
    emoji: "😕",
    sentiment: "BAD",
    boxClass: "border-[#f5d5a7] bg-[#fff9ef] text-[#9c5a11]",
    badgeClass: "bg-[#fef0d9] text-[#9c5a11]",
  },
  3: {
    emoji: "🙂",
    sentiment: "GOOD",
    boxClass: "border-[#cfe3c8] bg-[#f4faf1] text-[#2f6841]",
    badgeClass: "bg-[#e6f3e1] text-[#2f6841]",
  },
  4: {
    emoji: "😊",
    sentiment: "GOOD",
    boxClass: "border-[#a9d5b2] bg-[#edf8ee] text-[#24603a]",
    badgeClass: "bg-[#daf0de] text-[#24603a]",
  },
  5: {
    emoji: "🤩",
    sentiment: "VERY_GOOD",
    boxClass: "border-[#286647] bg-[#e8f4ea] text-[#1f5639]",
    badgeClass: "bg-[#286647] text-white",
  },
};

function KhanawalProfileContent() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug;

  const [lang, setLang] = usePersistedLang("en");
  const [user, setUser] = useState<User | null>(null);
  const [detail, setDetail] = useState<Khanawal | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [basket, setBasket] = useState<Record<string, number>>({});
  const [arrivalWindow, setArrivalWindow] = useState("In 30 minutes");
  const [customizationNote, setCustomizationNote] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [orderSuccessMsg, setOrderSuccessMsg] = useState("");

  // Review form
  const [showReviewForm, setShowReviewForm] = useState(false);
  const [reviewRating, setReviewRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [reviewerName, setReviewerName] = useState("");
  const [emojiSentiment, setEmojiSentiment] = useState<"BAD" | "GOOD" | "VERY_GOOD">("VERY_GOOD");
  const [reviewComment, setReviewComment] = useState("");
  const [reviewTags, setReviewTags] = useState("Homely, Fresh");
  const [reviewVideoUrl, setReviewVideoUrl] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState("");
  const [reviewError, setReviewError] = useState("");

  // Modals
  const [loginOpen, setLoginOpen] = useState(false);
  const [authRole, setAuthRole] = useState<AuthRole>("CUSTOMER");
  const [authMode, setAuthMode] = useState<AuthMode>("LOGIN");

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
    setShowReviewForm(Boolean(user));
  }, [user]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail, user?.id]);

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

  const totalItems = Object.values(basket).reduce((a, b) => a + b, 0);
  const totalAmount =
    detail?.menuItems.reduce((sum, item) => sum + (basket[item.id] || 0) * item.price, 0) || 0;

  async function submitAdvanceOrder() {
    if (!detail) return;
    if (totalItems === 0) {
      setOrderError("Please add at least one menu item from Today’s menu.");
      return;
    }
    if (!user) {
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
      setOrderSuccessMsg(
        `Request ${res.order.orderCode} sent to ${detail.name}!`
      );
      setBasket({});
    } catch (err: unknown) {
      setOrderError(err instanceof Error ? err.message : "Could not send request.");
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!detail || !reviewComment.trim()) return;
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
          tags: reviewTags
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          videoUrl: reviewVideoUrl.trim() || undefined,
        }),
      });
      setReviewComment("");
      setReviewerName("");
      setReviewVideoUrl("");
      setReviewRating(5);
      setEmojiSentiment("VERY_GOOD");
      setShowReviewForm(Boolean(user));
      setReviewSuccess(d.reviewPostedToast);
      await loadDetail();
    } catch (err: unknown) {
      setReviewError(err instanceof Error ? err.message : "Could not post review.");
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
            className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#286647] hover:underline"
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
              className="inline-block bg-[#286647] text-white px-5 py-2.5 rounded-[11px] font-bold text-[13px]"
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
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span className="text-[#286647] text-[12px] font-bold tracking-[1.6px] uppercase">
                        {tr(detail.area)} · {detail.distanceKm} {d.kmAway} ({detail.travelTimeMin} {d.minUnit})
                      </span>
                    </div>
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
                      <span className="bg-[#f2f5ec] text-[#687a4c] rounded-full text-[11px] px-3 py-1 font-bold">
                        ✦ {tr(detail.badgeTag)}
                      </span>
                      <span className="bg-[#e8f1e7] text-[#286647] rounded-full text-[11px] px-3 py-1 font-bold">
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

                    {detail.todaysSpecial && (
                      <div className="mt-3 bg-[#f8f8f1] border border-[#e7e9e2] rounded-[12px] px-3.5 py-2.5 text-[13px]">
                        <span className="text-[#286647] font-bold">🍲 {d.todaysSpecial}</span>{" "}
                        {tr(detail.todaysSpecial)}
                      </div>
                    )}
                  </div>

                  {/* Contact, Direct Call & OTP-gated full address */}
                  <div className="mt-5 pt-4 border-t border-[#e7e9e2] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-[13px]">
                      <div className="font-semibold text-[#202b24]">{tr(detail.address)}</div>
                      <a
                        href={`tel:${detail.phone.replace(/\s+/g, "")}`}
                        className="inline-flex items-center gap-1.5 text-[#286647] font-semibold mt-1 hover:underline"
                      >
                        📞 {detail.phone}
                      </a>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {detail.isCallOrderEnabled && (
                        <a
                          href={`tel:${detail.phone.replace(/\s+/g, "")}`}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[#286647]/30 bg-[#f0f6ed] hover:bg-[#e3efe0] text-[#286647] font-bold text-[13px] transition"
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

                      <a
                        href={
                          detail.googleMapsUrl ||
                          `https://maps.google.com/?q=${encodeURIComponent(`${detail.name} ${detail.area}`)}`
                        }
                        target="_blank"
                        rel="noreferrer"
                        className="px-4 py-2.5 rounded-full bg-[#286647] hover:bg-[#20553a] text-white font-semibold text-[13px] transition"
                      >
                        {d.directVisitDirections}
                      </a>
                    </div>
                  </div>
                </div>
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
                    {detail.menuItems.map((item) => {
                      const qty = basket[item.id] || 0;
                      return (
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
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#e8f1e7] text-[#286647] font-bold">
                                  {d.todaysSpecial.replace(/[:ः]$/, "")}
                                </span>
                              )}
                            </div>
                            <div className="text-[13px] text-[#738078] mt-0.5">
                              {tr(item.category)} · <b className="text-[#202b24]">₹{item.price}</b>
                            </div>
                          </div>

                          {qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => adjustQty(item.id, 1)}
                              className="border border-[#b7cfb8] bg-white text-[#286647] rounded-[9px] px-4 py-2 font-bold text-[13px] cursor-pointer hover:bg-[#f0f6ed]"
                            >
                              {d.addBtn}
                            </button>
                          ) : (
                            <div className="inline-flex items-center gap-2.5 bg-[#286647] text-white rounded-[9px] px-2.5 py-1.5 text-[13px] font-bold">
                              <button
                                type="button"
                                onClick={() => adjustQty(item.id, -1)}
                                className="px-1.5 cursor-pointer"
                              >
                                −
                              </button>
                              <span>{qty}</span>
                              <button
                                type="button"
                                onClick={() => adjustQty(item.id, 1)}
                                className="px-1.5 cursor-pointer"
                              >
                                +
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Diner Feedback, 1-5 Star Ratings & Review Videos */}
                <section className="bg-white border border-[#e7e9e2] rounded-[22px] p-5 sm:p-6">
                  <div className="flex items-center justify-between flex-wrap gap-3 mb-4">
                    <div>
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <h2 className="font-playfair font-bold text-[24px] m-0">
                          {d.dinerFeedbackTitle}
                        </h2>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fef7e6] border border-[#f3d99b] text-[#9b6a09] text-[12px] font-bold">
                          ★ {detail.rating} / 5 ({detail.reviews.length})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5 text-[12px] text-[#536058] mt-1.5">
                        {[5, 4, 3, 2, 1].map((star) => (
                          <span
                            key={star}
                            className="px-2 py-0.5 rounded-full bg-[#f6f8f4] border border-[#e5eae0] font-semibold"
                          >
                            {star}★: {detail.starCounts?.[String(star)] ?? detail.reviews.filter((r) => Math.round(r.rating) === star).length}
                          </span>
                        ))}
                        {detail.emojiCounts && (
                          <>
                            <span>·</span>
                            <span>{d.veryGood}: {detail.emojiCounts.VERY_GOOD}</span>
                            <span>{d.good}: {detail.emojiCounts.GOOD}</span>
                            <span>{d.bad}: {detail.emojiCounts.BAD}</span>
                          </>
                        )}
                      </div>
                    </div>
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
                      className="px-3.5 py-2 rounded-[10px] border border-[#b7cfb8] text-[13px] font-semibold text-[#286647] hover:bg-[#f0f6ed] cursor-pointer"
                    >
                      {showReviewForm ? d.cancel : d.shareEmojiFeedback}
                    </button>
                  </div>

                  {reviewSuccess && (
                    <div className="mb-4 p-3 rounded-[12px] bg-[#e8f1e7] border border-[#a8c4aa] text-[#286647] text-[13px] font-semibold flex justify-between items-center gap-2">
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
                    const activeReaction = STAR_REACTIONS[reviewRating];
                    const sentimentLabel = (
                      activeReaction.sentiment === "VERY_GOOD"
                        ? d.veryGood
                        : activeReaction.sentiment === "GOOD"
                        ? d.good
                        : d.bad
                    ).replace(/^\S+\s*/, "");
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
                          <span className="text-[11.5px] font-semibold px-2.5 py-0.5 rounded-full bg-[#e8f1e7] text-[#286647] border border-[#cde0cb]">
                            {user.name || user.phone}
                          </span>
                        )}
                      </div>

                      {reviewError && (
                        <div className="p-2.5 rounded-[9px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[12.5px]">
                          {reviewError}
                        </div>
                      )}

                      {/* 1 to 5 Star Interactive Rating Picker + Auto-Matched Emoji Card */}
                      <div className="bg-white border border-[#e7e9e2] rounded-[12px] p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12.5px] font-bold text-[#202b24]">
                            {d.rateLabel}
                          </span>
                          <span className="text-[12.5px] font-bold text-[#9b6a09] bg-[#fef7e6] px-2.5 py-0.5 rounded-full">
                            {d.ratingWords[reviewRating - 1]}
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-2">
                          {([1, 2, 3, 4, 5] as const).map((star) => {
                            const selected = reviewRating >= star;
                            return (
                              <button
                                key={star}
                                type="button"
                                onClick={() => {
                                  setReviewRating(star);
                                  setEmojiSentiment(STAR_REACTIONS[star].sentiment);
                                }}
                                className={`py-2 px-2 rounded-[10px] border text-[14px] font-bold cursor-pointer transition flex items-center justify-center gap-1 ${
                                  reviewRating === star
                                    ? "border-[#286647] bg-[#e8f1e7] text-[#286647] ring-1 ring-[#286647]"
                                    : selected
                                    ? "border-[#f0cf7d] bg-[#fff9e9] text-[#b57a09]"
                                    : "border-[#e7e9e2] bg-white text-[#738078] hover:border-[#286647]"
                                }`}
                              >
                                <span className={selected ? "text-[#e59d12]" : "text-[#b6bdb7]"}>★</span>
                                <span>{star}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Opened Emoji Card synced to the selected star */}
                        <div
                          key={reviewRating}
                          className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-[11px] border transition-all duration-200 ${activeReaction.boxClass}`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="text-[28px] leading-none shrink-0" role="img" aria-label={sentimentLabel}>
                              {activeReaction.emoji}
                            </span>
                            <div className="min-w-0">
                              <div className="text-[13.5px] font-bold leading-tight truncate">
                                {d.ratingWords[reviewRating - 1]}
                              </div>
                              <div className="text-[11.5px] opacity-85 tracking-wide">
                                {"★".repeat(reviewRating)}
                                {"☆".repeat(5 - reviewRating)}
                              </div>
                            </div>
                          </div>
                          <span className={`shrink-0 text-[12px] font-bold px-2.5 py-1 rounded-full ${activeReaction.badgeClass}`}>
                            {sentimentLabel}
                          </span>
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
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          value={reviewTags}
                          onChange={(e) => setReviewTags(e.target.value)}
                          placeholder={d.reviewTagsPlaceholder}
                          className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[12px]"
                        />
                        <input
                          value={reviewVideoUrl}
                          onChange={(e) => setReviewVideoUrl(e.target.value)}
                          placeholder={d.reviewVideoPlaceholder}
                          className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[12px]"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="bg-[#286647] text-white rounded-[9px] px-4 py-2 text-[13px] font-bold cursor-pointer disabled:opacity-60"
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
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#e8f1e7] text-[#286647] font-bold">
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
                              <video
                                src={rev.videoUrl}
                                controls
                                className="w-full max-h-[240px] rounded-[12px] bg-black mb-2"
                              />
                            )}
                            {tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="text-[10px] px-2 py-0.5 rounded-full bg-[#f2f5ec] text-[#687a4c] font-semibold"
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
                  <div className="text-[#286647] text-[11px] font-bold tracking-[1.6px] uppercase">
                    {d.optionalAdvanceRequest}
                  </div>
                  <h2 className="font-playfair font-bold text-[24px] m-0 mt-1">
                    {d.orderForArrival}
                  </h2>
                </div>

                <div className="p-3 bg-[#f3f6ee] rounded-[11px] text-[#627266] text-[13px] leading-[1.5]">
                  {d.advanceNotice}
                </div>

                <div>
                  <label className="block text-[13px] font-semibold mb-1.5">
                    {d.whenArrive}
                  </label>
                  <select
                    value={arrivalWindow}
                    onChange={(e) => setArrivalWindow(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white outline-[#9fc2a1] text-[14px]"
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
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1] text-[14px]"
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
                  <div className="p-2.5 rounded-[10px] bg-[#e8f1e7] border border-[#a8c4aa] text-[#286647] text-[13px] font-semibold">
                    ✓ {orderSuccessMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={submittingOrder}
                  onClick={submitAdvanceOrder}
                  className="w-full bg-[#286647] text-white rounded-[11px] px-4 py-3 font-bold text-[14px] cursor-pointer disabled:opacity-60"
                >
                  {submittingOrder
                    ? d.sendingRequest
                    : user
                      ? d.requestOrderNoCharge
                      : d.loginAndRequest}
                </button>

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
        onClose={() => setLoginOpen(false)}
        onVerified={(verifiedUser) => {
          setUser(verifiedUser);
          setLoginOpen(false);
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

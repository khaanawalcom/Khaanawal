"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import { AuthPanel } from "@/components/LoginModal";
import { apiFetch, clearStoredAuth, getStoredToken } from "@/lib/api";
import { showToast } from "@/components/Toaster";
import { usePersistedLang } from "@/lib/i18n";
import { compressImageToDataUrl } from "@/lib/imageUpload";
import { AdCampaign, CityItem, Khanawal, Order, PromoCodeItem, Review, User } from "@/lib/types";

const CAROUSEL_PRESET_IMAGES = [
  { label: "Marathi Thali", url: "/images/carousel-marathi-thali.jpg" },
  { label: "Veg Thali", url: "/images/carousel-veg-thali.jpg" },
  { label: "Gavran Thali", url: "/images/carousel-gavran-thali.jpg" },
  { label: "Hero Platter", url: "/images/thali-hero.jpg" },
];

interface SlideFormState {
  badge: string;
  headline: string;
  line2: string;
  subtext: string;
  imageUrl: string;
  isCutout: boolean;
  ctaLabel: string;
  ctaType: string;
  khanawalId: string;
  mealType: string;
  city: string;
  sortOrder: string;
  isActive: boolean;
  translations: {
    mr: { badge: string; headline: string; line2: string; subtext: string; ctaLabel: string };
    hi: { badge: string; headline: string; line2: string; subtext: string; ctaLabel: string };
  };
}

const EMPTY_LANG_COPY = { badge: "", headline: "", line2: "", subtext: "", ctaLabel: "" };

const EMPTY_SLIDE_FORM: SlideFormState = {
  badge: "Featured Kitchen",
  headline: "",
  line2: "",
  subtext: "",
  imageUrl: "/images/carousel-veg-thali.jpg",
  isCutout: true,
  ctaLabel: "Visit Khaanawal",
  ctaType: "KHANAWAL",
  khanawalId: "",
  mealType: "all",
  city: "All",
  sortOrder: "",
  isActive: true,
  translations: { mr: { ...EMPTY_LANG_COPY }, hi: { ...EMPTY_LANG_COPY } },
};

interface NotificationConfigItem {
  id: string;
  eventType: string;
  enabled: boolean;
  allowWhatsapp: boolean;
  allowSmsFallback: boolean;
  whatsappContentSid?: string | null;
  dltTemplateId?: string | null;
  smsBodyTemplate: string;
}

interface NotificationLogItem {
  id: string;
  jobId?: string | null;
  orderId?: string | null;
  twilioMessageSid?: string | null;
  eventType: string;
  channel: string;
  recipientMasked: string;
  templateKey?: string | null;
  status: string;
  errorCode?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}

interface NotificationJobItem {
  id: string;
  idempotencyKey: string;
  orderId?: string | null;
  eventType: string;
  channel: string;
  status: string;
  attempts: number;
  lastError?: string | null;
  scheduledFor: string;
}

interface AdminNotificationsPayload {
  metrics: {
    verifyConfigured: boolean;
    whatsappConfigured: boolean;
    smsConfigured: boolean;
    totalOtpSends: number;
    totalOtpVerified: number;
    totalOtpAttemptsFailed: number;
    lockedOtpCount: number;
    ordersTotal: number;
    ordersCancelled: number;
    jobsSent: number;
    jobsPending: number;
    jobsFailed: number;
    logsDelivered: number;
    logsFailed: number;
  };
  configs: NotificationConfigItem[];
  logs: NotificationLogItem[];
  jobs: NotificationJobItem[];
}

interface AuditEntry {
  id: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  detailsJson: string;
  createdAt: string;
}

interface AdminOverview {
  pilotMeasures: {
    applicationsReviewed: number;
    pendingApplications: number;
    vendorsLive: number;
    totalOrders: number;
    paidOrders: number;
    servedOrders: number;
    avgRating: number;
    totalVendorFeesReceived?: number;
    totalVendorFeesPending?: number;
  };
  khanawals: Khanawal[];
  orders: (Order & { khanawal?: { name: string; city?: string } })[];
  reviews: (Review & { khanawal: { id: string; name: string; area: string; status: string } })[];
  auditLogs: AuditEntry[];
  cities: CityItem[];
  ads: AdCampaign[];
}

export default function AdminDashboardPage() {
  const [lang, setLang] = usePersistedLang("en");
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [previewDoc, setPreviewDoc] = useState<{ title: string; name: string; url: string } | null>(null);
  const [deleteVendorTarget, setDeleteVendorTarget] = useState<Khanawal | null>(null);
  const [deleteVendorOwner, setDeleteVendorOwner] = useState(false);
  const [deletingVendor, setDeletingVendor] = useState(false);
  const [toast, setToastBanner] = useState("");
  const setToast = useCallback((msg: string) => {
    setToastBanner(msg);
    if (!msg) return;
    if (/^(failed|could not|error|invalid|cannot)/i.test(msg.trim())) {
      showToast.error(msg);
    } else {
      showToast.success(msg);
    }
  }, []);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [tagInputs, setTagInputs] = useState<Record<string, string>>({});
  const [adminTab, setAdminTab] = useState<"applications" | "orders" | "promos" | "cities" | "carousel" | "reviews" | "notifications" | "audit">("applications");
  const [promoCodes, setPromoCodes] = useState<PromoCodeItem[]>([]);
  const [promoCodeInput, setPromoCodeInput] = useState("");
  const [promoRecipientLabel, setPromoRecipientLabel] = useState("");
  const [promoRecipientPhone, setPromoRecipientPhone] = useState("");
  const [promoMaxUses, setPromoMaxUses] = useState("1");
  const [promoExpiryDays, setPromoExpiryDays] = useState("30");
  const [savingPromo, setSavingPromo] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [notifyData, setNotifyData] = useState<AdminNotificationsPayload | null>(null);
  const [configDrafts, setConfigDrafts] = useState<Record<string, NotificationConfigItem>>({});
  const [savingConfigKey, setSavingConfigKey] = useState<string | null>(null);
  const [vendorFilter, setVendorFilter] = useState<"ALL" | "PAYMENT_PENDING" | "FEE_PAID" | "PENDING_REVIEW" | "LIVE" | "CLOSED">("ALL");
  const [adminOrderFilter, setAdminOrderFilter] = useState<"ALL" | "PAID" | "PENDING">("ALL");
  const [adminSearch, setAdminSearch] = useState("");
  const [adminCityFilter, setAdminCityFilter] = useState("ALL");
  const [adminKindFilter, setAdminKindFilter] = useState<"all" | "veg" | "nonveg" | "both">("all");
  const [cycles, setCycles] = useState<Record<string, string>>({});

  // Popular Cities Admin CRUD state
  const [newCityName, setNewCityName] = useState("");
  const [newCityArea, setNewCityArea] = useState("");
  const [newCityLat, setNewCityLat] = useState("");
  const [newCityLng, setNewCityLng] = useState("");
  const [editingCityId, setEditingCityId] = useState<string | null>(null);
  const [editCityForm, setEditCityForm] = useState<{
    name: string;
    defaultArea: string;
    lat: string;
    lng: string;
    sortOrder: string;
    isActive: boolean;
  }>({ name: "", defaultArea: "", lat: "", lng: "", sortOrder: "0", isActive: true });
  const [savingCity, setSavingCity] = useState(false);

  // Carousel Slides Admin CRUD state
  const [newSlide, setNewSlide] = useState<SlideFormState>(EMPTY_SLIDE_FORM);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [editSlide, setEditSlide] = useState<SlideFormState>(EMPTY_SLIDE_FORM);
  const [savingSlide, setSavingSlide] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setNowMs(Date.now()));
    const id = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (getStoredToken()) {
      apiFetch<{ user: User }>("/api/auth/me")
        .then((res) => setUser(res.user))
        .catch(() => clearStoredAuth())
        .finally(() => setAuthChecked(true));
    } else {
      queueMicrotask(() => setAuthChecked(true));
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    await Promise.resolve();
    setLoading(true);
    setLoadError("");
    try {
      const enableOtpAdmin = process.env.NEXT_PUBLIC_ENABLE_OTP === "true";
      const [res, notifyRes, promoRes] = await Promise.all([
        apiFetch<AdminOverview>("/api/admin/overview"),
        enableOtpAdmin
          ? apiFetch<AdminNotificationsPayload>("/api/notifications/admin").catch(() => null)
          : Promise.resolve(null),
        apiFetch<{ promoCodes: PromoCodeItem[] }>("/api/admin/promos").catch(() => null),
      ]);
      setData(res);
      if (promoRes) setPromoCodes(promoRes.promoCodes || []);
      if (notifyRes) {
        setNotifyData(notifyRes);
        const draftMap: Record<string, NotificationConfigItem> = {};
        for (const c of notifyRes.configs) draftMap[c.eventType] = c;
        setConfigDrafts(draftMap);
      }
    } catch (err: unknown) {
      setLoadError(
        err instanceof Error ? err.message : "Could not load Admin overview."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  async function saveNotificationConfig(eventType: string) {
    const draft = configDrafts[eventType];
    if (!draft) return;
    setSavingConfigKey(eventType);
    try {
      await apiFetch(`/api/notifications/admin/config/${eventType}`, {
        method: "PATCH",
        body: JSON.stringify({
          enabled: draft.enabled,
          allowWhatsapp: draft.allowWhatsapp,
          allowSmsFallback: draft.allowSmsFallback,
          whatsappContentSid: draft.whatsappContentSid || "",
          dltTemplateId: draft.dltTemplateId || "",
          smsBodyTemplate: draft.smsBodyTemplate,
        }),
      });
      setToast(`Saved notification template & channels for ${eventType}.`);
      await loadOverview();
    } finally {
      setSavingConfigKey(null);
    }
  }

  async function handleProcessQueueNow() {
    const res = await apiFetch<{ processed: number }>("/api/notifications/admin/process-queue", {
      method: "POST",
    });
    setToast(`Processed ${res.processed} queued notification job(s).`);
    await loadOverview();
  }

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    setSavingPromo(true);
    try {
      const res = await apiFetch<{ promoCode: PromoCodeItem }>("/api/admin/promos", {
        method: "POST",
        body: JSON.stringify({
          code: promoCodeInput.trim(),
          assignedToLabel: promoRecipientLabel.trim(),
          assignedPhone: promoRecipientPhone.trim(),
          maxUses: parseInt(promoMaxUses, 10) || 1,
          expiresInDays: promoExpiryDays ? parseInt(promoExpiryDays, 10) : null,
        }),
      });
      setPromoCodeInput("");
      setPromoRecipientLabel("");
      setPromoRecipientPhone("");
      setToast(`Promo code ${res.promoCode.code} generated for First 6 Months FREE (₹0)!`);
      await loadOverview();
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : "Failed to generate promo code.");
    } finally {
      setSavingPromo(false);
    }
  }

  async function handleTogglePromo(promo: PromoCodeItem) {
    await apiFetch(`/api/admin/promos/${promo.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !promo.isActive }),
    });
    setToast(`Promo ${promo.code} ${!promo.isActive ? "enabled" : "disabled"}.`);
    await loadOverview();
  }

  async function handleDeletePromo(promo: PromoCodeItem) {
    if (!window.confirm(`Delete promo code "${promo.code}"?`)) return;
    await apiFetch(`/api/admin/promos/${promo.id}`, { method: "DELETE" });
    setToast(`Promo code ${promo.code} deleted.`);
    await loadOverview();
  }

  async function handleConfirmDeleteVendor() {
    if (!deleteVendorTarget) return;
    setDeletingVendor(true);
    try {
      const res = await apiFetch<{ ok: boolean; ownerDeleted?: boolean }>(
        `/api/admin/khanawals/${deleteVendorTarget.id}?deleteOwner=${deleteVendorOwner ? "true" : "false"}`,
        { method: "DELETE" }
      );
      setToast(
        res.ownerDeleted
          ? `Deleted vendor "${deleteVendorTarget.name}" and its seller login account.`
          : `Deleted vendor "${deleteVendorTarget.name}".`
      );
      setDeleteVendorTarget(null);
      setDeleteVendorOwner(false);
      await loadOverview();
    } catch (err: unknown) {
      setToast(err instanceof Error ? err.message : "Failed to delete vendor.");
    } finally {
      setDeletingVendor(false);
    }
  }

  useEffect(() => {
    if (user?.role === "ADMIN") {
      queueMicrotask(() => {
        void loadOverview();
      });
    }
  }, [user?.role, loadOverview]);

  async function reviewApp(
    id: string,
    decision: "APPROVE" | "REJECT",
    confirmFeeAndGoLive = false
  ) {
    const reason = rejectReasons[id] || "Needs clearer residential kitchen license or photos.";
    await apiFetch(`/api/admin/applications/${id}/review`, {
      method: "POST",
      body: JSON.stringify({
        decision,
        confirmFeeAndGoLive,
        planBillingCycle: cycles[id] || "PLAN_6M",
        rejectionReason: decision === "REJECT" ? reason : "",
        recommendations:
          decision === "APPROVE"
            ? confirmFeeAndGoLive
              ? "Verified, payment confirmed & approved by Admin. Seller dashboard unlocked."
              : "Approved by Admin. Proceed to platform fee confirmation."
            : "Update kitchen photos/license and resubmit.",
      }),
    });
    setToast(
      decision === "APPROVE"
        ? confirmFeeAndGoLive
          ? "Payment verified & Khaanawal approved — Seller can now log in to their full dashboard!"
          : "Application approved (awaiting fee confirmation)."
        : "Application marked not approved."
    );
    await loadOverview();
  }

  async function confirmFee(id: string) {
    const shop = data?.khanawals.find((k) => k.id === id);
    const defaultPlan = shop?.onboardingTier === "PLAN_1Y" ? "PLAN_1Y" : "PLAN_6M";
    const planBillingCycle = cycles[id] || defaultPlan;
    await apiFetch(`/api/admin/khanawals/${id}/confirm-fee`, {
      method: "POST",
      body: JSON.stringify({ planBillingCycle }),
    });
    setToast(
      `Subscription plan confirmed (${
        planBillingCycle === "PLAN_1Y" ? "1 Year · ₹2,000" : "6 Months · ₹1,000"
      }) — Khaanawal is now LIVE!`
    );
    await loadOverview();
  }

  async function updateKitchenStatus(id: string, status: "LIVE" | "SUSPENDED") {
    const rawTags = tagInputs[id] || "";
    const tags = rawTags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await apiFetch(`/api/admin/khanawals/${id}/status`, {
      method: "POST",
      body: JSON.stringify({
        status,
        reason:
          status === "SUSPENDED"
            ? "Service paused based on review check & tag recommendations."
            : "Reactivated after review check.",
        tags,
      }),
    });
    setToast(`Khaanawal status set to ${status}.`);
    await loadOverview();
  }

  async function moderateReview(id: string, moderationStatus: "APPROVED" | "FLAGGED" | "HIDDEN") {
    await apiFetch(`/api/admin/reviews/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ moderationStatus }),
    });
    setToast(`Review marked ${moderationStatus}.`);
    await loadOverview();
  }

  async function deleteReview(id: string) {
    await apiFetch(`/api/admin/reviews/${id}`, { method: "DELETE" });
    setToast("Customer review deleted.");
    await loadOverview();
  }

  async function addCity(e: React.FormEvent) {
    e.preventDefault();
    if (!newCityName.trim()) return;
    setSavingCity(true);
    try {
      await apiFetch("/api/admin/cities", {
        method: "POST",
        body: JSON.stringify({
          name: newCityName.trim(),
          defaultArea: newCityArea.trim(),
          lat: newCityLat.trim(),
          lng: newCityLng.trim(),
        }),
      });
      setToast(`Added city "${newCityName.trim()}" to Popular Cities.`);
      setNewCityName("");
      setNewCityArea("");
      setNewCityLat("");
      setNewCityLng("");
      await loadOverview();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to add city.");
    } finally {
      setSavingCity(false);
    }
  }

  function startEditCity(c: CityItem) {
    setEditingCityId(c.id);
    setEditCityForm({
      name: c.name,
      defaultArea: c.defaultArea || "",
      lat: String(c.lat),
      lng: String(c.lng),
      sortOrder: String(c.sortOrder),
      isActive: c.isActive,
    });
  }

  async function saveCity(id: string) {
    setSavingCity(true);
    try {
      await apiFetch(`/api/admin/cities/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: editCityForm.name.trim(),
          defaultArea: editCityForm.defaultArea.trim(),
          lat: editCityForm.lat,
          lng: editCityForm.lng,
          sortOrder: editCityForm.sortOrder,
          isActive: editCityForm.isActive,
        }),
      });
      setToast(`Updated city "${editCityForm.name.trim()}".`);
      setEditingCityId(null);
      await loadOverview();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to update city.");
    } finally {
      setSavingCity(false);
    }
  }

  async function toggleCityActive(c: CityItem) {
    await apiFetch(`/api/admin/cities/${c.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !c.isActive }),
    });
    setToast(`${c.name} is now ${!c.isActive ? "visible" : "hidden"} in Popular Cities.`);
    await loadOverview();
  }

  async function deleteCity(c: CityItem) {
    if (!window.confirm(`Remove "${c.name}" from Popular Cities?`)) return;
    await apiFetch(`/api/admin/cities/${c.id}`, { method: "DELETE" });
    setToast(`Removed "${c.name}" from Popular Cities.`);
    await loadOverview();
  }

  async function handleSlideImageUpload(
    file: File | undefined,
    updater: React.Dispatch<React.SetStateAction<SlideFormState>>
  ) {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      updater((s) => ({ ...s, imageUrl: dataUrl }));
      setToast("Slide image loaded and optimized.");
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Could not read image file.");
    }
  }

  async function addSlide(e: React.FormEvent) {
    e.preventDefault();
    if (!newSlide.headline.trim()) return;
    setSavingSlide(true);
    try {
      await apiFetch("/api/admin/ads", {
        method: "POST",
        body: JSON.stringify(newSlide),
      });
      setToast(`Added carousel slide "${newSlide.headline.trim()}".`);
      setNewSlide(EMPTY_SLIDE_FORM);
      await loadOverview();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to add carousel slide.");
    } finally {
      setSavingSlide(false);
    }
  }

  function startEditSlide(ad: AdCampaign) {
    let parsedTr: {
      mr?: Partial<typeof EMPTY_LANG_COPY>;
      hi?: Partial<typeof EMPTY_LANG_COPY>;
    } = {};
    if (ad.translationsJson) {
      try {
        parsedTr = JSON.parse(ad.translationsJson);
      } catch {
        parsedTr = {};
      }
    }
    setEditingSlideId(ad.id);
    setEditSlide({
      badge: ad.badge || "Featured Kitchen",
      headline: ad.headline || "",
      line2: ad.line2 || "",
      subtext: ad.subtext || "",
      imageUrl: ad.imageUrl || ad.khanawal?.coverImage || "/images/carousel-veg-thali.jpg",
      isCutout: Boolean(ad.isCutout),
      ctaLabel: ad.ctaLabel || "",
      ctaType: ad.ctaType || "KHANAWAL",
      khanawalId: ad.khanawalId || ad.khanawal?.id || "",
      mealType: ad.mealType || "all",
      city: ad.city || "All",
      sortOrder: String(ad.sortOrder ?? 0),
      isActive: ad.isActive,
      translations: {
        mr: { ...EMPTY_LANG_COPY, ...(parsedTr.mr || {}) },
        hi: { ...EMPTY_LANG_COPY, ...(parsedTr.hi || {}) },
      },
    });
  }

  async function saveSlide(id: string) {
    if (!editSlide.headline.trim()) return;
    setSavingSlide(true);
    try {
      await apiFetch(`/api/admin/ads/${id}`, {
        method: "PATCH",
        body: JSON.stringify(editSlide),
      });
      setToast(`Updated carousel slide "${editSlide.headline.trim()}".`);
      setEditingSlideId(null);
      await loadOverview();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to update carousel slide.");
    } finally {
      setSavingSlide(false);
    }
  }

  async function toggleSlideActive(ad: AdCampaign) {
    await apiFetch(`/api/admin/ads/${ad.id}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !ad.isActive }),
    });
    setToast(`Carousel slide "${ad.headline}" is now ${!ad.isActive ? "visible" : "hidden"}.`);
    await loadOverview();
  }

  async function deleteSlide(ad: AdCampaign) {
    if (!window.confirm(`Delete carousel slide "${ad.headline}"?`)) return;
    await apiFetch(`/api/admin/ads/${ad.id}`, { method: "DELETE" });
    setToast(`Deleted carousel slide "${ad.headline}".`);
    await loadOverview();
  }

  function renderSlideFormFields(
    form: SlideFormState,
    setForm: React.Dispatch<React.SetStateAction<SlideFormState>>
  ) {
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <input
            value={form.badge}
            onChange={(e) => setForm((f) => ({ ...f, badge: e.target.value }))}
            placeholder="Badge (e.g. Featured Kitchen · Pune)"
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          />
          <input
            value={form.headline}
            onChange={(e) => setForm((f) => ({ ...f, headline: e.target.value }))}
            placeholder="Line 1 (Top mint pill) *"
            required
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white font-semibold"
          />
          <input
            value={form.line2}
            onChange={(e) => setForm((f) => ({ ...f, line2: e.target.value }))}
            placeholder="Line 2 (Big green center pill)"
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          />
          <input
            value={form.subtext}
            onChange={(e) => setForm((f) => ({ ...f, subtext: e.target.value }))}
            placeholder="Line 3 (Bottom mint pill)"
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-center">
          <select
            value={form.khanawalId}
            onChange={(e) => {
              const nextId = e.target.value;
              const picked = (data?.khanawals || []).find((k) => k.id === nextId);
              setForm((f) => ({
                ...f,
                khanawalId: nextId,
                ctaType: nextId ? "KHANAWAL" : "ENROLL",
                ctaLabel: nextId && picked ? `Visit ${picked.name}` : "List your Khaanawal",
              }));
            }}
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white sm:col-span-2"
          >
            <option value="">No kitchen link (Partner / Enroll CTA)</option>
            {(data?.khanawals || []).map((k) => (
              <option key={k.id} value={k.id}>
                {k.name} ({k.city})
              </option>
            ))}
          </select>

          <input
            value={form.ctaLabel}
            onChange={(e) => setForm((f) => ({ ...f, ctaLabel: e.target.value }))}
            placeholder="Button text (e.g. Visit Kitchen)"
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          />

          <select
            value={form.city}
            onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          >
            <option value="All">All Cities</option>
            {(data?.cities || []).map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={form.mealType}
            onChange={(e) => setForm((f) => ({ ...f, mealType: e.target.value }))}
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          >
            <option value="all">All Meals</option>
            <option value="veg">Veg Only</option>
            <option value="nonveg">Non-Veg Only</option>
          </select>

          <input
            type="number"
            value={form.sortOrder}
            onChange={(e) => setForm((f) => ({ ...f, sortOrder: e.target.value }))}
            placeholder="Order #"
            className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {form.imageUrl && (
            <img
              src={form.imageUrl}
              alt="Slide preview"
              className="w-11 h-11 rounded-full object-cover border border-[#e7e9e2] shrink-0"
            />
          )}
          <input
            value={form.imageUrl}
            onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
            placeholder="Image URL or upload image..."
            className="flex-1 min-w-[200px] p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
          />
          <label className="px-3 py-2 rounded-[10px] bg-white border border-[#e7e9e2] text-[12px] font-semibold cursor-pointer hover:border-[#617947]">
            Upload Photo
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleSlideImageUpload(e.target.files?.[0], setForm)}
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {CAROUSEL_PRESET_IMAGES.map((p) => (
              <button
                key={p.url}
                type="button"
                onClick={() => setForm((f) => ({ ...f, imageUrl: p.url }))}
                className={`px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer border ${form.imageUrl === p.url
                  ? "bg-[#edf1e6] border-[#617947] text-[#617947]"
                  : "bg-white border-[#e7e9e2] text-[#536058]"
                  }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-[#536058] cursor-pointer">
            <input
              type="checkbox"
              checked={form.isCutout}
              onChange={(e) => setForm((f) => ({ ...f, isCutout: e.target.checked }))}
            />
            Cutout blend
          </label>
        </div>

        <details className="rounded-[10px] border border-[#e7e9e2] bg-white px-3 py-2">
          <summary className="text-[12px] font-semibold text-[#617947] cursor-pointer select-none">
            🌐 Marathi &amp; Hindi Translations (optional — leave blank to auto-translate)
          </summary>
          <div className="mt-2.5 space-y-2">
            {(
              [
                { code: "mr", label: "मराठी (Marathi)" },
                { code: "hi", label: "हिंदी (Hindi)" },
              ] as const
            ).map((lc) => (
              <div key={lc.code} className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-center">
                <input
                  value={form.translations[lc.code].badge}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      translations: {
                        ...f.translations,
                        [lc.code]: { ...f.translations[lc.code], badge: e.target.value },
                      },
                    }))
                  }
                  placeholder={`${lc.label} Badge`}
                  className="p-2 border border-[#e7e9e2] rounded-[8px] text-[12px]"
                />
                <input
                  value={form.translations[lc.code].headline}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      translations: {
                        ...f.translations,
                        [lc.code]: { ...f.translations[lc.code], headline: e.target.value },
                      },
                    }))
                  }
                  placeholder={`${lc.label} Line 1`}
                  className="p-2 border border-[#e7e9e2] rounded-[8px] text-[12px]"
                />
                <input
                  value={form.translations[lc.code].line2}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      translations: {
                        ...f.translations,
                        [lc.code]: { ...f.translations[lc.code], line2: e.target.value },
                      },
                    }))
                  }
                  placeholder={`${lc.label} Line 2`}
                  className="p-2 border border-[#e7e9e2] rounded-[8px] text-[12px]"
                />
                <input
                  value={form.translations[lc.code].subtext}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      translations: {
                        ...f.translations,
                        [lc.code]: { ...f.translations[lc.code], subtext: e.target.value },
                      },
                    }))
                  }
                  placeholder={`${lc.label} Line 3`}
                  className="p-2 border border-[#e7e9e2] rounded-[8px] text-[12px]"
                />
                <input
                  value={form.translations[lc.code].ctaLabel}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      translations: {
                        ...f.translations,
                        [lc.code]: { ...f.translations[lc.code], ctaLabel: e.target.value },
                      },
                    }))
                  }
                  placeholder={`${lc.label} Button`}
                  className="p-2 border border-[#e7e9e2] rounded-[8px] text-[12px]"
                />
              </div>
            ))}
          </div>
        </details>
      </div>
    );
  }

  function handleLogout() {
    clearStoredAuth();
    setUser(null);
    setData(null);
  }

  return (
    <div className="min-h-screen bg-[#fbfcf9] text-[#202b24]">
      <Header
        lang={lang}
        onChangeLang={setLang}
        user={user}
        onLogout={handleLogout}
      />

      {!authChecked ? (
        <div className="w-full px-3 sm:px-5 py-16 text-center text-[#738078]">
          Checking admin session...
        </div>
      ) : !user || user.role !== "ADMIN" ? (
        <main className="w-full px-3 sm:px-5 py-10 flex flex-col items-center gap-4">
          {user && user.role !== "ADMIN" && (
            <div className="p-3.5 rounded-[14px] bg-[#fff7ed] border border-[#f2cca8] text-[#9a4d17] text-[13px] max-w-[500px] w-full flex justify-between items-center gap-3">
              <span>
                You are currently signed in as <b>{user.role}</b> ({user.phone}). Sign in with an{" "}
                <b>Admin</b> account below to open the Admin Panel.
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-full bg-white border border-[#f2cca8] font-bold text-[12px] cursor-pointer shrink-0"
              >
                Switch account
              </button>
            </div>
          )}

          <AuthPanel
            lang={lang}
            defaultRole="ADMIN"
            lockRole={true}
            onVerified={(loggedUser) => setUser(loggedUser)}
          />
        </main>
      ) : (
        <main className="w-full px-3 sm:px-5 py-6 space-y-6">
          <div className="flex flex-wrap justify-between items-end gap-4">
            <div>
              <div className="text-[#617947] text-[12px] font-bold tracking-[1.8px] uppercase">
                Admin Governance &amp; Pilot Operations
              </div>
              <h1 className="font-playfair font-bold text-[34px] m-0 mt-1">
                Khaanawal Admin Panel
              </h1>
              <p className="text-[#738078] text-[14px] m-0 mt-1">
                Review applications, confirm fee &amp; renewal cycles, check reviews/tags, and manage service status.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOverview}
              className="px-4 py-2 rounded-[10px] border border-[#e7e9e2] bg-white font-semibold text-[13px] cursor-pointer"
            >
              ↻ Refresh metrics
            </button>
          </div>

          {toast && (
            <div className="p-3 rounded-[12px] bg-[#edf1e6] border border-[#c6d3b6] text-[#617947] text-[13px] font-semibold flex justify-between">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast("")} className="cursor-pointer font-bold">
                ×
              </button>
            </div>
          )}

          {loadError && (
            <div className="p-4 rounded-[12px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px] flex flex-wrap items-center justify-between gap-3">
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => {
                  setLoading(true);
                  loadOverview();
                }}
                className="px-3.5 py-1.5 rounded-full bg-white border border-[#e7b9b2] font-bold text-[12px] cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <p className="text-[#738078]">Loading Admin overview...</p>
          ) : !data ? (
            <p className="text-[#738078]">Admin data is currently unavailable.</p>
          ) : (
            <>
              {/* Pilot Measures (Click any KPI card to filter matching data) */}
              {(() => {
                const totalVendorFeesReceived =
                  data.pilotMeasures.totalVendorFeesReceived ??
                  data.khanawals
                    .filter((k) => k.feeStatus === "PAID_CONFIRMED")
                    .reduce((sum, k) => sum + (Number(k.feeAmount) || 0), 0);
                const totalVendorFeesPending =
                  data.pilotMeasures.totalVendorFeesPending ??
                  data.khanawals
                    .filter(
                      (k) =>
                        (k.feeStatus === "UNPAID" || k.status === "APPROVED_FEE_PENDING") &&
                        k.status !== "NOT_APPROVED"
                    )
                    .reduce((sum, k) => sum + (Number(k.feeAmount) || 0), 0);

                const kpiCards = [
                  {
                    label: "Applications reviewed",
                    val: data.pilotMeasures.applicationsReviewed,
                    active: adminTab === "applications" && vendorFilter === "ALL",
                    onClick: () => {
                      setAdminTab("applications");
                      setVendorFilter("ALL");
                    },
                  },
                  {
                    label: "Pending review",
                    val: data.pilotMeasures.pendingApplications,
                    active: adminTab === "applications" && vendorFilter === "PENDING_REVIEW",
                    onClick: () => {
                      setAdminTab("applications");
                      setVendorFilter("PENDING_REVIEW");
                    },
                  },
                  {
                    label: "Vendors live",
                    val: data.pilotMeasures.vendorsLive,
                    active: adminTab === "applications" && vendorFilter === "LIVE",
                    onClick: () => {
                      setAdminTab("applications");
                      setVendorFilter("LIVE");
                    },
                  },
                  {
                    label: "Advance requests",
                    val: data.pilotMeasures.totalOrders,
                    active: adminTab === "orders" && adminOrderFilter === "ALL",
                    onClick: () => {
                      setAdminTab("orders");
                      setAdminOrderFilter("ALL");
                    },
                  },
                  {
                    label: "Paid orders",
                    val: data.pilotMeasures.paidOrders,
                    active: adminTab === "orders" && adminOrderFilter === "PAID",
                    onClick: () => {
                      setAdminTab("orders");
                      setAdminOrderFilter("PAID");
                    },
                  },
                  {
                    label: "Vendor fees received",
                    val: `₹${totalVendorFeesReceived.toLocaleString("en-IN")}`,
                    active: adminTab === "applications" && vendorFilter === "FEE_PAID",
                    onClick: () => {
                      setAdminTab("applications");
                      setVendorFilter("FEE_PAID");
                    },
                  },
                  {
                    label: "Pending payments",
                    val: `₹${totalVendorFeesPending.toLocaleString("en-IN")}`,
                    active: adminTab === "applications" && vendorFilter === "PAYMENT_PENDING",
                    onClick: () => {
                      setAdminTab("applications");
                      setVendorFilter("PAYMENT_PENDING");
                    },
                  },
                ];

                return (
                  <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {kpiCards.map((kpi) => (
                      <button
                        key={kpi.label}
                        type="button"
                        onClick={kpi.onClick}
                        className={`text-left rounded-[16px] p-4 border transition cursor-pointer ${
                          kpi.active
                            ? "bg-[#f4f7ef] border-[#617947] ring-1 ring-[#617947] shadow-[0_6px_18px_#61794718]"
                            : "bg-white border-[#e7e9e2] hover:border-[#c6d3b6] hover:bg-[#fbfcf9]"
                        }`}
                      >
                        <div
                          className={`text-[11px] uppercase ${
                            kpi.label === "Vendors live"
                              ? "font-bold text-[#202b24]"
                              : "font-semibold text-[#738078]"
                          }`}
                        >
                          {kpi.label}
                        </div>
                        <div className="font-playfair font-bold text-[26px] text-[#617947] mt-1">
                          {kpi.val}
                        </div>
                      </button>
                    ))}
                  </section>
                );
              })()}

              {/* Top-of-Dashboard Search Bar (Search by City, Meal Type & Keyword across Dashboard) */}
              {(() => {
                const uniqueCities = Array.from(
                  new Set(
                    [
                      ...(data.cities || []).map((c) => c.name),
                      ...(data.khanawals || []).map((k) => k.city),
                    ]
                      .map((c) => String(c || "").trim())
                      .filter(Boolean)
                  )
                ).sort((a, b) => a.localeCompare(b));
                const hasActiveFilter =
                  Boolean(adminSearch.trim()) ||
                  adminCityFilter !== "ALL" ||
                  adminKindFilter !== "all";
                return (
                  <section
                    aria-label="Admin Dashboard Search & Filters"
                    className="bg-white border border-[#dfe5d9] rounded-[18px] p-3 sm:p-3.5 shadow-[0_6px_18px_rgba(37,56,42,0.05)] flex flex-wrap items-center gap-2.5"
                  >
                    <label className="flex-1 min-w-[220px] h-[42px] rounded-[12px] border border-[#dde3d7] bg-[#fbfcf9] focus-within:bg-white focus-within:border-[#617947] px-3 flex items-center gap-2 cursor-text">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-4 h-4 text-[#617947] shrink-0"
                        aria-hidden="true"
                      >
                        <circle cx="11" cy="11" r="7" />
                        <path d="m20 20-3.5-3.5" />
                      </svg>
                      <input
                        value={adminSearch}
                        onChange={(e) => setAdminSearch(e.target.value)}
                        placeholder="Search shop name, city, area, phone, order code, plan, promo or status..."
                        className="w-full min-w-0 border-0 outline-0 bg-transparent text-[13px] text-[#202b24] placeholder:text-[#8f9991]"
                      />
                      {adminSearch && (
                        <button
                          type="button"
                          aria-label="Clear search"
                          onClick={() => setAdminSearch("")}
                          className="w-5 h-5 rounded-full bg-[#eaeee5] hover:bg-[#dce3d5] text-[#536058] text-[12px] font-bold grid place-items-center shrink-0 cursor-pointer"
                        >
                          ×
                        </button>
                      )}
                    </label>

                    <select
                      aria-label="Filter by City"
                      value={adminCityFilter}
                      onChange={(e) => setAdminCityFilter(e.target.value)}
                      className="h-[42px] rounded-[12px] border border-[#dde3d7] bg-[#fbfcf9] px-3 text-[12.5px] font-semibold text-[#202b24] outline-none focus:border-[#617947] cursor-pointer"
                    >
                      <option value="ALL">All Cities ({data.khanawals.length})</option>
                      {uniqueCities.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <div
                      className="inline-flex items-center gap-1 bg-[#f0f3eb] p-1 rounded-[12px] overflow-x-auto max-w-full"
                      role="group"
                      aria-label="Filter by Meal Type"
                    >
                      {(
                        [
                          { id: "all", label: "All Types" },
                          { id: "veg", label: "Pure Veg" },
                          { id: "nonveg", label: "Non-Veg" },
                          { id: "both", label: "Veg & Non-Veg" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAdminKindFilter(opt.id)}
                          className={`px-2.5 py-1.5 rounded-[9px] text-[12px] font-bold whitespace-nowrap cursor-pointer transition ${
                            adminKindFilter === opt.id
                              ? "bg-[#617947] text-white shadow-xs"
                              : "bg-transparent text-[#536058] hover:text-[#202b24]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    {hasActiveFilter && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdminSearch("");
                          setAdminCityFilter("ALL");
                          setAdminKindFilter("all");
                        }}
                        className="h-[38px] px-3 rounded-[11px] border border-[#e7b9b2] bg-[#fdf2f0] hover:bg-[#fae3df] text-[#b9493f] text-[12px] font-bold cursor-pointer shrink-0"
                      >
                        Reset
                      </button>
                    )}
                  </section>
                );
              })()}

              {/* Sidebar (Stable) + Active Section Content (Scrollable) */}
              <div className="grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)] gap-5 items-start">
                <aside
                  aria-label="Admin dashboard sidebar"
                  className="bg-white border border-[#e7e9e2] rounded-[20px] p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto space-y-2 shadow-[0_6px_20px_rgba(37,56,42,0.04)]"
                >
                  <div className="hidden lg:flex items-center justify-between px-2.5 pt-1 pb-2 border-b border-[#edf1e6]">
                    <span className="text-[11px] font-bold uppercase tracking-[1.4px] text-[#617947]">
                      Admin Menu
                    </span>
                    <span className="text-[11px] text-[#738078] font-semibold">
                      {data.khanawals.length} kitchens
                    </span>
                  </div>

                  <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-0.5 lg:pb-0">
                    {(
                      [
                        {
                          id: "applications",
                          icon: "🏪",
                          label: "Vendors & Approvals",
                          count: data.khanawals.length,
                          alertCount: data.pilotMeasures.pendingApplications,
                        },
                        {
                          id: "orders",
                          icon: "🧾",
                          label: "Advance Orders",
                          count: data.orders.length,
                          alertCount: 0,
                        },
                        {
                          id: "promos",
                          icon: "🎟️",
                          label: "Promo Codes",
                          count: promoCodes.length,
                          alertCount: promoCodes.filter((p) => p.isActive && p.usedCount < p.maxUses).length,
                        },
                        {
                          id: "cities",
                          icon: "📍",
                          label: "Popular Cities",
                          count: data.cities.length,
                          alertCount: 0,
                        },
                        {
                          id: "carousel",
                          icon: "🖼️",
                          label: "Hero Carousel",
                          count: (data.ads || []).length,
                          alertCount: 0,
                        },
                        {
                          id: "reviews",
                          icon: "⭐",
                          label: "Reviews & Videos",
                          count: data.reviews.length,
                          alertCount: 0,
                        },
                        ...(process.env.NEXT_PUBLIC_ENABLE_OTP === "true"
                          ? [
                              {
                                id: "notifications" as const,
                                icon: "🔔",
                                label: "Notifications & OTP",
                                count: notifyData ? notifyData.logs.length : 0,
                                alertCount: notifyData
                                  ? notifyData.metrics.logsFailed + notifyData.metrics.jobsFailed
                                  : 0,
                              },
                            ]
                          : []),
                        {
                          id: "audit",
                          icon: "🛡️",
                          label: "Audit Log",
                          count: data.auditLogs.length,
                          alertCount: 0,
                        },
                      ] as const
                    ).map((item) => {
                      const active = adminTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setAdminTab(item.id)}
                          className={`shrink-0 lg:w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[12px] text-[13px] font-bold transition-all cursor-pointer text-left ${
                            active
                              ? "bg-[#617947] text-white shadow-[0_6px_14px_#6179472b]"
                              : "bg-[#fbfcf9] lg:bg-transparent text-[#35423a] border border-[#e7e9e2] lg:border-transparent hover:bg-[#f4f7ef] hover:text-[#4f6439]"
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span className="text-[14px]" aria-hidden="true">
                              {item.icon}
                            </span>
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0">
                            {item.alertCount > 0 && (
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                  active
                                    ? "bg-[#fff7ed] text-[#9a4d17]"
                                    : "bg-[#9a4d17] text-white"
                                }`}
                              >
                                {item.alertCount}
                              </span>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                active
                                  ? "bg-white/20 text-white"
                                  : "bg-[#edf1e6] text-[#617947]"
                              }`}
                            >
                              {item.count}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </nav>

                  <div className="hidden lg:block pt-2.5 mt-2 border-t border-[#edf1e6] space-y-1.5 px-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminTab("applications");
                        setVendorFilter("FEE_PAID");
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[10px] bg-[#f4f7ef] hover:bg-[#e8efe0] text-[12px] font-semibold text-[#4f6439] cursor-pointer transition"
                    >
                      <span>Fees Received</span>
                      <b className="text-[#617947]">
                        ₹
                        {(
                          data.pilotMeasures.totalVendorFeesReceived ??
                          data.khanawals
                            .filter((k) => k.feeStatus === "PAID_CONFIRMED")
                            .reduce((s, k) => s + (Number(k.feeAmount) || 0), 0)
                        ).toLocaleString("en-IN")}
                      </b>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminTab("applications");
                        setVendorFilter("PAYMENT_PENDING");
                      }}
                      className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-[10px] bg-[#fff7ed] hover:bg-[#fdebd3] text-[12px] font-semibold text-[#9a4d17] cursor-pointer transition"
                    >
                      <span>Pending Fees</span>
                      <b>
                        ₹
                        {(
                          data.pilotMeasures.totalVendorFeesPending ??
                          data.khanawals
                            .filter(
                              (k) =>
                                (k.feeStatus === "UNPAID" || k.status === "APPROVED_FEE_PENDING") &&
                                k.status !== "NOT_APPROVED"
                            )
                            .reduce((s, k) => s + (Number(k.feeAmount) || 0), 0)
                        ).toLocaleString("en-IN")}
                      </b>
                    </button>
                  </div>
                </aside>

                <div className="min-w-0 space-y-5 lg:h-[calc(100vh-180px)] lg:min-h-[520px] lg:overflow-y-auto lg:pr-1.5">

              {/* Manage Popular Cities (Editable by Admin) */}
              {adminTab === "cities" && (
              <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <h2 className="font-playfair font-bold text-[24px] m-0">
                      Popular Cities Manager
                    </h2>
                    <p className="text-[13px] text-[#738078] m-0">
                      Add, rename, reorder, hide, or remove cities shown on the homepage &amp; vendor forms. Coordinates auto-resolve if left blank.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#f4f7f1] text-[#617947] text-[12px] font-bold">
                    {(data.cities || []).filter((c) => c.isActive).length} Active · {(data.cities || []).length} Total
                  </span>
                </div>

                <form onSubmit={addCity} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 p-3.5 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2]">
                  <input
                    value={newCityName}
                    onChange={(e) => setNewCityName(e.target.value)}
                    placeholder="City name (e.g. Satara)"
                    required
                    className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
                  />
                  <input
                    value={newCityArea}
                    onChange={(e) => setNewCityArea(e.target.value)}
                    placeholder="Default area (e.g. Powai Naka, Satara)"
                    className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
                  />
                  <input
                    value={newCityLat}
                    onChange={(e) => setNewCityLat(e.target.value)}
                    placeholder="Lat (optional auto)"
                    className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
                  />
                  <input
                    value={newCityLng}
                    onChange={(e) => setNewCityLng(e.target.value)}
                    placeholder="Lng (optional auto)"
                    className="p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px] bg-white"
                  />
                  <button
                    type="submit"
                    disabled={savingCity || !newCityName.trim()}
                    className="px-4 py-2.5 rounded-[10px] bg-[#617947] hover:bg-[#617947] disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer"
                  >
                    + Add City
                  </button>
                </form>

                <div className="space-y-2">
                  {(data.cities || []).map((c) => {
                    const isEditing = editingCityId === c.id;
                    return (
                      <div
                        key={c.id}
                        className="p-3 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] flex flex-wrap justify-between items-center gap-3"
                      >
                        {isEditing ? (
                          <div className="w-full grid grid-cols-1 sm:grid-cols-6 gap-2 items-center">
                            <input
                              value={editCityForm.name}
                              onChange={(e) => setEditCityForm((f) => ({ ...f, name: e.target.value }))}
                              placeholder="City name"
                              className="p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white font-semibold"
                            />
                            <input
                              value={editCityForm.defaultArea}
                              onChange={(e) => setEditCityForm((f) => ({ ...f, defaultArea: e.target.value }))}
                              placeholder="Default area"
                              className="p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white"
                            />
                            <input
                              value={editCityForm.lat}
                              onChange={(e) => setEditCityForm((f) => ({ ...f, lat: e.target.value }))}
                              placeholder="Lat"
                              className="p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white"
                            />
                            <input
                              value={editCityForm.lng}
                              onChange={(e) => setEditCityForm((f) => ({ ...f, lng: e.target.value }))}
                              placeholder="Lng"
                              className="p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white"
                            />
                            <input
                              type="number"
                              value={editCityForm.sortOrder}
                              onChange={(e) => setEditCityForm((f) => ({ ...f, sortOrder: e.target.value }))}
                              placeholder="Order"
                              className="p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white"
                            />
                            <div className="flex gap-1.5">
                              <button
                                type="button"
                                disabled={savingCity}
                                onClick={() => saveCity(c.id)}
                                className="px-3 py-2 rounded-[9px] bg-[#617947] text-white text-[12px] font-bold cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCityId(null)}
                                className="px-3 py-2 rounded-[9px] bg-white border border-[#e7e9e2] text-[12px] font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div>
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[11px] font-bold text-[#738078]">#{c.sortOrder}</span>
                                <span className="font-bold text-[15px]">{c.name}</span>
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${c.isActive
                                    ? "bg-[#edf1e6] text-[#617947]"
                                    : "bg-[#f1f3ed] text-[#738078]"
                                    }`}
                                >
                                  {c.isActive ? "Active" : "Hidden"}
                                </span>
                              </div>
                              <div className="text-[12px] text-[#738078] mt-0.5">
                                Default area: {c.defaultArea || c.name} · Center: ({c.lat.toFixed(4)}, {c.lng.toFixed(4)})
                              </div>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => startEditCity(c)}
                                className="px-3 py-1.5 rounded-full bg-white border border-[#e7e9e2] text-[12px] font-semibold cursor-pointer hover:border-[#617947]"
                              >
                                ✏️ Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleCityActive(c)}
                                className="px-3 py-1.5 rounded-full bg-white border border-[#e7e9e2] text-[12px] font-semibold cursor-pointer"
                              >
                                {c.isActive ? "Hide" : "Show"}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteCity(c)}
                                className="px-3 py-1.5 rounded-full bg-[#fdf2f0] border border-[#ecc4be] text-[#b9493f] text-[12px] font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
              )}

              {/* Hero Carousel Manager (Full CRUD Editable by Admin) */}
              {adminTab === "carousel" && (
              <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <h2 className="font-playfair font-bold text-[24px] m-0">
                      Hero Carousel Manager
                    </h2>
                    <p className="text-[13px] text-[#738078] m-0">
                      Create, edit, reorder, upload images, hide, or delete homepage hero carousel slides.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-[#f4f7f1] text-[#617947] text-[12px] font-bold">
                    {(data.ads || []).filter((a) => a.isActive).length} Active · {(data.ads || []).length} Slides
                  </span>
                </div>

                <form
                  onSubmit={addSlide}
                  className="p-4 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2] space-y-3"
                >
                  <div className="text-[13px] font-bold text-[#617947]">+ Add New Carousel Slide</div>
                  {renderSlideFormFields(newSlide, setNewSlide)}
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={savingSlide || !newSlide.headline.trim()}
                      className="px-5 py-2.5 rounded-full bg-[#617947] hover:bg-[#617947] disabled:opacity-50 text-white text-[13px] font-bold cursor-pointer"
                    >
                      + Add Carousel Slide
                    </button>
                  </div>
                </form>

                <div className="space-y-2.5">
                  {(data.ads || []).map((ad) => {
                    const isEditing = editingSlideId === ad.id;
                    return (
                      <div
                        key={ad.id}
                        className="p-4 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-3"
                      >
                        {isEditing ? (
                          <div className="space-y-3">
                            <div className="text-[13px] font-bold text-[#617947]">
                              Editing Slide #{ad.sortOrder}
                            </div>
                            {renderSlideFormFields(editSlide, setEditSlide)}
                            <div className="flex gap-2 justify-end">
                              <button
                                type="button"
                                onClick={() => setEditingSlideId(null)}
                                className="px-4 py-2 rounded-full bg-white border border-[#e7e9e2] text-[12px] font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={savingSlide || !editSlide.headline.trim()}
                                onClick={() => saveSlide(ad.id)}
                                className="px-5 py-2 rounded-full bg-[#617947] text-white text-[12px] font-bold cursor-pointer"
                              >
                                Save Changes
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap justify-between items-center gap-3">
                            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                              <img
                                src={ad.imageUrl || ad.khanawal?.coverImage || "/images/carousel-veg-thali.jpg"}
                                alt={ad.headline}
                                className="w-16 h-16 rounded-full object-cover border-2 border-[#edf1e6] bg-white shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-[11px] font-bold text-[#738078]">
                                    #{ad.sortOrder}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#e7e9e2] text-[11px] font-semibold">
                                    {ad.badge}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#f4f7f1] text-[#617947] text-[11px] font-bold">
                                    {ad.city === "All" ? "All Cities" : ad.city}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#e7e9e2] text-[11px] font-semibold uppercase">
                                    {ad.mealType}
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${ad.isActive
                                      ? "bg-[#edf1e6] text-[#617947]"
                                      : "bg-[#f1f3ed] text-[#738078]"
                                      }`}
                                  >
                                    {ad.isActive ? "Active" : "Hidden"}
                                  </span>
                                </div>
                                <div className="font-bold text-[14px] text-[#202b24] mt-1 truncate">
                                  {ad.headline}
                                  {ad.line2 ? ` / ${ad.line2}` : ""}
                                  {ad.subtext ? ` / ${ad.subtext}` : ""}
                                </div>
                                <div className="text-[12px] text-[#738078]">
                                  Button: <b>{ad.ctaLabel}</b> →{" "}
                                  {ad.ctaType === "KHANAWAL" && ad.khanawal
                                    ? `Kitchen: ${ad.khanawal.name}`
                                    : "Open List Your Khaanawal Modal"}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => startEditSlide(ad)}
                                className="px-3 py-1.5 rounded-full bg-white border border-[#e7e9e2] text-[12px] font-semibold cursor-pointer hover:border-[#617947]"
                              >
                                ✏️ Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleSlideActive(ad)}
                                className="px-3 py-1.5 rounded-full bg-white border border-[#e7e9e2] text-[12px] font-semibold cursor-pointer"
                              >
                                {ad.isActive ? "Hide" : "Show"}
                              </button>
                              <button
                                type="button"
                                onClick={() => deleteSlide(ad)}
                                className="px-3 py-1.5 rounded-full bg-[#fdf2f0] border border-[#ecc4be] text-[#b9493f] text-[12px] font-semibold cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {(data.ads || []).length === 0 && (
                    <div className="text-[13px] text-[#738078] p-4 rounded-[12px] border border-dashed border-[#e7e9e2] text-center">
                      No carousel slides yet. Add one above to display the homepage spotlight carousel.
                    </div>
                  )}
                </div>
              </section>
              )}

              {/* Vendor Enrollment, Fee Cycle & Review-based Service Stop */}
              {adminTab === "applications" && (() => {
                const q = adminSearch.trim().toLowerCase();
                const filteredVendors = data.khanawals.filter((k) => {
                  if (vendorFilter === "PAYMENT_PENDING") {
                    if (
                      !(
                        (k.feeStatus === "UNPAID" || k.status === "APPROVED_FEE_PENDING") &&
                        k.status !== "NOT_APPROVED"
                      )
                    ) {
                      return false;
                    }
                  } else if (vendorFilter === "FEE_PAID") {
                    if (k.feeStatus !== "PAID_CONFIRMED") return false;
                  } else if (vendorFilter === "PENDING_REVIEW") {
                    if (k.status !== "PENDING_REVIEW") return false;
                  } else if (vendorFilter === "LIVE") {
                    if (k.status !== "LIVE") return false;
                  } else if (vendorFilter === "CLOSED") {
                    if (k.status !== "SUSPENDED" && k.status !== "NOT_APPROVED") return false;
                  }

                  if (
                    adminCityFilter !== "ALL" &&
                    String(k.city || "").trim().toLowerCase() !== adminCityFilter.toLowerCase()
                  ) {
                    return false;
                  }
                  if (adminKindFilter !== "all" && k.kind !== adminKindFilter) {
                    return false;
                  }
                  if (q) {
                    const haystack = [
                      k.name,
                      k.city,
                      k.area,
                      k.address,
                      k.phone,
                      k.status,
                      k.typeLabel,
                      k.kind,
                      k.onboardingTier,
                      k.planBillingCycle,
                      k.feeStatus,
                      k.promoCodeUsed,
                      k.adminTagsJson,
                    ]
                      .filter(Boolean)
                      .join(" ")
                      .toLowerCase();
                    if (!haystack.includes(q)) return false;
                  }
                  return true;
                });

                return (
              <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-playfair font-bold text-[24px] m-0">
                    Vendor Enrollment, Fee Renewal &amp; Review Check
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "ALL", label: `All (${data.khanawals.length})` },
                        {
                          id: "FEE_PAID",
                          label: `Fees Paid (${data.khanawals.filter((x) => x.feeStatus === "PAID_CONFIRMED").length})`,
                        },
                        {
                          id: "PAYMENT_PENDING",
                          label: `Payment Pending (${data.khanawals.filter((x) => (x.feeStatus === "UNPAID" || x.status === "APPROVED_FEE_PENDING") && x.status !== "NOT_APPROVED").length})`,
                        },
                        {
                          id: "PENDING_REVIEW",
                          label: `Pending Review (${data.khanawals.filter((x) => x.status === "PENDING_REVIEW").length})`,
                        },
                        {
                          id: "LIVE",
                          label: `Live (${data.khanawals.filter((x) => x.status === "LIVE").length})`,
                        },
                        {
                          id: "CLOSED",
                          label: `Paused / Rejected (${data.khanawals.filter((x) => x.status === "SUSPENDED" || x.status === "NOT_APPROVED").length})`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setVendorFilter(f.id)}
                        className={`px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer border transition ${
                          vendorFilter === f.id
                            ? "bg-[#617947] text-white border-[#617947]"
                            : "bg-[#f4f7ef] text-[#4f6439] border-[#dde5d2] hover:bg-[#e8efe0]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-4">
                  {filteredVendors.length === 0 ? (
                    <div className="text-[13px] text-[#738078] p-5 rounded-[14px] border border-dashed border-[#e7e9e2] text-center">
                      No vendors match this filter.
                    </div>
                  ) : filteredVendors.map((k) => {
                    const isPaid = k.feeStatus === "PAID_CONFIRMED";
                    const selectedPlanLabel =
                      k.planBillingCycle === "PLAN_1Y" || k.onboardingTier === "PLAN_1Y"
                        ? "1 Year (₹2,000)"
                        : "6 Months (₹1,000)";
                    let tags: string[] = [];
                    try {
                      tags = JSON.parse(k.adminTagsJson || "[]");
                    } catch {
                      tags = [];
                    }
                    return (
                      <div
                        key={k.id}
                        className="p-4 sm:p-5 rounded-[18px] border border-[#dfe5d9] bg-[#fbfcf9] space-y-3.5"
                      >
                        {/* Row 1: Name + Status (Live/Stop) on Left | View Dashboard + Edit on Right */}
                        <div className="flex flex-wrap justify-between items-start gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-[18px] text-[#202b24] m-0">{k.name}</h3>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  k.status === "LIVE"
                                    ? "bg-[#edf1e6] text-[#4f6439] border border-[#c6d3b6]"
                                    : k.status === "PENDING_REVIEW"
                                      ? "bg-[#fff7ed] text-[#9a4d17] border border-[#f2cca8]"
                                      : k.status === "SUSPENDED" || k.status === "NOT_APPROVED"
                                        ? "bg-[#fdf2f0] text-[#b9493f] border border-[#e7b9b2]"
                                        : "bg-[#eef4ff] text-[#3264b8] border border-[#c8daf8]"
                                }`}
                              >
                                {k.status === "LIVE"
                                  ? "Live"
                                  : k.status === "SUSPENDED"
                                    ? "Stopped / Paused"
                                    : k.status}
                              </span>
                            </div>

                            {/* Row 2 Left: Address + Phone */}
                            <div className="text-[12.5px] text-[#58645d]">
                              {k.address || k.area}
                              {k.city && !(k.address || k.area || "").toLowerCase().includes(k.city.toLowerCase())
                                ? `, ${k.city}`
                                : ""}{" "}
                              · {k.phone}
                            </div>
                          </div>

                          {/* Row 1 & 2 Right: View Dashboard + Edit + Review */}
                          <div className="flex flex-col items-end gap-1.5 shrink-0">
                            <div className="flex items-center gap-1.5">
                              <Link
                                href={`/vendor?khanawalId=${k.id}`}
                                title={`Open Seller Dashboard for ${k.name}`}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-[12px] font-bold transition bg-[#edf1e6] hover:bg-[#e2e9d6] border-[#c6d3b6] text-[#4f6439]"
                              >
                                <span>View Dashboard</span>
                              </Link>
                              <Link
                                href={`/vendor?khanawalId=${k.id}#listing-profile`}
                                title={`Edit details & menu for ${k.name}`}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-[#dfe5d9] bg-white hover:border-[#617947] text-[#35423a] text-[12px] font-bold transition"
                              >
                                <span>Edit</span>
                              </Link>
                            </div>
                            <button
                              type="button"
                              onClick={() => setAdminTab("reviews")}
                              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#617947] hover:underline cursor-pointer bg-transparent border-0 p-0"
                            >
                              <span>★ {k.rating} ({k.reviewCount} reviews) · Reviews →</span>
                            </button>
                          </div>
                        </div>

                        {/* Row 3: Registration (Paid / Unpaid) on Left | Plan on Right */}
                        <div className="p-3 rounded-[13px] bg-[#f4f7ef] border border-[#c6d3b6] flex flex-wrap items-center justify-between gap-2.5 text-[12.5px]">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[#202b24]">
                              Registration: ₹{k.feeAmount}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                isPaid
                                  ? "bg-white border-[#c6d3b6] text-[#4f6439]"
                                  : "bg-[#fff7ed] border-[#f2cca8] text-[#9a4d17]"
                              }`}
                            >
                              {isPaid ? "Paid" : "Unpaid"}
                            </span>
                            {k.promoCodeUsed && (
                              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white border border-[#c6d3b6] text-[#4f6439]">
                                🎟️ Promo: {k.promoCodeUsed} (Free ₹0)
                              </span>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 text-[#35423a]">
                            <span>
                              Plan: <b>{selectedPlanLabel}</b>
                            </span>
                            <span className="text-[#58645d]">
                              ·{" "}
                              {k.renewalDate
                                ? `Valid till ${new Date(k.renewalDate).toLocaleDateString()}`
                                : "Pending Activation"}
                            </span>
                          </div>
                        </div>

                        {/* Pending Approval / Fee Activation Actions when needed */}
                        {(k.status === "PENDING_REVIEW" ||
                          ((k.status === "APPROVED_FEE_PENDING" || k.feeStatus === "UNPAID") &&
                            k.status !== "NOT_APPROVED")) && (
                          <div className="p-3 rounded-[12px] bg-white border border-[#e7e9e2] flex flex-wrap items-center gap-2 text-[12px]">
                            <select
                              value={cycles[k.id] || (k.onboardingTier === "PLAN_1Y" ? "PLAN_1Y" : "PLAN_6M")}
                              onChange={(e) => setCycles((p) => ({ ...p, [k.id]: e.target.value }))}
                              className="p-1.5 border border-[#c6d3b6] rounded-[9px] text-[12px] bg-white font-medium"
                            >
                              <option value="PLAN_6M">6 Months (₹1,000)</option>
                              <option value="PLAN_1Y">1 Year (₹2,000)</option>
                            </select>
                            {k.status === "PENDING_REVIEW" ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => reviewApp(k.id, "APPROVE", true)}
                                  className="bg-[#617947] hover:bg-[#4f6439] text-white px-3.5 py-1.5 rounded-[9px] font-bold cursor-pointer"
                                >
                                  ✓ Approve &amp; Go Live
                                </button>
                                <button
                                  type="button"
                                  onClick={() => reviewApp(k.id, "APPROVE", false)}
                                  className="bg-white border border-[#c6d3b6] text-[#617947] px-3 py-1.5 rounded-[9px] font-bold cursor-pointer hover:bg-[#edf1e6]"
                                >
                                  Approve (Fee Pending)
                                </button>
                                <input
                                  value={rejectReasons[k.id] || ""}
                                  onChange={(e) =>
                                    setRejectReasons((p) => ({ ...p, [k.id]: e.target.value }))
                                  }
                                  placeholder="Reason if rejecting..."
                                  className="flex-1 min-w-[160px] p-1.5 border border-[#e7e9e2] rounded-[9px] bg-[#fbfcf9]"
                                />
                                <button
                                  type="button"
                                  onClick={() => reviewApp(k.id, "REJECT")}
                                  className="bg-white border border-[#e7b9b2] text-[#b9493f] px-3 py-1.5 rounded-[9px] font-bold cursor-pointer"
                                >
                                  Not approved
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => confirmFee(k.id)}
                                className="bg-[#617947] hover:bg-[#4f6439] text-white px-3.5 py-1.5 rounded-[9px] font-bold cursor-pointer"
                              >
                                Confirm Fee &amp; Go Live
                              </button>
                            )}
                          </div>
                        )}

                        {/* Row 4: Two Side-by-Side Boxes matching Diagram — [Documents (1, 2, 3)] | [Controls (Delete / Stop-Pause)] */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {/* Left Box: Documents (1, 2, 3) */}
                          <div className="p-3.5 rounded-[14px] bg-white border border-[#e2e7dc] space-y-2.5 text-[12.5px]">
                            <div className="flex items-center justify-between gap-2 border-b border-[#f0f2ec] pb-2">
                              <span className="font-bold text-[#202b24]">Documents</span>
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#f4f7ef] border border-[#c6d3b6] text-[#617947]">
                                AI Check: {k.aiCheckStatus}
                              </span>
                            </div>

                            <ol className="m-0 pl-4 space-y-2 text-[12px]">
                              <li className="flex items-center justify-between gap-2">
                                <span className="text-[#35423a]">
                                  <b>1. FSSAI / Food Safety</b>
                                  {k.licenseNumber ? ` (${k.licenseNumber})` : ""}
                                </span>
                                {k.foodSafetyDocUrl ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewDoc({
                                        title: `${k.name} · Food Safety Document`,
                                        name: k.foodSafetyDocName || "Food_Safety_Document",
                                        url: k.foodSafetyDocUrl || "",
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-full bg-[#edf1e6] hover:bg-[#e2e9d6] text-[#4f6439] text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    View Doc
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#8f9991]">Not uploaded</span>
                                )}
                              </li>
                              <li className="flex items-center justify-between gap-2">
                                <span className="text-[#35423a]">
                                  <b>2. PAN Card</b>
                                  {k.panNumber ? ` (${k.panNumber})` : ""}
                                </span>
                                {k.panDocUrl ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewDoc({
                                        title: `${k.name} · PAN Card`,
                                        name: k.panDocName || "PAN_Card",
                                        url: k.panDocUrl || "",
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-full bg-[#eef4ff] hover:bg-[#dde9ff] text-[#2c5aa0] text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    View PAN
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#8f9991]">Not uploaded</span>
                                )}
                              </li>
                              <li className="flex items-center justify-between gap-2">
                                <span className="text-[#35423a]">
                                  <b>3. Aadhaar Card</b>
                                  {k.aadhaarNumber ? ` (${k.aadhaarNumber})` : ""}
                                </span>
                                {k.aadhaarDocUrl ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewDoc({
                                        title: `${k.name} · Aadhaar Card`,
                                        name: k.aadhaarDocName || "Aadhaar_Card",
                                        url: k.aadhaarDocUrl || "",
                                      })
                                    }
                                    className="px-2.5 py-1 rounded-full bg-[#fff7ed] hover:bg-[#fdebd3] text-[#9a4d17] text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    View Aadhaar
                                  </button>
                                ) : (
                                  <span className="text-[11px] text-[#8f9991]">Not uploaded</span>
                                )}
                              </li>
                            </ol>
                          </div>

                          {/* Right Box: Controls (Delete | Stop / Pause | Tags & Notify) */}
                          <div className="p-3.5 rounded-[14px] bg-white border border-[#e2e7dc] space-y-2.5 text-[12.5px]">
                            <div className="flex items-center justify-between gap-2 border-b border-[#f0f2ec] pb-2">
                              <span className="font-bold text-[#202b24]">Controls</span>
                              {tags.length > 0 && (
                                <div className="flex flex-wrap gap-1">
                                  {tags.map((tag) => (
                                    <span
                                      key={tag}
                                      className="text-[10px] px-2 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] font-bold"
                                    >
                                      #{tag}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>

                            {/* Primary Controls: Delete & Stop / Pause */}
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteVendorOwner(false);
                                  setDeleteVendorTarget(k);
                                }}
                                className="px-3.5 py-1.5 rounded-[9px] border border-[#e7b9b2] bg-[#fdf2f0] hover:bg-[#fae3df] text-[#b9493f] text-[12px] font-bold cursor-pointer"
                              >
                                Delete
                              </button>

                              {k.status === "LIVE" ? (
                                <button
                                  type="button"
                                  onClick={() => updateKitchenStatus(k.id, "SUSPENDED")}
                                  className="px-3.5 py-1.5 rounded-[9px] border border-[#f2cca8] bg-[#fff7ed] hover:bg-[#fdebd3] text-[#9a4d17] text-[12px] font-bold cursor-pointer"
                                >
                                  Stop / Pause
                                </button>
                              ) : k.status === "SUSPENDED" ? (
                                <button
                                  type="button"
                                  onClick={() => updateKitchenStatus(k.id, "LIVE")}
                                  className="px-3.5 py-1.5 rounded-[9px] bg-[#617947] hover:bg-[#4f6439] text-white text-[12px] font-bold cursor-pointer"
                                >
                                  Go Live / Resume
                                </button>
                              ) : null}

                              {k.status === "LIVE" && (
                                <>
                                  <a
                                    href={`https://wa.me/${(k.phone || "").replace(/\D/g, "")}?text=${encodeURIComponent(
                                      `Namaste! Your Khaanawal "${k.name}" is now verified and approved on Khaanawal.com. You can now log in to your Seller Dashboard with your registered email/mobile and password.`
                                    )}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-3 py-1.5 rounded-[9px] bg-[#edf1e6] hover:bg-[#e2e9d6] border border-[#c6d3b6] text-[#4f6439] text-[12px] font-bold"
                                  >
                                    WhatsApp Seller
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(
                                        `Your Khaanawal "${k.name}" is approved! Log in to your Seller Dashboard at ${window.location.origin}/vendor`
                                      );
                                      setToast(`Copied dashboard login update message for ${k.name}.`);
                                    }}
                                    className="px-3 py-1.5 rounded-[9px] bg-[#fbfcf9] border border-[#e7e9e2] text-[#536058] text-[12px] font-semibold cursor-pointer hover:border-[#617947]"
                                  >
                                    Copy Login Link
                                  </button>
                                </>
                              )}
                            </div>

                            <input
                              value={tagInputs[k.id] || ""}
                              onChange={(e) =>
                                setTagInputs((p) => ({ ...p, [k.id]: e.target.value }))
                              }
                              placeholder="Recommend tags (comma separated)"
                              className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-[#fbfcf9]"
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
                );
              })()}

              {/* Advance Orders Tab (Filtered by Advance Requests / Paid Orders KPIs + Top Search/City) */}
              {adminTab === "orders" && (() => {
                const q = adminSearch.trim().toLowerCase();
                const filteredOrders = data.orders.filter((o) => {
                  if (adminOrderFilter === "PAID" && o.paymentStatus !== "PAID") return false;
                  if (adminOrderFilter === "PENDING" && o.paymentStatus === "PAID") return false;
                  if (
                    adminCityFilter !== "ALL" &&
                    String(o.khanawal?.city || "").trim().toLowerCase() !== adminCityFilter.toLowerCase()
                  ) {
                    return false;
                  }
                  if (q) {
                    const haystack = [
                      o.orderCode,
                      o.status,
                      o.paymentStatus,
                      o.paymentRef,
                      o.arrivalWindow,
                      o.khanawal?.name,
                      o.khanawal?.city,
                      o.customer?.name,
                      o.customer?.phone,
                    ]
                      .filter(Boolean)
                      .join(" ")
                      .toLowerCase();
                    if (!haystack.includes(q)) return false;
                  }
                  return true;
                });
                const paidOrderTotal = filteredOrders
                  .filter((o) => o.paymentStatus === "PAID")
                  .reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

                return (
                  <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="font-playfair font-bold text-[24px] m-0">
                          Advance Requests &amp; Paid Orders
                        </h2>
                        <p className="text-[12.5px] text-[#738078] m-0 mt-0.5">
                          Showing {filteredOrders.length} orders · Paid order volume: ₹{paidOrderTotal.toLocaleString("en-IN")}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(
                          [
                            { id: "ALL", label: `All Requests (${data.orders.length})` },
                            {
                              id: "PAID",
                              label: `Paid Orders (${data.orders.filter((o) => o.paymentStatus === "PAID").length})`,
                            },
                            {
                              id: "PENDING",
                              label: `Unpaid / Pending (${data.orders.filter((o) => o.paymentStatus !== "PAID").length})`,
                            },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setAdminOrderFilter(f.id)}
                            className={`px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer border transition ${
                              adminOrderFilter === f.id
                                ? "bg-[#617947] text-white border-[#617947]"
                                : "bg-[#f4f7ef] text-[#4f6439] border-[#dde5d2] hover:bg-[#e8efe0]"
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredOrders.length === 0 ? (
                      <div className="text-[13px] text-[#738078] p-5 rounded-[14px] border border-dashed border-[#e7e9e2] text-center">
                        No advance orders match this filter.
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {filteredOrders.map((o) => (
                          <div
                            key={o.id}
                            className="p-3.5 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] flex flex-wrap items-center justify-between gap-3 text-[13px]"
                          >
                            <div className="space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <b className="text-[#202b24]">{o.orderCode}</b>
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#f4f7ef] text-[#617947] border border-[#c6d3b6]">
                                  {o.status}
                                </span>
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                                    o.paymentStatus === "PAID"
                                      ? "bg-[#edf1e6] border-[#c6d3b6] text-[#617947]"
                                      : "bg-[#fff7ed] border-[#f2cca8] text-[#9a4d17]"
                                  }`}
                                >
                                  {o.paymentStatus}
                                </span>
                              </div>
                              <div className="text-[12.5px] text-[#536058]">
                                <b>{o.khanawal?.name || "Kitchen"}</b>
                                {o.khanawal?.city ? ` (${o.khanawal.city})` : ""} · Customer:{" "}
                                {o.customer?.name || "Guest"} ({o.customer?.phone || "N/A"}) ·{" "}
                                {o.arrivalWindow}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="font-bold text-[15px] text-[#617947]">
                                ₹{o.totalAmount}
                              </div>
                              <div className="text-[11px] text-[#738078]">
                                {o.paymentRef ? `Ref: ${o.paymentRef}` : o.orderChannel} ·{" "}
                                {new Date(o.createdAt).toLocaleDateString("en-IN")}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </section>
                );
              })()}

              {/* Review & Video Moderation */}
              {adminTab === "reviews" && (() => {
                const q = adminSearch.trim().toLowerCase();
                const filteredReviews = data.reviews.filter((rev) => {
                  if (
                    adminCityFilter !== "ALL" &&
                    !String(rev.khanawal.area || "")
                      .toLowerCase()
                      .includes(adminCityFilter.toLowerCase())
                  ) {
                    const shopCity = data.khanawals.find((x) => x.id === rev.khanawal.id)?.city;
                    if (!shopCity || shopCity.toLowerCase() !== adminCityFilter.toLowerCase()) {
                      return false;
                    }
                  }
                  if (q) {
                    const haystack = [
                      rev.khanawal.name,
                      rev.khanawal.area,
                      rev.authorName,
                      rev.comment,
                      rev.moderationStatus,
                      rev.emojiSentiment,
                    ]
                      .filter(Boolean)
                      .join(" ")
                      .toLowerCase();
                    if (!haystack.includes(q)) return false;
                  }
                  return true;
                });
                return (
                <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                  <h2 className="font-playfair font-bold text-[22px] m-0">
                    Review Check &amp; Video Moderation ({filteredReviews.length})
                  </h2>
                  {filteredReviews.length === 0 ? (
                    <div className="text-[13px] text-[#738078] p-4 rounded-[12px] border border-dashed border-[#e7e9e2] text-center">
                      No reviews match this search/filter.
                    </div>
                  ) : filteredReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-3 rounded-[12px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-1.5"
                    >
                      <div className="flex justify-between text-[13px]">
                        <b>
                          {rev.khanawal.name} · {rev.authorName} ({rev.emojiSentiment})
                        </b>
                        <span className="font-bold text-[#617947]">{rev.moderationStatus}</span>
                      </div>
                      <p className="text-[13px] text-[#536058] m-0">{rev.comment}</p>
                      {rev.videoUrl && (
                        <div className="text-[11px] text-[#617947] font-semibold">
                          🎥 Attached Review Video: {rev.videoUrl}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex gap-2">
                          {(["APPROVED", "FLAGGED", "HIDDEN"] as const).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => moderateReview(rev.id, st)}
                              className={`px-2.5 py-1 rounded-[7px] text-[11px] font-bold border cursor-pointer ${rev.moderationStatus === st
                                ? "bg-[#617947] text-white border-[#617947]"
                                : "bg-white border-[#e7e9e2] text-[#536058]"
                                }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteReview(rev.id)}
                          className="px-3 py-1 rounded-[7px] text-[11px] font-bold border border-[#e7b9b2] bg-[#fdf2f0] text-[#b9493f] hover:bg-[#fbe5e1] cursor-pointer"
                        >
                          Delete Review
                        </button>
                      </div>
                    </div>
                  ))}
                </section>
                );
              })()}

              {/* System Audit Log */}
              {adminTab === "audit" && (() => {
                const q = adminSearch.trim().toLowerCase();
                const filteredAuditLogs = q
                  ? data.auditLogs.filter((log) =>
                      `${log.action} ${log.actorRole} ${log.entityType} ${log.entityId}`
                        .toLowerCase()
                        .includes(q)
                    )
                  : data.auditLogs;
                return (
                <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                  <h2 className="font-playfair font-bold text-[22px] m-0">
                    System Audit Log ({filteredAuditLogs.length})
                  </h2>
                  <div className="max-h-[460px] overflow-auto space-y-2">
                    {filteredAuditLogs.map((log) => (
                      <div
                        key={log.id}
                        className="p-2.5 rounded-[10px] border border-[#e7e9e2] text-[12px] bg-[#fbfcf9]"
                      >
                        <div className="flex justify-between font-bold">
                          <span className="text-[#617947]">{log.action}</span>
                          <span className="text-[#738078]">
                            {new Date(log.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <div className="text-[#536058]">
                          {log.actorRole} · {log.entityType} ({log.entityId.slice(0, 12)})
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                );
              })()}

              {/* SECTION: PROMO CODES (FIRST 6 MONTHS FREE) */}
              {adminTab === "promos" && (
                <section className="space-y-4">
                  <div className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                    <div>
                      <h2 className="font-playfair font-bold text-[24px] m-0">
                        Promo Codes · Free Plan Activation
                      </h2>
                      <p className="text-[13px] text-[#536058] mt-1 mb-0">
                        Generate exclusive promo codes for selected Khaanawal owners. Applying a valid code makes their subscription plan (<b>6 Months ₹1,000</b> or <b>1 Year ₹2,000</b>) <b>FREE (₹0)</b> — single-use by default or locked to a specific phone number so only the person you share it with can redeem it.
                      </p>
                    </div>

                    <form
                      onSubmit={handleCreatePromo}
                      className="p-4 rounded-[16px] bg-[#f8faf4] border border-[#dce4d0] space-y-3"
                    >
                      <div className="text-[13px] font-bold text-[#202b24]">
                        Generate New First-6-Months Free Promo Code
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-[12.5px]">
                        <div>
                          <label className="block font-semibold mb-1 text-[#35423a]">
                            Custom Code (optional)
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              value={promoCodeInput}
                              onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                              placeholder="Leave blank to auto-generate"
                              className="flex-1 min-w-0 p-2 border border-[#c6d3b6] rounded-[9px] bg-white font-mono uppercase"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
                                const seg = () =>
                                  Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
                                setPromoCodeInput(`KHW-${seg()}-${seg()}`);
                              }}
                              className="px-2.5 py-1.5 rounded-[9px] bg-white border border-[#c6d3b6] text-[#4f6439] font-bold text-[11.5px] cursor-pointer hover:bg-[#edf1e6]"
                            >
                              Random
                            </button>
                          </div>
                        </div>

                        <div>
                          <label className="block font-semibold mb-1 text-[#35423a]">
                            Recipient Name / Shop Note
                          </label>
                          <input
                            value={promoRecipientLabel}
                            onChange={(e) => setPromoRecipientLabel(e.target.value)}
                            placeholder="e.g. Samarth Khanawal / Ramesh"
                            className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1 text-[#35423a]">
                            Lock to Phone Number (optional)
                          </label>
                          <input
                            value={promoRecipientPhone}
                            onChange={(e) => setPromoRecipientPhone(e.target.value)}
                            placeholder="+9198XXXXXXXX (only this number can apply)"
                            className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1 text-[#35423a]">
                            Max Redemptions
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={promoMaxUses}
                            onChange={(e) => setPromoMaxUses(e.target.value)}
                            className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                          />
                        </div>

                        <div>
                          <label className="block font-semibold mb-1 text-[#35423a]">
                            Valid For (Days, blank = never expires)
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={365}
                            value={promoExpiryDays}
                            onChange={(e) => setPromoExpiryDays(e.target.value)}
                            placeholder="30"
                            className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                          />
                        </div>

                        <div className="flex items-end">
                          <button
                            type="submit"
                            disabled={savingPromo}
                            className="w-full py-2.5 px-4 rounded-[10px] bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[13px] cursor-pointer disabled:opacity-60"
                          >
                            {savingPromo ? "Generating..." : "Generate Free Promo Code"}
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>

                  <div className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                    <h3 className="font-playfair font-bold text-[20px] m-0">
                      Issued Promo Codes ({promoCodes.length})
                    </h3>
                    {promoCodes.length === 0 ? (
                      <p className="text-[13px] text-[#738078]">
                        No promo codes created yet. Generate one above to share a free First 6 Months plan with a selected Khaanawal owner.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {promoCodes.map((p) => {
                          const expired = Boolean(p.expiresAt && nowMs > 0 && new Date(p.expiresAt).getTime() <= nowMs);
                          const exhausted = p.usedCount >= p.maxUses;
                          const statusLabel = !p.isActive
                            ? "DISABLED"
                            : expired
                            ? "EXPIRED"
                            : exhausted
                            ? "REDEEMED"
                            : "ACTIVE";
                          const waText = encodeURIComponent(
                            `Namaskar${p.assignedToLabel ? ` ${p.assignedToLabel}` : ""}! Here is your exclusive Khaanawal First 6 Months FREE promo code: *${p.code}*. Apply this code during Khaanawal registration/plan payment to get your First 6 Months plan FREE (₹0 instead of ₹200).`
                          );
                          return (
                            <div
                              key={p.id}
                              className="p-3.5 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] flex flex-wrap items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono font-extrabold text-[14.5px] px-2.5 py-0.5 rounded-[8px] bg-[#edf1e6] border border-[#c6d3b6] text-[#202b24]">
                                    {p.code}
                                  </span>
                                  <span
                                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                      statusLabel === "ACTIVE"
                                        ? "bg-[#edf1e6] text-[#4f6439]"
                                        : statusLabel === "REDEEMED"
                                        ? "bg-[#eef4ff] text-[#3264b8]"
                                        : "bg-[#fdf2f0] text-[#b9493f]"
                                    }`}
                                  >
                                    {statusLabel}
                                  </span>
                                  <span className="text-[12px] font-semibold text-[#536058]">
                                    Uses: {p.usedCount} / {p.maxUses}
                                  </span>
                                  {p.assignedToLabel && (
                                    <span className="text-[12px] text-[#35423a]">
                                      · For: <b>{p.assignedToLabel}</b>
                                    </span>
                                  )}
                                  {p.assignedPhone && (
                                    <span className="text-[11.5px] px-2 py-0.5 rounded-full bg-white border border-[#e7e9e2] text-[#536058]">
                                      Locked: {p.assignedPhone}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11.5px] text-[#738078]">
                                  Created {new Date(p.createdAt).toLocaleString()}
                                  {p.expiresAt
                                    ? ` · Expires ${new Date(p.expiresAt).toLocaleDateString()}`
                                    : " · No expiry"}
                                  {p.redemptions && p.redemptions.length > 0 && (
                                    <>
                                      {" "}
                                      · Redeemed by:{" "}
                                      <b className="text-[#4f6439]">
                                        {p.redemptions
                                          .map((r) => r.shopName || r.khanawalId || "Vendor")
                                          .join(", ")}
                                      </b>
                                    </>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(p.code);
                                    setToast(`Copied promo code ${p.code}`);
                                  }}
                                  className="px-3 py-1.5 rounded-[9px] bg-white border border-[#c6d3b6] text-[#4f6439] text-[12px] font-bold cursor-pointer hover:bg-[#edf1e6]"
                                >
                                  Copy
                                </button>
                                <a
                                  href={
                                    p.assignedPhone
                                      ? `https://wa.me/${p.assignedPhone.replace(/\D/g, "")}?text=${waText}`
                                      : `https://wa.me/?text=${waText}`
                                  }
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3 py-1.5 rounded-[9px] bg-[#edf1e6] border border-[#c6d3b6] text-[#4f6439] text-[12px] font-bold hover:bg-[#e1e8d5]"
                                >
                                  WhatsApp Share
                                </a>
                                <button
                                  type="button"
                                  onClick={() => handleTogglePromo(p)}
                                  className="px-3 py-1.5 rounded-[9px] bg-white border border-[#e7e9e2] text-[#35423a] text-[12px] font-semibold cursor-pointer hover:bg-[#f4f7ef]"
                                >
                                  {p.isActive ? "Disable" : "Enable"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeletePromo(p)}
                                  className="px-3 py-1.5 rounded-[9px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#b9493f] text-[12px] font-bold cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )}

              {process.env.NEXT_PUBLIC_ENABLE_OTP === "true" && adminTab === "notifications" && (
                <section className="space-y-5">
                  {/* Metrics & Provider Status (Zero OTP exposure) */}
                  <div className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h2 className="font-playfair font-bold text-[22px] m-0">
                          Notifications &amp; Verification Overview
                        </h2>
                        <p className="text-[12.5px] text-[#738078] m-0 mt-0.5">
                          Monitor verification metrics, WhatsApp/SMS delivery logs, failures &amp; DLT templates.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleProcessQueueNow}
                        className="px-4 py-2 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[12px] cursor-pointer"
                      >
                        ↻ Process Pending Queue
                      </button>
                    </div>

                    {notifyData ? (
                      <>
                        <div className="flex flex-wrap gap-2 text-[11.5px] font-bold">
                          <span className={`px-3 py-1 rounded-full border ${notifyData.metrics.verifyConfigured ? "bg-[#edf1e6] border-[#c6d3b6] text-[#4f6439]" : "bg-[#fff7ed] border-[#f2cca8] text-[#9a4d17]"}`}>
                            Verify OTP: {notifyData.metrics.verifyConfigured ? "Configured ✓" : "Env Missing"}
                          </span>
                          <span className={`px-3 py-1 rounded-full border ${notifyData.metrics.whatsappConfigured ? "bg-[#edf1e6] border-[#c6d3b6] text-[#4f6439]" : "bg-[#fff7ed] border-[#f2cca8] text-[#9a4d17]"}`}>
                            WhatsApp Sender: {notifyData.metrics.whatsappConfigured ? "Configured ✓" : "Env Missing"}
                          </span>
                          <span className={`px-3 py-1 rounded-full border ${notifyData.metrics.smsConfigured ? "bg-[#edf1e6] border-[#c6d3b6] text-[#4f6439]" : "bg-[#fff7ed] border-[#f2cca8] text-[#9a4d17]"}`}>
                            SMS Sender: {notifyData.metrics.smsConfigured ? "Configured ✓" : "Env Missing"}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                          <div className="p-3.5 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2]">
                            <div className="text-[11px] font-bold uppercase text-[#738078]">OTP Sends / Verified</div>
                            <div className="font-playfair font-bold text-[22px] text-[#617947]">
                              {notifyData.metrics.totalOtpSends} / {notifyData.metrics.totalOtpVerified}
                            </div>
                          </div>
                          <div className="p-3.5 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2]">
                            <div className="text-[11px] font-bold uppercase text-[#738078]">OTP Failures / Locked</div>
                            <div className="font-playfair font-bold text-[22px] text-[#9a4d17]">
                              {notifyData.metrics.totalOtpAttemptsFailed} / {notifyData.metrics.lockedOtpCount}
                            </div>
                          </div>
                          <div className="p-3.5 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2]">
                            <div className="text-[11px] font-bold uppercase text-[#738078]">Orders / Cancelled</div>
                            <div className="font-playfair font-bold text-[22px] text-[#202b24]">
                              {notifyData.metrics.ordersTotal} / {notifyData.metrics.ordersCancelled}
                            </div>
                          </div>
                          <div className="p-3.5 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2]">
                            <div className="text-[11px] font-bold uppercase text-[#738078]">Delivered / Failed Logs</div>
                            <div className="font-playfair font-bold text-[22px] text-[#617947]">
                              {notifyData.metrics.logsDelivered} / <span className="text-[#b9493f]">{notifyData.metrics.logsFailed + notifyData.metrics.jobsFailed}</span>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="text-[13px] text-[#738078]">Loading notification metrics...</div>
                    )}
                  </div>

                  {/* Templates & Enabled Channels Config */}
                  {notifyData && (
                    <div className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                      <h3 className="font-playfair font-bold text-[20px] m-0">
                        Event Templates &amp; Enabled Channels
                      </h3>
                      <div className="space-y-3">
                        {notifyData.configs.map((cfg) => {
                          const draft = configDrafts[cfg.eventType] || cfg;
                          return (
                            <div
                              key={cfg.eventType}
                              className="p-3.5 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2] space-y-2.5 text-[12.5px]"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <b className="text-[13px] text-[#202b24]">{cfg.eventType}</b>
                                <div className="flex flex-wrap items-center gap-3">
                                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold">
                                    <input
                                      type="checkbox"
                                      checked={draft.enabled}
                                      onChange={(e) =>
                                        setConfigDrafts((p) => ({
                                          ...p,
                                          [cfg.eventType]: { ...draft, enabled: e.target.checked },
                                        }))
                                      }
                                      className="accent-[#617947]"
                                    />
                                    Enabled
                                  </label>
                                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold">
                                    <input
                                      type="checkbox"
                                      checked={draft.allowWhatsapp}
                                      onChange={(e) =>
                                        setConfigDrafts((p) => ({
                                          ...p,
                                          [cfg.eventType]: { ...draft, allowWhatsapp: e.target.checked },
                                        }))
                                      }
                                      className="accent-[#617947]"
                                    />
                                    WhatsApp
                                  </label>
                                  <label className="inline-flex items-center gap-1 cursor-pointer font-semibold">
                                    <input
                                      type="checkbox"
                                      checked={draft.allowSmsFallback}
                                      onChange={(e) =>
                                        setConfigDrafts((p) => ({
                                          ...p,
                                          [cfg.eventType]: { ...draft, allowSmsFallback: e.target.checked },
                                        }))
                                      }
                                      className="accent-[#617947]"
                                    />
                                    SMS Fallback
                                  </label>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                <input
                                  value={draft.whatsappContentSid || ""}
                                  onChange={(e) =>
                                    setConfigDrafts((p) => ({
                                      ...p,
                                      [cfg.eventType]: { ...draft, whatsappContentSid: e.target.value },
                                    }))
                                  }
                                  placeholder="Twilio WhatsApp ContentSid (HX...)"
                                  className="p-2 border border-[#e7e9e2] rounded-[9px] bg-white text-[12px]"
                                />
                                <input
                                  value={draft.dltTemplateId || ""}
                                  onChange={(e) =>
                                    setConfigDrafts((p) => ({
                                      ...p,
                                      [cfg.eventType]: { ...draft, dltTemplateId: e.target.value },
                                    }))
                                  }
                                  placeholder="Indian DLT Template ID"
                                  className="p-2 border border-[#e7e9e2] rounded-[9px] bg-white text-[12px]"
                                />
                              </div>

                              <div className="flex flex-wrap gap-2 items-center">
                                <input
                                  value={draft.smsBodyTemplate}
                                  onChange={(e) =>
                                    setConfigDrafts((p) => ({
                                      ...p,
                                      [cfg.eventType]: { ...draft, smsBodyTemplate: e.target.value },
                                    }))
                                  }
                                  className="flex-1 min-w-[240px] p-2 border border-[#e7e9e2] rounded-[9px] bg-white text-[12px]"
                                />
                                <button
                                  type="button"
                                  disabled={savingConfigKey === cfg.eventType}
                                  onClick={() => saveNotificationConfig(cfg.eventType)}
                                  className="px-3.5 py-2 rounded-[9px] bg-[#617947] text-white font-bold text-[12px] cursor-pointer disabled:opacity-60"
                                >
                                  {savingConfigKey === cfg.eventType ? "Saving..." : "Save Template"}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Delivery Logs & Failed Jobs */}
                  {notifyData && (
                    <div className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                      <h3 className="font-playfair font-bold text-[20px] m-0">
                        Delivery Logs &amp; Failed Messages ({notifyData.logs.length})
                      </h3>
                      {notifyData.logs.length === 0 && notifyData.jobs.length === 0 ? (
                        <p className="text-[13px] text-[#738078]">No notifications dispatched yet.</p>
                      ) : (
                        <div className="space-y-2 max-h-[380px] overflow-auto">
                          {notifyData.jobs
                            .filter((j) => j.status === "FAILED" || j.status === "PENDING")
                            .map((j) => (
                              <div
                                key={j.id}
                                className="p-2.5 rounded-[10px] border border-[#f2cca8] bg-[#fff7ed] text-[12px] flex flex-wrap justify-between gap-2"
                              >
                                <span>
                                  <b>JOB · {j.eventType}</b> ({j.channel}) · Status: <b>{j.status}</b> (attempts: {j.attempts})
                                  {j.lastError ? ` · ${j.lastError}` : ""}
                                </span>
                                <span className="text-[#738078]">{new Date(j.scheduledFor).toLocaleString()}</span>
                              </div>
                            ))}
                          {notifyData.logs.map((l) => (
                            <div
                              key={l.id}
                              className={`p-2.5 rounded-[10px] border text-[12px] flex flex-wrap justify-between gap-2 ${
                                ["failed", "undelivered"].includes(l.status)
                                  ? "border-[#e7b9b2] bg-[#fdf2f0]"
                                  : "border-[#e7e9e2] bg-[#fbfcf9]"
                              }`}
                            >
                              <span>
                                <b>{l.eventType}</b> · {l.channel} · {l.recipientMasked} ·{" "}
                                <b className="uppercase">{l.status}</b>
                                {l.twilioMessageSid ? ` (${l.twilioMessageSid})` : ""}
                                {l.errorMessage ? ` · ${l.errorCode || ""} ${l.errorMessage}` : ""}
                              </span>
                              <span className="text-[#738078]">{new Date(l.createdAt).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}
                </div>
              </div>
            </>
          )}
        </main>
      )}

      {previewDoc && (
        <div
          className="fixed inset-0 bg-[#17221db0] flex items-center justify-center p-4 z-30"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewDoc(null);
          }}
        >
          <div className="bg-white rounded-[22px] w-[min(680px,100%)] max-h-[90vh] overflow-auto p-5 space-y-4 shadow-2xl">
            <div className="flex justify-between items-start gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#617947]">
                  Food Safety Verification
                </div>
                <h3 className="font-playfair font-bold text-[22px] m-0">{previewDoc.title}</h3>
                <div className="text-[12px] text-[#738078]">{previewDoc.name}</div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="bg-[#f1f3ed] rounded-[9px] w-8 h-8 text-[18px] text-[#536058] cursor-pointer"
              >
                ×
              </button>
            </div>

            {previewDoc.url.startsWith("data:image/") ||
              /\.(png|jpe?g|webp|gif)(\?|$)/i.test(previewDoc.url) ? (
              <img
                src={previewDoc.url}
                alt={previewDoc.name}
                className="w-full max-h-[60vh] object-contain rounded-[12px] border border-[#e7e9e2] bg-[#fbfcf9]"
              />
            ) : (
              <div className="p-5 rounded-[14px] bg-[#f8faf6] border border-[#e7e9e2] text-center space-y-3">
                <div className="text-[14px] font-semibold">📄 {previewDoc.name}</div>
                <a
                  href={previewDoc.url}
                  target="_blank"
                  rel="noreferrer"
                  download={previewDoc.name}
                  className="inline-block bg-[#617947] text-white px-5 py-2.5 rounded-full text-[13px] font-bold"
                >
                  Open / Download Food Safety Document ↗
                </a>
              </div>
            )}
          </div>
        </div>
      )}
      {deleteVendorTarget && (
        <div
          className="fixed inset-0 bg-[#17221db0] flex items-center justify-center p-4 z-30"
          onClick={(e) => {
            if (e.target === e.currentTarget && !deletingVendor) setDeleteVendorTarget(null);
          }}
        >
          <div className="bg-white rounded-[22px] w-[min(480px,100%)] p-6 space-y-4 shadow-2xl border border-[#e7e9e2]">
            <div className="flex justify-between items-start gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#b9493f]">
                  Permanent Action
                </div>
                <h3 className="font-playfair font-bold text-[22px] m-0 text-[#202b24]">
                  Delete Vendor &ldquo;{deleteVendorTarget.name}&rdquo;?
                </h3>
              </div>
              <button
                type="button"
                disabled={deletingVendor}
                onClick={() => setDeleteVendorTarget(null)}
                className="bg-[#f1f3ed] rounded-[9px] w-8 h-8 text-[18px] text-[#536058] cursor-pointer"
              >
                ×
              </button>
            </div>

            <p className="text-[13px] text-[#536058] m-0 leading-[1.55]">
              This will permanently remove <b>{deleteVendorTarget.name}</b> ({deleteVendorTarget.area},{" "}
              {deleteVendorTarget.city}) along with all its menu items, reviews, carousel ads, and
              order records. This cannot be undone.
            </p>

            <label className="flex items-start gap-2.5 p-3 rounded-[12px] bg-[#fdf2f0] border border-[#e7b9b2] text-[12.5px] text-[#7c2e26] cursor-pointer">
              <input
                type="checkbox"
                checked={deleteVendorOwner}
                onChange={(e) => setDeleteVendorOwner(e.target.checked)}
                className="mt-0.5 accent-[#b9493f]"
              />
              <span>
                Also delete this vendor&apos;s user login account ({deleteVendorTarget.phone}) if it has no customer orders or other shops.
              </span>
            </label>

            <div className="flex flex-wrap justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingVendor}
                onClick={() => setDeleteVendorTarget(null)}
                className="px-4 py-2 rounded-full border border-[#e7e9e2] bg-white text-[#35423a] text-[13px] font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingVendor}
                onClick={handleConfirmDeleteVendor}
                className="px-5 py-2 rounded-full bg-[#b9493f] hover:bg-[#9c3a31] text-white text-[13px] font-bold cursor-pointer disabled:opacity-60"
              >
                {deletingVendor ? "Deleting..." : "Permanently Delete Vendor"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

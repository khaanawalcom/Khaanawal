"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import { AuthPanel } from "@/components/LoginModal";
import { apiFetch, clearStoredAuth, getStoredToken } from "@/lib/api";
import { usePersistedLang } from "@/lib/i18n";
import { compressImageToDataUrl } from "@/lib/imageUpload";
import { AdCampaign, CityItem, Khanawal, Order, Review, User } from "@/lib/types";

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
  ctaLabel: "Visit Khanaval",
  ctaType: "KHANAWAL",
  khanawalId: "",
  mealType: "all",
  city: "All",
  sortOrder: "",
  isActive: true,
  translations: { mr: { ...EMPTY_LANG_COPY }, hi: { ...EMPTY_LANG_COPY } },
};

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
  };
  khanawals: Khanawal[];
  orders: Order[];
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
  const [previewDoc, setPreviewDoc] = useState<{ title: string; name: string; url: string } | null>(null);
  const [toast, setToast] = useState("");
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [tagInputs, setTagInputs] = useState<Record<string, string>>({});
  const [adminTab, setAdminTab] = useState<"applications" | "cities" | "carousel" | "reviews" | "audit">("applications");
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
    if (getStoredToken()) {
      apiFetch<{ user: User }>("/api/auth/me")
        .then((res) => setUser(res.user))
        .catch(() => clearStoredAuth())
        .finally(() => setAuthChecked(true));
    } else {
      setAuthChecked(true);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    try {
      const res = await apiFetch<AdminOverview>("/api/admin/overview");
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user?.role === "ADMIN") {
      setLoading(true);
      loadOverview();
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
        planBillingCycle: cycles[id] || "MONTHLY",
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
          ? "Payment verified & Khanaval approved — Seller can now log in to their full dashboard!"
          : "Application approved (awaiting fee confirmation)."
        : "Application marked not approved."
    );
    await loadOverview();
  }

  async function confirmFee(id: string) {
    const planBillingCycle = cycles[id] || "MONTHLY";
    await apiFetch(`/api/admin/khanawals/${id}/confirm-fee`, {
      method: "POST",
      body: JSON.stringify({ planBillingCycle }),
    });
    setToast(`Platform fee confirmed (${planBillingCycle} renewal) — Khanaval is now LIVE!`);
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
    setToast(`Khanaval status set to ${status}.`);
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
                ctaLabel: nextId && picked ? `Visit ${picked.name}` : "List your Khanaval",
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
                Khanaval Admin Panel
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

          {loading || !data ? (
            <p className="text-[#738078]">Loading Admin overview...</p>
          ) : (
            <>
              {/* Pilot Measures */}
              <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {[
                  { label: "Applications reviewed", val: data.pilotMeasures.applicationsReviewed },
                  { label: "Pending review", val: data.pilotMeasures.pendingApplications },
                  { label: "Vendors live", val: data.pilotMeasures.vendorsLive },
                  { label: "Advance requests", val: data.pilotMeasures.totalOrders },
                  { label: "Paid orders", val: data.pilotMeasures.paidOrders },
                  { label: "Avg rating", val: `★ ${data.pilotMeasures.avgRating}` },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white border border-[#e7e9e2] rounded-[16px] p-4"
                  >
                    <div className="text-[11px] font-semibold text-[#738078] uppercase">
                      {kpi.label}
                    </div>
                    <div className="font-playfair font-bold text-[26px] text-[#617947] mt-1">
                      {kpi.val}
                    </div>
                  </div>
                ))}
              </section>

              {/* Admin Workspace Tabs */}
              <nav
                aria-label="Admin dashboard sections"
                className="flex items-center gap-2 overflow-x-auto pb-1 border-b border-[#e5ebe0]"
              >
                {(
                  [
                    { id: "applications", label: "Vendors & Approvals" },
                    { id: "cities", label: "Popular Cities" },
                    { id: "carousel", label: "Hero Carousel" },
                    { id: "reviews", label: "Reviews & Videos" },
                    { id: "audit", label: "Audit Log" },
                  ] as const
                ).map((tab) => {
                  const active = adminTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setAdminTab(tab.id)}
                      className={`shrink-0 px-4 py-2 rounded-t-[14px] text-[13px] font-bold transition-all cursor-pointer border border-b-0 ${
                        active
                          ? "bg-[#617947] text-white border-[#617947] shadow-[0_4px_12px_#61794725]"
                          : "bg-[#f4f7ef] text-[#4f6439] border-[#dde5d2] hover:bg-[#e8efe0]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </nav>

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
                                    : "Open List Your Khanaval Modal"}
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
              {adminTab === "applications" && (
              <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                <h2 className="font-playfair font-bold text-[24px] m-0">
                  Vendor Enrollment, Fee Renewal &amp; Review Check
                </h2>
                <div className="space-y-3">
                  {data.khanawals.map((k) => {
                    let tags: string[] = [];
                    try {
                      tags = JSON.parse(k.adminTagsJson || "[]");
                    } catch {
                      tags = [];
                    }
                    return (
                      <div
                        key={k.id}
                        className="p-4 rounded-[16px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-3"
                      >
                        <div className="flex flex-wrap justify-between items-start gap-2">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-bold text-[17px] m-0">{k.name}</h3>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${k.status === "LIVE"
                                  ? "bg-[#edf1e6] text-[#617947]"
                                  : k.status === "PENDING_REVIEW"
                                    ? "bg-[#fff7ed] text-[#9a4d17]"
                                    : k.status === "SUSPENDED" || k.status === "NOT_APPROVED"
                                      ? "bg-[#fdf2f0] text-[#b9493f]"
                                      : "bg-[#eef4ff] text-[#3264b8]"
                                  }`}
                              >
                                {k.status}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                                  k.onboardingTier === "TEAM_1500"
                                    ? "bg-[#edf1e6] border-[#c6d3b6] text-[#617947]"
                                    : "bg-white border-[#e7e9e2] text-[#536058]"
                                }`}
                              >
                                {k.onboardingTier === "TEAM_1500"
                                  ? "👥 Fill by Team (₹1,500)"
                                  : "📝 Self Fill (₹500)"}
                              </span>
                              <span className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-[#e7e9e2]">
                                AI: {k.aiCheckStatus}
                              </span>
                            </div>
                            <div className="text-[13px] text-[#738078] mt-1">
                              {k.area} · {k.phone} · Tier: {k.onboardingTier} (₹{k.feeAmount}) · Plan:{" "}
                              {k.marketingPlan} · Fee: <b>{k.feeStatus}</b> · Cycle:{" "}
                              <b>{k.planBillingCycle}</b>
                              {k.renewalDate &&
                                ` · Renews: ${new Date(k.renewalDate).toLocaleDateString()}`}
                            </div>
                            {(k.licenseNumber ||
                              k.foodSafetyDocUrl ||
                              k.panNumber ||
                              k.panDocUrl ||
                              k.aadhaarNumber ||
                              k.aadhaarDocUrl) && (
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px]">
                                  {k.licenseNumber && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#e7e9e2] text-[#202b24] font-semibold">
                                      FSSAI: {k.licenseNumber}
                                    </span>
                                  )}
                                  {k.panNumber && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#e7e9e2] text-[#202b24] font-semibold">
                                      PAN: {k.panNumber}
                                    </span>
                                  )}
                                  {k.aadhaarNumber && (
                                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#e7e9e2] text-[#202b24] font-semibold">
                                      Aadhaar: {k.aadhaarNumber}
                                    </span>
                                  )}
                                  {k.foodSafetyDocUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewDoc({
                                          title: `${k.name} · Food Safety Document`,
                                          name: k.foodSafetyDocName || "Food_Safety_Document",
                                          url: k.foodSafetyDocUrl || "",
                                        })
                                      }
                                      className="px-3 py-1 rounded-full bg-[#edf1e6] hover:bg-[#e2e9d6] text-[#617947] font-bold cursor-pointer"
                                    >
                                      📄 FSSAI Doc
                                    </button>
                                  )}
                                  {k.panDocUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewDoc({
                                          title: `${k.name} · PAN Card`,
                                          name: k.panDocName || "PAN_Card",
                                          url: k.panDocUrl || "",
                                        })
                                      }
                                      className="px-3 py-1 rounded-full bg-[#eef4ff] hover:bg-[#dde9ff] text-[#2c5aa0] font-bold cursor-pointer"
                                    >
                                      🪪 PAN Card
                                    </button>
                                  )}
                                  {k.aadhaarDocUrl && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewDoc({
                                          title: `${k.name} · Aadhaar Card`,
                                          name: k.aadhaarDocName || "Aadhaar_Card",
                                          url: k.aadhaarDocUrl || "",
                                        })
                                      }
                                      className="px-3 py-1 rounded-full bg-[#fff7ed] hover:bg-[#fdebd3] text-[#9a4d17] font-bold cursor-pointer"
                                    >
                                      🪪 Aadhaar Card
                                    </button>
                                  )}
                                </div>
                              )}
                            {k.aiCheckNotes && (
                              <div className="text-[12px] text-[#536058] mt-1">
                                {k.aiCheckNotes}
                              </div>
                            )}
                            {tags.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 mt-2">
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

                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <div className="text-right text-[13px]">
                              <b>★ {k.rating}</b> ({k.reviewCount} reviews)
                            </div>
                            <Link
                              href={`/vendor?khanawalId=${k.id}`}
                              title={`Open Seller Dashboard for ${k.name}`}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-bold transition ${
                                k.onboardingTier === "TEAM_1500" && k.status !== "LIVE"
                                  ? "bg-[#617947] hover:bg-[#4f6439] border-[#617947] text-white"
                                  : "bg-[#edf1e6] hover:bg-[#e2e9d6] border-[#c6d3b6] text-[#617947]"
                              }`}
                            >
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.1"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              >
                                <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                              <span>
                                {k.onboardingTier === "TEAM_1500" && k.status !== "LIVE"
                                  ? "Fill Seller Dashboard"
                                  : "View Dashboard"}
                              </span>
                            </Link>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#e7e9e2]">
                          {k.status === "PENDING_REVIEW" && (
                            <>
                              <button
                                type="button"
                                onClick={() => reviewApp(k.id, "APPROVE", true)}
                                className="bg-[#617947] hover:bg-[#4f6439] text-white px-3.5 py-2 rounded-[9px] text-[12px] font-bold cursor-pointer"
                              >
                                ✓ Verify Payment &amp; Approve (Go Live)
                              </button>
                              <button
                                type="button"
                                onClick={() => reviewApp(k.id, "APPROVE", false)}
                                className="bg-[#edf1e6] border border-[#c6d3b6] text-[#617947] px-3 py-2 rounded-[9px] text-[12px] font-bold cursor-pointer"
                              >
                                Approve (Fee Pending)
                              </button>
                              <input
                                value={rejectReasons[k.id] || ""}
                                onChange={(e) =>
                                  setRejectReasons((p) => ({ ...p, [k.id]: e.target.value }))
                                }
                                placeholder="Reason if rejecting..."
                                className="p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                              />
                              <button
                                type="button"
                                onClick={() => reviewApp(k.id, "REJECT")}
                                className="bg-white border border-[#e7b9b2] text-[#b9493f] px-3 py-2 rounded-[9px] text-[12px] font-bold cursor-pointer"
                              >
                                Not approved
                              </button>
                            </>
                          )}
                          {k.status === "LIVE" && (
                            <div className="flex flex-wrap items-center gap-2">
                              <a
                                href={`https://wa.me/${k.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                                  `Namaste! Your Khanaval "${k.name}" is now verified and approved on Khaanawal.com. You can now log in to your Seller Dashboard with your registered email/mobile and password.`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="bg-[#edf1e6] hover:bg-[#e2e9d6] border border-[#c6d3b6] text-[#617947] px-3 py-1.5 rounded-[9px] text-[12px] font-bold"
                              >
                                💬 Notify Seller (WhatsApp)
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(
                                    `Your Khanaval "${k.name}" is approved! Log in to your Seller Dashboard at ${window.location.origin}/vendor`
                                  );
                                  setToast(`Copied dashboard login update message for ${k.name}.`);
                                }}
                                className="bg-white border border-[#e7e9e2] text-[#536058] px-3 py-1.5 rounded-[9px] text-[12px] font-semibold cursor-pointer hover:border-[#617947]"
                              >
                                📋 Copy Login Update
                              </button>
                            </div>
                          )}

                          {(k.status === "APPROVED_FEE_PENDING" || k.feeStatus === "UNPAID") &&
                            k.status !== "NOT_APPROVED" && (
                              <div className="flex items-center gap-2">
                                <select
                                  value={cycles[k.id] || "MONTHLY"}
                                  onChange={(e) =>
                                    setCycles((p) => ({ ...p, [k.id]: e.target.value }))
                                  }
                                  className="p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                                >
                                  <option value="MONTHLY">Monthly Renewal</option>
                                  <option value="QUARTERLY">Quarterly Renewal</option>
                                  <option value="YEARLY">Yearly Renewal</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() => confirmFee(k.id)}
                                  className="bg-[#617947] text-white px-3.5 py-2 rounded-[9px] text-[12px] font-bold cursor-pointer"
                                >
                                  Confirm Fee &amp; Activate Listing
                                </button>
                              </div>
                            )}

                          {/* Close / Stop Service basis of review & recommendation of tags */}
                          <div className="flex flex-wrap items-center gap-2 ml-auto">
                            <input
                              value={tagInputs[k.id] || ""}
                              onChange={(e) =>
                                setTagInputs((p) => ({ ...p, [k.id]: e.target.value }))
                              }
                              placeholder="Recommend tags (comma sep)"
                              className="p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                            />
                            {k.status === "LIVE" ? (
                              <button
                                type="button"
                                onClick={() => updateKitchenStatus(k.id, "SUSPENDED")}
                                className="bg-white border border-[#e7b9b2] text-[#b9493f] px-3 py-2 rounded-[9px] text-[12px] font-bold cursor-pointer"
                              >
                                Stop / Pause Service
                              </button>
                            ) : k.status === "SUSPENDED" ? (
                              <button
                                type="button"
                                onClick={() => updateKitchenStatus(k.id, "LIVE")}
                                className="bg-[#617947] text-white px-3 py-2 rounded-[9px] text-[12px] font-bold cursor-pointer"
                              >
                                Reactivate Listing
                              </button>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
              )}

              {/* Review & Video Moderation */}
              {adminTab === "reviews" && (
                <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                  <h2 className="font-playfair font-bold text-[22px] m-0">
                    Review Check &amp; Video Moderation
                  </h2>
                  {data.reviews.map((rev) => (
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
                      <div className="flex gap-2 pt-1">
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
                    </div>
                  ))}
                </section>
              )}

              {/* System Audit Log */}
              {adminTab === "audit" && (
                <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                  <h2 className="font-playfair font-bold text-[22px] m-0">
                    System Audit Log
                  </h2>
                  <div className="max-h-[460px] overflow-auto space-y-2">
                    {data.auditLogs.map((log) => (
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
              )}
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
    </div>
  );
}

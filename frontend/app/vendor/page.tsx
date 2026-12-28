"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import ShiftHoursEditor from "@/components/ShiftHoursEditor";
import VendorMapPicker from "@/components/VendorMapPicker";
import VendorOrderDetailsSection, {
  OrderFilterTab,
  VendorOrderKpiStrip,
} from "@/components/VendorOrderDetailsSection";
import { AuthPanel } from "@/components/LoginModal";
import VendorEnrollModal from "@/components/VendorEnrollModal";
import VendorOnboardingGate from "@/components/VendorOnboardingGate";
import { apiFetch, clearStoredAuth, getStoredToken } from "@/lib/api";
import { showToast } from "@/components/Toaster";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { usePersistedLang } from "@/lib/i18n";
import { VENDOR_TRANSLATIONS } from "@/lib/vendorI18n";
import { compressImageToDataUrl } from "@/lib/imageUpload";
import { getYouTubeThumbnailUrl, isVideoMediaUrl } from "@/lib/media";
import { Khanawal, MenuItem, Order, User } from "@/lib/types";
import { useCities } from "@/lib/useCities";

interface VendorSummary {
  id: string;
  slug: string;
  name: string;
  city: string;
  status: string;
}

function playBuzzer() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // Ignore audio context block
  }
}

function speakAlert(text: string) {
  try {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // Ignore speech synthesis errors
  }
}

export default function VendorDashboardPage() {
  const [lang, setLang] = usePersistedLang("en");
  const v = VENDOR_TRANSLATIONS[lang];
  const { cities } = useCities();

  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);

  const [khanawals, setKhanawals] = useState<VendorSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [activeKhanawal, setActiveKhanawal] = useState<Khanawal | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [sidebarPromoInput, setSidebarPromoInput] = useState("");
  const [appliedSidebarPromo, setAppliedSidebarPromo] = useState("");
  const [checkingSidebarPromo, setCheckingSidebarPromo] = useState(false);

  // Alert preferences
  const [buzzerOn, setBuzzerOn] = useState(true);
  const [spokenOn, setSpokenOn] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [orderFilter, setOrderFilter] = useState<OrderFilterTab>("ALL");
  const seenPendingRef = useRef<Set<string>>(new Set());
  const hydratedShopIdRef = useRef<string | null>(null);

  // Full shop profile edit state
  const [shopName, setShopName] = useState("");
  const [description, setDescription] = useState("");
  const [city, setCity] = useState("Pune");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [foodSafetyDocName, setFoodSafetyDocName] = useState("");
  const [foodSafetyDocUrl, setFoodSafetyDocUrl] = useState("");
  const [badgeTag, setBadgeTag] = useState("");
  const [kind, setKind] = useState("veg");
  const [hours, setHours] = useState("");
  const [todaysSpecial, setTodaysSpecial] = useState("");
  const [priceRange, setPriceRange] = useState("");
  const [distanceKm, setDistanceKm] = useState("1.0");
  const [travelTimeMin, setTravelTimeMin] = useState("5");
  const [lat, setLat] = useState("18.5074");
  const [lng, setLng] = useState("73.8077");
  const [mapX, setMapX] = useState(25);
  const [mapY, setMapY] = useState(35);
  const [coverImage, setCoverImage] = useState("");
  const [galleryPhotos, setGalleryPhotos] = useState<string[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState("");
  const [isCallEnabled, setIsCallEnabled] = useState(true);
  const [panNumber, setPanNumber] = useState("");
  const [panDocName, setPanDocName] = useState("");
  const [panDocUrl, setPanDocUrl] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarDocName, setAadhaarDocName] = useState("");
  const [aadhaarDocUrl, setAadhaarDocUrl] = useState("");

  // Admin full control fields inside vendor dashboard
  const [adminShopStatus, setAdminShopStatus] = useState("LIVE");
  const [adminFeeStatus, setAdminFeeStatus] = useState("UNPAID");
  const [adminFeeAmount, setAdminFeeAmount] = useState("200");
  const [adminPlanCycle, setAdminPlanCycle] = useState("PLAN_6M");
  const [adminRenewalDate, setAdminRenewalDate] = useState("");
  const [adminRecommendations, setAdminRecommendations] = useState("");
  const [adminTagsText, setAdminTagsText] = useState("");

  // Menu add/edit state (with image upload & URL!)
  const [newDishName, setNewDishName] = useState("");
  const [newDishPrice, setNewDishPrice] = useState("130");
  const [newDishCategory, setNewDishCategory] = useState("Thali");
  const [newDishImage, setNewDishImage] = useState(
    "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=700&q=80"
  );
  const [newDishSpecial, setNewDishSpecial] = useState(false);

  const [editingDishId, setEditingDishId] = useState<string | null>(null);
  const [editDishName, setEditDishName] = useState("");
  const [editDishPrice, setEditDishPrice] = useState("");
  const [editDishCategory, setEditDishCategory] = useState("Thali");
  const [editDishImage, setEditDishImage] = useState("");
  const [editDishSpecial, setEditDishSpecial] = useState(false);

  // Ad Campaign add/edit state
  const [adHeadline, setAdHeadline] = useState("");
  const [adSubtext, setAdSubtext] = useState("");
  const [adPlanType, setAdPlanType] = useState("FEATURED_DISH");

  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [editAdHeadline, setEditAdHeadline] = useState("");
  const [editAdSubtext, setEditAdSubtext] = useState("");
  const [editAdPlanType, setEditAdPlanType] = useState("FEATURED_DISH");
  const [vendorTab, setVendorTab] = useState<"orders" | "profile" | "menu" | "ads" | "reviews">("orders");
  const [orderRejectReasons, setOrderRejectReasons] = useState<Record<string, string>>({});
  const [savingNotifyPrefs, setSavingNotifyPrefs] = useState(false);

  const [toast, setToastBanner] = useState("");
  const [errorMsg, setErrorMsgBanner] = useState("");
  const setToast = useCallback((msg: string) => {
    setToastBanner(msg);
    if (msg) showToast.success(msg);
  }, []);
  const setErrorMsg = useCallback((msg: string) => {
    setErrorMsgBanner(msg);
    if (msg) showToast.error(msg);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const requestedShop = new URLSearchParams(window.location.search).get("khanawalId");
      if (requestedShop) queueMicrotask(() => setSelectedId(requestedShop));
    }
    if (getStoredToken()) {
      apiFetch<{ user: User }>("/api/auth/me")
        .then((res) => setUser(res.user))
        .catch(() => clearStoredAuth())
        .finally(() => setAuthChecked(true));
    } else {
      queueMicrotask(() => setAuthChecked(true));
    }
  }, []);

  const populateShopForm = useCallback((shop: Khanawal) => {
    setShopName(shop.name);
    setDescription(shop.description);
    setCity(shop.city || "Pune");
    setArea(shop.area);
    setAddress(shop.address);
    setPhone(shop.phone);
    setGoogleMapsUrl(shop.googleMapsUrl || "");
    setLicenseNumber(shop.licenseNumber || "");
    setFoodSafetyDocName(shop.foodSafetyDocName || "");
    setFoodSafetyDocUrl(shop.foodSafetyDocUrl || "");
    setBadgeTag(shop.badgeTag || "Loved by locals");
    setKind(shop.kind);
    setHours(shop.hours);
    setTodaysSpecial(shop.todaysSpecial || "");
    setPriceRange(shop.priceRange);
    setDistanceKm(String(shop.distanceKm ?? 1.0));
    setTravelTimeMin(String(shop.travelTimeMin ?? 5));
    setLat(String(shop.lat ?? 18.5074));
    setLng(String(shop.lng ?? 73.8077));
    setMapX(shop.mapX ?? 25);
    setMapY(shop.mapY ?? 35);
    setCoverImage(shop.coverImage);
    setIsCallEnabled(shop.isCallOrderEnabled);
    setPanNumber(shop.panNumber || "");
    setPanDocName(shop.panDocName || "");
    setPanDocUrl(shop.panDocUrl || "");
    setAadhaarNumber(shop.aadhaarNumber || "");
    setAadhaarDocName(shop.aadhaarDocName || "");
    setAadhaarDocUrl(shop.aadhaarDocUrl || "");
    setAdminShopStatus(shop.status || "PENDING_REVIEW");
    setAdminFeeStatus(shop.feeStatus || "UNPAID");
    setAdminFeeAmount(String(shop.feeAmount ?? 200));
    setAdminPlanCycle(
      shop.onboardingTier === "PLAN_1Y" || shop.planBillingCycle === "PLAN_1Y"
        ? "PLAN_1Y"
        : "PLAN_6M"
    );
    setAdminRenewalDate(
      shop.renewalDate ? new Date(shop.renewalDate).toISOString().slice(0, 10) : ""
    );
    setAdminRecommendations(shop.recommendations || "");
    try {
      const parsedTags = JSON.parse(shop.adminTagsJson || "[]");
      setAdminTagsText(Array.isArray(parsedTags) ? parsedTags.join(", ") : "");
    } catch {
      setAdminTagsText("");
    }
    try {
      const parsed = JSON.parse(shop.photosJson || "[]");
      setGalleryPhotos(Array.isArray(parsed) ? parsed : []);
    } catch {
      setGalleryPhotos([]);
    }
    hydratedShopIdRef.current = shop.id;
  }, []);

  const canAccessVendorView = user?.role === "VENDOR" || user?.role === "ADMIN";
  const isAdminPreview = user?.role === "ADMIN";

  const loadDashboard = useCallback(
    async (forceHydrate = false) => {
      if (!user || !canAccessVendorView) return;
      try {
        const qs = selectedId ? `?khanawalId=${encodeURIComponent(selectedId)}` : "";
        const res = await apiFetch<{
          khanawals: VendorSummary[];
          activeKhanawal: Khanawal | null;
          orders: Order[];
        }>(`/api/vendor/dashboard${qs}`);
        setKhanawals(res.khanawals);
        setActiveKhanawal(res.activeKhanawal);
        setOrders(res.orders);
        setErrorMsg("");

        if (res.activeKhanawal) {
          if (!selectedId || selectedId === res.activeKhanawal.id) {
            setSelectedId(res.activeKhanawal.slug);
          }
          // Avoid overwriting unsaved edits during 5s order polling
          if (forceHydrate || hydratedShopIdRef.current !== res.activeKhanawal.id) {
            const firstHydrateForShop = hydratedShopIdRef.current !== res.activeKhanawal.id;
            populateShopForm(res.activeKhanawal);
            if (
              firstHydrateForShop &&
              isAdminPreview &&
              res.activeKhanawal.status !== "LIVE"
            ) {
              setVendorTab("profile");
            }
          }
        }

        if (!isAdminPreview) {
          const pending = res.orders.filter((o) => o.status === "PENDING_VENDOR");
          for (const p of pending) {
            if (!seenPendingRef.current.has(p.id)) {
              seenPendingRef.current.add(p.id);
              if (buzzerOn) playBuzzer();
              if (spokenOn) {
                speakAlert(
                  `New Khaanawal order ${p.orderCode} for ${p.arrivalWindow}, total rupees ${p.totalAmount}`
                );
              }
            }
          }
        }
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : "Could not load your shop dashboard.");
      } finally {
        setLoading(false);
      }
    },
    [user, canAccessVendorView, isAdminPreview, selectedId, buzzerOn, spokenOn, populateShopForm, setErrorMsg]
  );

  useEffect(() => {
    if (canAccessVendorView) {
      queueMicrotask(() => {
        setLoading(true);
        void loadDashboard(true);
      });
    }
  }, [user?.id, canAccessVendorView, selectedId, loadDashboard]);

  useEffect(() => {
    queueMicrotask(() => setNowMs(Date.now()));
    const poll = setInterval(() => {
      if (canAccessVendorView) loadDashboard(false);
    }, 5000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, [canAccessVendorView, loadDashboard]);

  async function handleFileSelect(
    file: File | undefined,
    setter: (val: string) => void
  ) {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setter(dataUrl);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load image.");
    }
  }

  async function handleMultipleGalleryUpload(files: FileList | null) {
    if (!files || files.length === 0) return;
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const dataUrl = await compressImageToDataUrl(file);
        uploaded.push(dataUrl);
      }
      setGalleryPhotos((prev) => [...prev, ...uploaded]);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load selected photos.");
    }
  }

  async function handleSafetyDocSelect(file: File | undefined) {
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setFoodSafetyDocName(file.name);
      setFoodSafetyDocUrl(dataUrl);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to upload food safety document.");
    }
  }

  function moveGalleryPhoto(idx: number, delta: -1 | 1) {
    setGalleryPhotos((prev) => {
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, moved);
      return copy;
    });
  }

  async function handleOrderDecision(
    orderId: string,
    decision: "ACCEPT" | "REJECT",
    rejectionReason?: string
  ) {
    await apiFetch(`/api/vendor/orders/${orderId}/decision`, {
      method: "POST",
      body: JSON.stringify({
        decision,
        ...(rejectionReason ? { rejectionReason } : {}),
      }),
    });
    setToast(decision === "ACCEPT" ? v.toastAccepted : v.toastRejected);
    await loadDashboard(false);
  }

  async function updateVendorNotifyPrefs(patch: {
    notifyOnNewOrder?: boolean;
    notifyOnPayment?: boolean;
    notifyChannel?: string;
    whatsappOptIn?: boolean;
  }) {
    if (!activeKhanawal) return;
    setSavingNotifyPrefs(true);
    try {
      const res = await apiFetch<{ khanawal: Khanawal }>(
        `/api/vendor/notification-preferences/${activeKhanawal.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        }
      );
      setActiveKhanawal(res.khanawal);
      setToast("Vendor notification preferences saved.");
    } finally {
      setSavingNotifyPrefs(false);
    }
  }

  async function handleOrderStage(orderId: string, stage: "PREPARING" | "READY" | "SERVED") {
    await apiFetch(`/api/vendor/orders/${orderId}/stage`, {
      method: "POST",
      body: JSON.stringify({ stage }),
    });
    setToast(`${v.toastOrderUpdated} ${stage}.`);
    await loadDashboard(false);
  }

  async function handleExtractCoordsFromUrl() {
    const cleanUrl = googleMapsUrl.trim();
    if (!cleanUrl) {
      setErrorMsg("Please paste a Google Maps / GMB link first.");
      return;
    }
    const match = cleanUrl.match(/(?:@|[?&](?:q|ll|query)=)(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
    if (match) {
      setErrorMsg("");
      setLat(match[1]);
      setLng(match[2]);
      showToast.success("Extracted exact map coordinates from Google Maps link.");
      return;
    }
    try {
      setErrorMsg("");
      const resolved = await apiFetch<{ lat: number; lng: number; label?: string }>(
        `/api/khanawals/resolve-gmb?url=${encodeURIComponent(cleanUrl)}`
      );
      setLat(String(resolved.lat));
      setLng(String(resolved.lng));
      showToast.success(
        resolved.label
          ? `GMB pin synced to ${resolved.label}`
          : "Exact GMB location coordinates synced to map."
      );
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Could not resolve coordinates from this Google Maps link."
      );
    }
  }

  function handleUseVendorGps() {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setGoogleMapsUrl(
          `https://maps.google.com/?q=${pos.coords.latitude.toFixed(6)},${pos.coords.longitude.toFixed(6)}`
        );
      },
      () => {
        setErrorMsg("Location permission unavailable. Enter coordinates or click on the mini map.");
      }
    );
  }

  async function handleSaveListing(e: React.FormEvent) {
    e.preventDefault();
    if (!activeKhanawal) return;
    if (!hours.trim()) {
      setErrorMsg(v.shiftRequiredError);
      return;
    }
    setErrorMsg("");
    try {
      await apiFetch(`/api/vendor/listing/${activeKhanawal.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: shopName,
          description,
          city,
          area,
          address,
          phone,
          googleMapsUrl,
          licenseNumber,
          foodSafetyDocName,
          foodSafetyDocUrl,
          badgeTag,
          kind,
          hours,
          todaysSpecial,
          priceRange,
          distanceKm: Number(distanceKm) || 1.0,
          travelTimeMin: Number(travelTimeMin) || 5,
          lat: Number(lat) || 18.5074,
          lng: Number(lng) || 73.8077,
          mapX,
          mapY,
          coverImage,
          photos: galleryPhotos,
          panNumber,
          panDocName,
          panDocUrl,
          aadhaarNumber,
          aadhaarDocName,
          aadhaarDocUrl,
          isCallOrderEnabled: isCallEnabled,
          ...(isAdminPreview
            ? {
                status: adminShopStatus,
                feeStatus: adminFeeStatus,
                feeAmount: Number(adminFeeAmount) || 0,
                onboardingTier: adminPlanCycle,
                planBillingCycle: adminPlanCycle,
                renewalDate: adminRenewalDate ? new Date(adminRenewalDate).toISOString() : null,
                recommendations: adminRecommendations,
                adminTags: adminTagsText
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              }
            : {}),
        }),
      });
      setToast(v.toastShopSaved);
      await loadDashboard(true);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not save shop changes.");
    }
  }

  async function handleToggleDish(menuItemId: string, current: boolean) {
    try {
      const res = await apiFetch<{ todaysSpecial?: string | null }>(`/api/vendor/menu/${menuItemId}`, {
        method: "PATCH",
        body: JSON.stringify({ isAvailable: !current }),
      });
      if (res.todaysSpecial !== undefined) {
        setTodaysSpecial(res.todaysSpecial ?? "");
      }
      setToast(!current ? "Dish marked available." : "Dish marked sold out.");
      await loadDashboard(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update dish status.");
    }
  }

  function startEditDish(item: MenuItem) {
    setEditingDishId(item.id);
    setEditDishName(item.name);
    setEditDishPrice(String(item.price));
    setEditDishCategory(item.category || "Thali");
    setEditDishImage(item.imageUrl);
    setEditDishSpecial(item.isSpecial);
  }

  async function saveEditDish(menuItemId: string) {
    const res = await apiFetch<{ todaysSpecial?: string | null }>(`/api/vendor/menu/${menuItemId}`, {
      method: "PATCH",
      body: JSON.stringify({
        name: editDishName,
        price: Number(editDishPrice) || 120,
        category: editDishCategory,
        imageUrl: editDishImage,
        isSpecial: editDishSpecial,
      }),
    });
    if (res.todaysSpecial !== undefined) {
      setTodaysSpecial(res.todaysSpecial ?? "");
    }
    setEditingDishId(null);
    setToast(v.toastDishUpdated);
    await loadDashboard(false);
  }

  async function handleDeleteDish(menuItemId: string) {
    const res = await apiFetch<{ todaysSpecial?: string | null }>(`/api/vendor/menu/${menuItemId}`, {
      method: "DELETE",
    });
    if (res.todaysSpecial !== undefined) {
      setTodaysSpecial(res.todaysSpecial ?? "");
    }
    setToast(v.toastDishRemoved);
    await loadDashboard(false);
  }

  async function handleAddDish(e: React.FormEvent) {
    e.preventDefault();
    if (!activeKhanawal || !newDishName.trim()) {
      setErrorMsg("Please enter a dish name before adding.");
      return;
    }
    try {
      const res = await apiFetch<{ todaysSpecial?: string | null }>(
        `/api/vendor/menu/${activeKhanawal.id}`,
        {
          method: "POST",
          body: JSON.stringify({
            name: newDishName,
            price: Number(newDishPrice) || 130,
            category: newDishCategory,
            imageUrl: newDishImage,
            isSpecial: newDishSpecial,
          }),
        }
      );
      if (res.todaysSpecial !== undefined) {
        setTodaysSpecial(res.todaysSpecial ?? "");
      }
      setNewDishName("");
      setNewDishSpecial(false);
      setToast(v.toastDishAdded);
      await loadDashboard(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Could not add menu item.");
    }
  }

  async function handleCreateAd(e: React.FormEvent) {
    e.preventDefault();
    if (!activeKhanawal || !adHeadline.trim()) return;
    await apiFetch(`/api/vendor/ads/${activeKhanawal.id}`, {
      method: "POST",
      body: JSON.stringify({
        headline: adHeadline,
        subtext: adSubtext,
        planType: adPlanType,
      }),
    });
    setAdHeadline("");
    setAdSubtext("");
    setToast(v.toastAdCreated);
    await loadDashboard(false);
  }

  function startEditAd(ad: { id: string; headline: string; subtext: string; planType: string }) {
    setEditingAdId(ad.id);
    setEditAdHeadline(ad.headline);
    setEditAdSubtext(ad.subtext || "");
    setEditAdPlanType(ad.planType || "FEATURED_DISH");
  }

  async function saveEditAd(adId: string) {
    await apiFetch(`/api/vendor/ads/${adId}`, {
      method: "PATCH",
      body: JSON.stringify({
        headline: editAdHeadline,
        subtext: editAdSubtext,
        planType: editAdPlanType,
      }),
    });
    setEditingAdId(null);
    setToast(v.toastAdUpdated);
    await loadDashboard(false);
  }

  async function handleToggleAd(adId: string, current: boolean) {
    await apiFetch(`/api/vendor/ads/${adId}`, {
      method: "PATCH",
      body: JSON.stringify({ isActive: !current }),
    });
    await loadDashboard(false);
  }

  async function handleDeleteAd(adId: string) {
    await apiFetch(`/api/vendor/ads/${adId}`, { method: "DELETE" });
    setToast(v.toastAdRemoved);
    await loadDashboard(false);
  }

  async function handleDeleteReview(reviewId: string) {
    await apiFetch(`/api/vendor/reviews/${reviewId}`, { method: "DELETE" });
    setToast(v.toastReviewDeleted);
    await loadDashboard(false);
  }

  async function handleApplySidebarPromo() {
    if (!activeKhanawal) return;
    const clean = sidebarPromoInput.trim().toUpperCase();
    setErrorMsg("");
    if (!clean) {
      setErrorMsg("Please enter a promo code.");
      return;
    }
    setCheckingSidebarPromo(true);
    try {
      const res = await apiFetch<{ valid: boolean; code: string; message: string }>(
        "/api/payments/promo/validate",
        {
          method: "POST",
          body: JSON.stringify({
            promoCode: clean,
            khanawalId: activeKhanawal.id,
            onboardingTier: activeKhanawal.onboardingTier === "PLAN_1Y" ? "PLAN_1Y" : "PLAN_6M",
          }),
        }
      );
      setAppliedSidebarPromo(res.code);
      setSidebarPromoInput(res.code);
      setToast(res.message);
    } catch (err: unknown) {
      setAppliedSidebarPromo("");
      setErrorMsg(err instanceof Error ? err.message : "Invalid promo code.");
    } finally {
      setCheckingSidebarPromo(false);
    }
  }

  async function handlePayPlatformFee(
    requestedPlan?: "PLAN_6M" | "PLAN_1Y" | "FIRST_6M" | "SECOND_6M",
    promoCodeArg?: string
  ) {
    if (!activeKhanawal) return;
    const planChoice: "PLAN_6M" | "PLAN_1Y" =
      requestedPlan === "PLAN_1Y"
        ? "PLAN_1Y"
        : requestedPlan === "PLAN_6M" ||
          requestedPlan === "FIRST_6M" ||
          requestedPlan === "SECOND_6M"
        ? "PLAN_6M"
        : activeKhanawal.onboardingTier === "PLAN_1Y"
        ? "PLAN_1Y"
        : "PLAN_6M";
    const effectivePromo = (promoCodeArg || appliedSidebarPromo || "").trim();
    setErrorMsg("");
    try {
      const orderRes = await apiFetch<{
        paymentSkipped?: boolean;
        freeViaPromo?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        amountInr: number;
        currency?: string;
        plan?: string;
      }>("/api/payments/razorpay/vendor-order", {
        method: "POST",
        body: JSON.stringify({
          flow: "PLATFORM_FEE",
          khanawalId: activeKhanawal.id,
          onboardingTier: planChoice,
          ...(effectivePromo ? { promoCode: effectivePromo } : {}),
        }),
      });

      let paymentProof: {
        razorpay_payment_id?: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      } = {};

      if (!orderRes.paymentSkipped && orderRes.keyId && orderRes.orderId && orderRes.amount) {
        paymentProof = await openRazorpayCheckout({
          keyId: orderRes.keyId,
          orderId: orderRes.orderId,
          amountPaise: orderRes.amount,
          currency: orderRes.currency || "INR",
          title: planChoice === "PLAN_1Y" ? "Khaanawal 1 Year Plan" : "Khaanawal 6 Months Plan",
          description:
            planChoice === "PLAN_1Y"
              ? `1 Year Plan (₹${orderRes.amountInr})`
              : `6 Months Plan (₹${orderRes.amountInr})`,
          prefill: {
            name: user?.name || activeKhanawal.name,
            email: user?.email || undefined,
            contact: user?.phone || activeKhanawal.phone,
          },
          notes: {
            khanawalId: activeKhanawal.id,
            flow: "PLATFORM_FEE",
            plan: planChoice,
          },
        });
      }

      await apiFetch(`/api/vendor/fee/${activeKhanawal.id}`, {
        method: "POST",
        body: JSON.stringify({
          billingCycle: planChoice,
          ...(effectivePromo ? { promoCode: effectivePromo } : {}),
          ...paymentProof,
        }),
      });
      setAppliedSidebarPromo("");
      setSidebarPromoInput("");
      setToast(
        effectivePromo
          ? `Promo code ${effectivePromo} applied — Plan activated FREE (₹0)!`
          : planChoice === "PLAN_1Y"
          ? "1 Year Plan (₹2,000) confirmed for 365 days!"
          : "6 Months Plan (₹1,000) confirmed for 180 days!"
      );
      await loadDashboard(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Could not complete platform fee payment.";
      setErrorMsg(msg);
      throw err;
    }
  }

  async function handleAdminApproveLive() {
    if (!activeKhanawal) return;
    await apiFetch(`/api/admin/applications/${activeKhanawal.id}/review`, {
      method: "POST",
      body: JSON.stringify({
        decision: "APPROVE",
        confirmFeeAndGoLive: true,
        recommendations: "Verified and approved by Admin. Seller dashboard unlocked.",
      }),
    });
    setToast(`Approved! ${activeKhanawal.name} is now LIVE and seller can log in to their dashboard.`);
    await loadDashboard(true);
  }

  function handleLogout() {
    clearStoredAuth();
    hydratedShopIdRef.current = null;
    setUser(null);
    setActiveKhanawal(null);
    setKhanawals([]);
    setOrders([]);
    setSelectedId("");
  }

  const pendingOrders = orders.filter((o) => o.status === "PENDING_VENDOR");

  return (
    <div className="min-h-screen bg-[#fbfcf9] text-[#202b24]">
      <Header
        lang={lang}
        onChangeLang={setLang}
        user={user}
        onOpenVendor={activeKhanawal ? undefined : () => setEnrollOpen(true)}
        onLogout={handleLogout}
      />

      {!authChecked ? (
        <div className="w-full px-3 sm:px-5 py-16 text-center text-[#738078]">
          {v.checkingSession}
        </div>
      ) : !user || !canAccessVendorView ? (
        <main className="w-full px-3 sm:px-5 py-10 flex flex-col items-center gap-4">
          {user && !canAccessVendorView && (
            <div className="p-3.5 rounded-[14px] bg-[#fff7ed] border border-[#f2cca8] text-[#9a4d17] text-[13px] max-w-[500px] w-full flex justify-between items-center gap-3">
              <span>
                {v.signedInAs} <b>{user.role}</b> ({user.phone}). {v.signInAsVendorPrompt}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="px-3 py-1.5 rounded-full bg-white border border-[#f2cca8] font-bold text-[12px] cursor-pointer shrink-0"
              >
                {v.switchAccount}
              </button>
            </div>
          )}

          <AuthPanel
            lang={lang}
            defaultRole="VENDOR"
            lockRole={true}
            onVerified={(loggedUser) => {
              setUser(loggedUser);
              setSelectedId("");
            }}
          />
        </main>
      ) : (
        <main className="w-full px-3 sm:px-5 py-7 space-y-6">
          {isAdminPreview && activeKhanawal && (
            <div className="p-4 rounded-[16px] bg-[#edf1e6] border border-[#c6d3b6] text-[#202b24] text-[13px] flex flex-wrap justify-between items-center gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 flex-wrap font-bold text-[#617947]">
                  <span>🛡️ Admin Full Vendor Manager</span>
                  <span className="px-2 py-0.5 rounded-full bg-white border border-[#c6d3b6] text-[11px]">
                    {activeKhanawal.status} · ₹{activeKhanawal.feeAmount} ({activeKhanawal.feeStatus})
                  </span>
                </div>
                <div className="text-[12px] text-[#536058]">
                  Full edit mode active for <b>{activeKhanawal.name}</b> — edit shop profile, KYC documents, billing/status, menu, orders, reviews, ads &amp; notifications below.
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeKhanawal.status !== "LIVE" ? (
                  <button
                    type="button"
                    onClick={handleAdminApproveLive}
                    className="px-4 py-2 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[12px] cursor-pointer"
                  >
                    ✓ Approve &amp; Unlock Seller Dashboard
                  </button>
                ) : (
                  <a
                    href={`https://wa.me/${activeKhanawal.phone.replace(/\D/g, "")}?text=${encodeURIComponent(
                      `Namaste! Your Khaanawal "${activeKhanawal.name}" is now verified and approved on Khaanawal.com. You can now log in to your Vendor Dashboard with your registered email/mobile and password.`
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-full bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[12px]"
                  >
                    💬 Update Seller on WhatsApp
                  </a>
                )}
                <Link
                  href="/admin"
                  className="px-3.5 py-2 rounded-full bg-white border border-[#c6d3b6] text-[#617947] font-bold text-[12px] hover:bg-[#f4f7ef]"
                >
                  ← Back to Admin Panel
                </Link>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[#617947] text-[12px] font-bold tracking-[1.8px] uppercase">
                {v.ownerDashboard} · {user.name || user.phone}
              </div>
              <h1 className="font-playfair font-bold text-[34px] max-[520px]:text-[26px] m-0 mt-1">
                {activeKhanawal ? activeKhanawal.name : v.myKhanawal}
              </h1>
              <p className="text-[#738078] text-[14px] m-0 mt-1">{v.dashboardSubtitle}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {khanawals.length > 1 && (
                <select
                  value={selectedId}
                  onChange={(e) => {
                    hydratedShopIdRef.current = null;
                    setSelectedId(e.target.value);
                  }}
                  className="px-3.5 py-2 rounded-full border border-[#e7e9e2] bg-white text-[12px] font-semibold"
                >
                  {khanawals.map((k) => (
                    <option key={k.id} value={k.slug}>
                      {k.name} ({k.city})
                    </option>
                  ))}
                </select>
              )}

              {activeKhanawal && (
                <>
                  <button
                    type="button"
                    onClick={() => setVendorTab("orders")}
                    className="px-4 py-2 rounded-full bg-[#617947] text-white text-[12px] font-bold hover:bg-[#4f6439] transition cursor-pointer"
                  >
                    📦 {v.kpiTotalOrders}: {orders.length}
                  </button>
                  <Link
                    href={`/khanawal/${activeKhanawal.slug}`}
                    className="px-4 py-2 rounded-full border border-[#c6d3b6] bg-white text-[#617947] text-[12px] font-bold hover:bg-[#f4f7ef]"
                  >
                    {v.viewPublicShop}
                  </Link>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setBuzzerOn((b) => !b);
                  if (!buzzerOn) playBuzzer();
                }}
                className={`px-3.5 py-2 rounded-full border text-[12px] font-semibold cursor-pointer ${buzzerOn
                  ? "bg-[#edf1e6] border-[#c6d3b6] text-[#617947]"
                  : "bg-white border-[#e7e9e2] text-[#738078]"
                  }`}
              >
                🔔 {v.buzzer}: {buzzerOn ? v.onLabel : v.offLabel}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !spokenOn;
                  setSpokenOn(next);
                  if (next) speakAlert(v.spokenEnabledMsg);
                }}
                className={`px-3.5 py-2 rounded-full border text-[12px] font-semibold cursor-pointer ${spokenOn
                  ? "bg-[#edf1e6] border-[#c6d3b6] text-[#617947]"
                  : "bg-white border-[#e7e9e2] text-[#738078]"
                  }`}
              >
                🔊 {v.spoken}: {spokenOn ? v.onLabel : v.offLabel}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-[12px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
              {errorMsg}
            </div>
          )}

          {toast && (
            <div className="p-3 rounded-[12px] bg-[#edf1e6] border border-[#c6d3b6] text-[#617947] text-[13px] font-semibold flex justify-between">
              <span>{toast}</span>
              <button type="button" onClick={() => setToast("")} className="cursor-pointer font-bold">
                ×
              </button>
            </div>
          )}

          {!activeKhanawal && !loading ? (
            <div className="p-8 bg-white border border-[#e7e9e2] rounded-[20px] text-center space-y-3">
              <h2 className="font-playfair font-bold text-[24px] m-0">{v.noShopTitle}</h2>
              <p className="text-[#738078] text-[14px]">{v.noShopDesc}</p>
              <button
                type="button"
                onClick={() => setEnrollOpen(true)}
                className="bg-[#617947] text-white px-5 py-2.5 rounded-full font-bold text-[13px] cursor-pointer"
              >
                {v.createShopBtn}
              </button>
            </div>
          ) : activeKhanawal && !isAdminPreview && activeKhanawal.status !== "LIVE" ? (
            <VendorOnboardingGate
              shop={activeKhanawal}
              lang={lang}
              onSubmitted={() => loadDashboard(true)}
              onPayFeeApproved={handlePayPlatformFee}
            />
          ) : (
            activeKhanawal && (
              <>
                {activeKhanawal.status !== "LIVE" && (
                  <div className="p-4 rounded-[16px] bg-[#fff7ed] border border-[#f2cca8] flex flex-wrap justify-between items-center gap-3">
                    <div className="text-[13px] text-[#9a4d17]">
                      <b>
                        {v.shopStatus}: {activeKhanawal.status}
                      </b>{" "}
                      · {v.feeLabel}: ₹{activeKhanawal.feeAmount} ({activeKhanawal.feeStatus}).
                      {activeKhanawal.rejectionReason &&
                        ` ${v.reasonLabel}: ${activeKhanawal.rejectionReason}`}
                    </div>
                    {activeKhanawal.status === "APPROVED_FEE_PENDING" && (
                      <button
                        type="button"
                        onClick={() => handlePayPlatformFee().catch(() => {})}
                        className="bg-[#617947] text-white px-4 py-2 rounded-full text-[13px] font-bold cursor-pointer"
                      >
                        {v.payFeeGoLive} ₹{activeKhanawal.feeAmount}
                      </button>
                    )}
                  </div>
                )}

                {/* Top Order Summary KPI Cards */}
                <VendorOrderKpiStrip
                  orders={orders}
                  v={v}
                  onSelectFilter={(next) => {
                    setOrderFilter(next);
                    setVendorTab("orders");
                  }}
                />

                {/* Sidebar (Stable) + Active Vendor Section (Scrollable) */}
                <div className="grid grid-cols-1 lg:grid-cols-[276px_minmax(0,1fr)] gap-5 items-start">
                  <aside
                    aria-label="Vendor dashboard sidebar"
                    className="bg-white border border-[#e7e9e2] rounded-[20px] p-3 lg:sticky lg:top-4 lg:max-h-[calc(100vh-100px)] lg:overflow-y-auto space-y-2 shadow-[0_6px_20px_rgba(37,56,42,0.04)]"
                  >
                    <div className="hidden lg:block p-2.5 rounded-[12px] bg-[#f4f7ef] border border-[#dce4d0]">
                      <div className="text-[10.5px] font-bold uppercase tracking-[1.4px] text-[#617947]">
                        {activeKhanawal.city} · {activeKhanawal.status}
                      </div>
                      <div className="font-bold text-[14px] text-[#202b24] truncate mt-0.5">
                        {activeKhanawal.name}
                      </div>
                    </div>

                    <nav className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-0.5 lg:pb-0">
                      {(
                        [
                          {
                            id: "orders",
                            icon: "📦",
                            label: v.tabOrders,
                            count: orders.length,
                            highlightCount: pendingOrders.length,
                          },
                          {
                            id: "profile",
                            icon: "🏪",
                            label: v.tabShopProfile,
                            count: null,
                            highlightCount: 0,
                          },
                          {
                            id: "menu",
                            icon: "🍽️",
                            label: v.tabMenu,
                            count: activeKhanawal.menuItems.length,
                            highlightCount: 0,
                          },
                          {
                            id: "ads",
                            icon: "📢",
                            label: v.tabAds,
                            count: activeKhanawal.adCampaigns?.length || 0,
                            highlightCount: 0,
                          },
                          {
                            id: "reviews",
                            icon: "⭐",
                            label: v.tabReviews,
                            count: activeKhanawal.reviews?.length || 0,
                            highlightCount: 0,
                          },
                        ] as const
                      ).map((tab) => {
                        const active = vendorTab === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setVendorTab(tab.id)}
                            className={`shrink-0 lg:w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-[12px] text-[13px] font-bold transition-all cursor-pointer text-left ${
                              active
                                ? "bg-[#617947] text-white shadow-[0_6px_14px_#6179472b]"
                                : "bg-[#fbfcf9] lg:bg-transparent text-[#35423a] border border-[#e7e9e2] lg:border-transparent hover:bg-[#f4f7ef] hover:text-[#4f6439]"
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <span className="text-[14px]" aria-hidden="true">
                                {tab.icon}
                              </span>
                              <span className="truncate">{tab.label}</span>
                            </span>
                            <span className="inline-flex items-center gap-1 shrink-0">
                              {tab.highlightCount > 0 && (
                                <span
                                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                                    active ? "bg-white text-[#617947]" : "bg-[#b9493f] text-white"
                                  }`}
                                >
                                  {tab.highlightCount}
                                </span>
                              )}
                              {tab.count !== null && (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                    active
                                      ? "bg-white/20 text-white"
                                      : "bg-[#edf1e6] text-[#617947]"
                                  }`}
                                >
                                  {tab.count}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </nav>

                    {/* Subscription Plan Status: 6 Months (₹1,000) & 1 Year (₹2,000) */}
                    <div className="p-3 rounded-[14px] bg-[#f8f9f5] border border-[#dce4d0] space-y-2 text-[12px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#4f6439] uppercase text-[10.5px] tracking-wider">
                          {activeKhanawal.onboardingTier === "PLAN_1Y"
                            ? "1 Year Plan"
                            : "6 Months Plan"}
                        </span>
                        <span className="font-extrabold text-[#617947]">
                          {appliedSidebarPromo || activeKhanawal.promoCodeUsed
                            ? "₹0 FREE"
                            : activeKhanawal.onboardingTier === "PLAN_1Y"
                            ? "₹2,000"
                            : "₹1,000"}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#536058]">
                        {activeKhanawal.feeStatus === "PAID_CONFIRMED" ? "Paid ✓" : "Plan Fee Pending"}
                        {activeKhanawal.promoCodeUsed
                          ? ` · Promo ${activeKhanawal.promoCodeUsed}`
                          : ""}
                        {activeKhanawal.renewalDate
                          ? ` · Valid till ${new Date(activeKhanawal.renewalDate).toLocaleDateString()}`
                          : ""}
                      </div>
                      {activeKhanawal.feeStatus !== "PAID_CONFIRMED" &&
                        !activeKhanawal.renewalDate && (
                          <div className="space-y-1.5 pt-0.5">
                            <div className="flex gap-1">
                              <input
                                value={sidebarPromoInput}
                                onChange={(e) => setSidebarPromoInput(e.target.value.toUpperCase())}
                                placeholder="Promo code"
                                disabled={Boolean(appliedSidebarPromo) || checkingSidebarPromo}
                                className="flex-1 min-w-0 px-2 py-1 border border-[#c6d3b6] rounded-[8px] text-[11px] font-mono uppercase bg-white"
                              />
                              {appliedSidebarPromo ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAppliedSidebarPromo("");
                                    setSidebarPromoInput("");
                                  }}
                                  className="px-2 py-1 rounded-[8px] border border-[#e7b9b2] bg-[#fdf2f0] text-[#a73c31] text-[10.5px] font-bold cursor-pointer"
                                >
                                  Clear
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={checkingSidebarPromo}
                                  onClick={handleApplySidebarPromo}
                                  className="px-2.5 py-1 rounded-[8px] bg-white border border-[#c6d3b6] text-[#4f6439] text-[10.5px] font-bold cursor-pointer"
                                >
                                  {checkingSidebarPromo ? "..." : "Apply"}
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      <div className="grid grid-cols-1 gap-1.5 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handlePayPlatformFee("PLAN_6M").catch(() => {})}
                          className="w-full py-2 px-3 rounded-[10px] bg-[#edf1e6] hover:bg-[#e1e8d5] border border-[#c6d3b6] text-[#4f6439] font-bold text-[11.5px] cursor-pointer transition"
                        >
                          {appliedSidebarPromo
                            ? "Activate 6 Months · FREE (₹0)"
                            : activeKhanawal.feeStatus === "PAID_CONFIRMED"
                            ? "Renew 6 Months · ₹1,000"
                            : "Pay 6 Months · ₹1,000"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePayPlatformFee("PLAN_1Y").catch(() => {})}
                          className="w-full py-2 px-3 rounded-[10px] bg-white hover:bg-[#f4f7ef] border border-[#c6d3b6] text-[#202b24] font-bold text-[11.5px] cursor-pointer transition"
                        >
                          {appliedSidebarPromo
                            ? "Activate 1 Year · FREE (₹0)"
                            : activeKhanawal.feeStatus === "PAID_CONFIRMED"
                            ? "Renew 1 Year · ₹2,000"
                            : "Pay 1 Year · ₹2,000"}
                        </button>
                      </div>
                    </div>
                    {/* Vendor WhatsApp / SMS Notification Preferences */}
                    {process.env.NEXT_PUBLIC_ENABLE_OTP === "true" && (
                      <div className="p-3 rounded-[14px] bg-[#fbfcf9] border border-[#e7e9e2] space-y-2 text-[11.5px]">
                        <div className="font-bold text-[#4f6439] uppercase text-[10.5px] tracking-wider">
                          Order Notifications
                        </div>
                        <label className="flex items-center justify-between gap-2 cursor-pointer">
                          <span>New order alert</span>
                          <input
                            type="checkbox"
                            disabled={savingNotifyPrefs}
                            checked={activeKhanawal.notifyOnNewOrder !== false}
                            onChange={(e) =>
                              updateVendorNotifyPrefs({ notifyOnNewOrder: e.target.checked })
                            }
                            className="accent-[#617947]"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 cursor-pointer">
                          <span>Payment confirmed</span>
                          <input
                            type="checkbox"
                            disabled={savingNotifyPrefs}
                            checked={activeKhanawal.notifyOnPayment !== false}
                            onChange={(e) =>
                              updateVendorNotifyPrefs({ notifyOnPayment: e.target.checked })
                            }
                            className="accent-[#617947]"
                          />
                        </label>
                        <label className="flex items-center justify-between gap-2 cursor-pointer">
                          <span>WhatsApp active</span>
                          <input
                            type="checkbox"
                            disabled={savingNotifyPrefs}
                            checked={activeKhanawal.whatsappOptIn !== false}
                            onChange={(e) =>
                              updateVendorNotifyPrefs({ whatsappOptIn: e.target.checked })
                            }
                            className="accent-[#617947]"
                          />
                        </label>
                        <select
                          disabled={savingNotifyPrefs}
                          value={activeKhanawal.notifyChannel || "WHATSAPP"}
                          onChange={(e) =>
                            updateVendorNotifyPrefs({ notifyChannel: e.target.value })
                          }
                          className="w-full p-1.5 rounded-[8px] border border-[#dce4d0] bg-white text-[11.5px] font-semibold"
                        >
                          <option value="WHATSAPP">WhatsApp (+ SMS fallback)</option>
                          <option value="SMS">SMS Only</option>
                          <option value="BOTH">WhatsApp &amp; SMS</option>
                        </select>
                      </div>
                    )}
                  </aside>

                  <div className="min-w-0 space-y-6 lg:h-[calc(100vh-180px)] lg:min-h-[520px] lg:overflow-y-auto lg:pr-1.5">

                {vendorTab === "orders" && (
                  <div className="space-y-6">
                    {/* Incoming Request Alerts */}
                    <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 shadow-[0_10px_26px_#25382a08]">
                  <div className="flex justify-between items-center mb-3">
                    <h2 className="font-playfair font-bold text-[22px] m-0">
                      {v.incomingAlerts} ({pendingOrders.length})
                    </h2>
                    <span className="text-[12px] text-[#738078]">{v.autoRefreshNote}</span>
                  </div>

                  {pendingOrders.length === 0 ? (
                    <p className="text-[#738078] text-[14px] m-0">{v.noPendingRequests}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {pendingOrders.map((order) => {
                        const remainSec =
                          order.expiresAt && nowMs > 0
                            ? Math.max(
                              0,
                              Math.floor((new Date(order.expiresAt).getTime() - nowMs) / 1000)
                            )
                            : 600;
                        const mins = Math.floor(remainSec / 60);
                        const secs = String(remainSec % 60).padStart(2, "0");
                        return (
                          <div
                            key={order.id}
                            className="p-4 rounded-[16px] border-2 border-[#617947] bg-[#f4f7ef] space-y-2.5"
                          >
                            <div className="flex justify-between items-start">
                              <div>
                                <span className="text-[11px] font-bold uppercase tracking-wider text-[#617947]">
                                  🔔 {v.newRequest} · {order.orderCode}
                                </span>
                                <h3 className="font-bold text-[17px] m-0">
                                  {v.arrival}: {order.arrivalWindow}
                                </h3>
                                <div className="text-[12px] text-[#55645a]">
                                  {v.customer}: {order.customer?.name || v.guest} (
                                  {order.customer?.phone})
                                </div>
                              </div>
                              <span className="px-2.5 py-1 rounded-full bg-white text-[#b9493f] font-bold text-[12px] border border-[#e7b9b2]">
                                ⏱ {mins}:{secs}
                              </span>
                            </div>

                            <div className="bg-white rounded-[10px] p-2.5 text-[13px] space-y-1">
                              {order.items.map((it) => (
                                <div key={it.id} className="flex justify-between">
                                  <span>
                                    {it.quantity} × {it.name}
                                  </span>
                                  <b>₹{it.price * it.quantity}</b>
                                </div>
                              ))}
                              {order.customizationNote && (
                                <div className="text-[12px] text-[#c77b3d] pt-1">
                                  {v.noteLabel}: {order.customizationNote}
                                </div>
                              )}
                              <div className="flex justify-between pt-1.5 border-t border-[#e7e9e2] font-bold">
                                <span>{v.total}</span>
                                <span>₹{order.totalAmount}</span>
                              </div>
                            </div>

                            <div className="space-y-2">
                              <input
                                value={orderRejectReasons[order.id] || ""}
                                onChange={(e) =>
                                  setOrderRejectReasons((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                placeholder="Optional reason if rejecting"
                                className="w-full p-2 border border-[#dce4d0] rounded-[9px] text-[12px] bg-white"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleOrderDecision(order.id, "ACCEPT")}
                                  className="flex-1 bg-[#617947] text-white py-2.5 rounded-[10px] font-bold text-[13px] cursor-pointer"
                                >
                                  {v.acceptRequest}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleOrderDecision(
                                      order.id,
                                      "REJECT",
                                      orderRejectReasons[order.id]
                                    )
                                  }
                                  className="px-4 py-2.5 bg-white border border-[#e7b9b2] text-[#b9493f] rounded-[10px] font-bold text-[13px] cursor-pointer"
                                >
                                  {v.reject}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Complete Ordering Details, Customer Contact, Payment & Kitchen Queue */}
                <VendorOrderDetailsSection
                  orders={orders}
                  v={v}
                  readOnly={false}
                  orderFilter={orderFilter}
                  onChangeFilter={setOrderFilter}
                  onOrderDecision={handleOrderDecision}
                  onOrderStage={handleOrderStage}
                />
                  </div>
                )}

                {/* Shop Profile & Photo Gallery Editor Tab */}
                {vendorTab === "profile" && (
                  <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-4">
                    <h2 className="font-playfair font-bold text-[22px] m-0">{v.editShopTitle}</h2>
                    <form onSubmit={handleSaveListing} className="space-y-3">
                      {/* Cover Photo Upload + Preview + URL */}
                      <div className="p-3 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-2.5">
                        <div className="flex items-center gap-3">
                          <img
                            src={coverImage || "/images/thali-hero.jpg"}
                            alt="Shop cover preview"
                            className="w-24 h-16 rounded-[10px] object-cover border border-[#e7e9e2] shrink-0"
                          />
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="text-[12px] font-bold">{v.shopCoverPhoto}</div>
                            <label className="inline-block px-3 py-1.5 rounded-full bg-[#edf1e6] text-[#617947] text-[11px] font-bold cursor-pointer hover:bg-[#e2e9d6]">
                              {v.uploadFromDevice}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => handleFileSelect(e.target.files?.[0], setCoverImage)}
                              />
                            </label>
                          </div>
                        </div>
                        <input
                          value={coverImage}
                          onChange={(e) => setCoverImage(e.target.value)}
                          placeholder={v.pasteCoverUrl}
                          className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                        />
                      </div>

                      {/* Shop Kitchen Photos & Videos Carousel Media */}
                      <div className="p-3 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[12px] font-bold">
                            {v.galleryMediaTitle} ({galleryPhotos.length})
                          </span>
                          <label className="px-3 py-1 rounded-full bg-white border border-[#c6d3b6] text-[#617947] text-[11px] font-bold cursor-pointer">
                            {v.uploadPhotoBtn}
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={(e) => handleMultipleGalleryUpload(e.target.files)}
                            />
                          </label>
                        </div>

                        {galleryPhotos.length > 0 && (
                          <div className="flex flex-wrap gap-2.5">
                            {galleryPhotos.map((photo, idx) => {
                              const isVid = isVideoMediaUrl(photo);
                              const ytThumb = getYouTubeThumbnailUrl(photo);
                              return (
                                <div
                                  key={`${photo.slice(0, 24)}-${idx}`}
                                  className="relative group border border-[#e7e9e2] rounded-[10px] p-1 bg-white space-y-1"
                                >
                                  {isVid ? (
                                    ytThumb ? (
                                      <div className="relative w-20 h-16 rounded-[8px] overflow-hidden bg-black">
                                        <img
                                          src={ytThumb}
                                          alt={`YouTube ${idx + 1}`}
                                          className="w-full h-full object-cover opacity-85"
                                        />
                                        <span className="absolute inset-0 grid place-items-center text-[10px] font-bold text-white bg-black/30">
                                          ▶ YouTube
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="w-20 h-16 rounded-[8px] bg-[#202b24] text-white text-[10px] font-bold grid place-items-center text-center p-1">
                                        🎥 Video
                                      </div>
                                    )
                                  ) : (
                                    <img
                                      src={photo}
                                      alt={`Gallery ${idx + 1}`}
                                      className="w-20 h-16 rounded-[8px] object-cover"
                                    />
                                  )}
                                  <div className="flex items-center justify-between gap-1 text-[10px]">
                                    <button
                                      type="button"
                                      onClick={() => moveGalleryPhoto(idx, -1)}
                                      disabled={idx === 0}
                                      className="px-1 rounded bg-[#f3f5ef] disabled:opacity-40 cursor-pointer"
                                      title="Move left"
                                    >
                                      ←
                                    </button>
                                    {!isVid && (
                                      <button
                                        type="button"
                                        onClick={() => setCoverImage(photo)}
                                        className="px-1.5 py-0.5 rounded bg-[#edf1e6] text-[#617947] font-bold cursor-pointer"
                                      >
                                        {v.makeCover}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => moveGalleryPhoto(idx, 1)}
                                      disabled={idx === galleryPhotos.length - 1}
                                      className="px-1 rounded bg-[#f3f5ef] disabled:opacity-40 cursor-pointer"
                                      title="Move right"
                                    >
                                      →
                                    </button>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setGalleryPhotos((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#b9493f] text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    ×
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        <div className="flex gap-2">
                          <input
                            value={newGalleryUrl}
                            onChange={(e) => setNewGalleryUrl(e.target.value)}
                            placeholder={v.pasteGalleryUrl}
                            className="flex-1 p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!newGalleryUrl.trim()) return;
                              setGalleryPhotos((prev) => [...prev, newGalleryUrl.trim()]);
                              setNewGalleryUrl("");
                            }}
                            className="px-3 py-1.5 rounded-[9px] bg-[#617947] text-white text-[11px] font-bold cursor-pointer"
                          >
                            {v.addUrlBtn}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.shopName}
                          </label>
                          <input
                            value={shopName}
                            onChange={(e) => setShopName(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.phoneNumber}
                          </label>
                          <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.cityLabel}
                          </label>
                          <select
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                          >
                            {cities.map((c) => (
                              <option key={c.id} value={c.name}>
                                {c.name}
                              </option>
                            ))}
                            {!cities.some((c) => c.name === city) && city && (
                              <option value={city}>{city}</option>
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.areaLocality}
                          </label>
                          <input
                            value={area}
                            onChange={(e) => setArea(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.mealType}
                          </label>
                          <select
                            value={kind}
                            onChange={(e) => setKind(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                          >
                            <option value="veg">{v.pureVeg}</option>
                            <option value="nonveg">{v.nonVeg}</option>
                            <option value="both">{v.vegNonVeg}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.highlightTag}
                          </label>
                          <input
                            value={badgeTag}
                            onChange={(e) => setBadgeTag(e.target.value)}
                            placeholder="Loved by locals"
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.distanceKmLabel}
                          </label>
                          <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={distanceKm}
                            onChange={(e) => setDistanceKm(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                          />
                        </div>
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.travelTimeMinLabel}
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={travelTimeMin}
                            onChange={(e) => setTravelTimeMin(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold mb-1">
                          {v.fullAddress}
                        </label>
                        <input
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold mb-1">
                          {v.aboutKitchen}
                        </label>
                        <textarea
                          rows={2}
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                        />
                      </div>

                      <ShiftHoursEditor
                        value={hours}
                        onChange={setHours}
                        lang={lang}
                        labels={{
                          title: v.servingHours,
                          shift1Label: v.shift1RequiredLabel,
                          shift2Label: v.shift2OptionalLabel,
                          fromLabel: v.shiftFromLabel,
                          toLabel: v.shiftToLabel,
                        }}
                      />

                      <div>
                        <label className="block text-[12px] font-semibold mb-1">
                          {v.priceRange}
                        </label>
                        <input
                          value={priceRange}
                          onChange={(e) => setPriceRange(e.target.value)}
                          placeholder="₹90–₹160"
                          className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                        />
                      </div>

                      <div>
                        <label className="block text-[12px] font-semibold mb-1">
                          {v.todaysSpecial}
                        </label>
                        <input
                          value={todaysSpecial}
                          onChange={(e) => setTodaysSpecial(e.target.value)}
                          className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.googleMapsUrl}
                          </label>
                          <div className="flex gap-1.5">
                            <input
                              value={googleMapsUrl}
                              onChange={(e) => setGoogleMapsUrl(e.target.value)}
                              className="flex-1 min-w-0 p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                            />
                            <button
                              type="button"
                              onClick={handleExtractCoordsFromUrl}
                              className="px-2.5 rounded-[10px] bg-[#f4f7ef] border border-[#c6d3b6] text-[#617947] text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              {v.extractMapsBtn}
                            </button>
                          </div>
                        </div>
                        <div>
                          <label className="block text-[12px] font-semibold mb-1">
                            {v.fssaiLicenseNo}
                          </label>
                          <input
                            value={licenseNumber}
                            onChange={(e) => setLicenseNumber(e.target.value)}
                            className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                          />
                        </div>
                      </div>

                      {/* Interactive Map Pin & GPS Coordinate Picker */}
                      <div className="p-3 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="text-[12px] font-bold text-[#202b24]">{v.mapPinTitle}</div>
                            <div className="text-[11px] text-[#738078]">{v.mapPinHint}</div>
                          </div>
                          <button
                            type="button"
                            onClick={handleUseVendorGps}
                            className="px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[11px] font-bold cursor-pointer shrink-0"
                          >
                            ◎ {v.useGpsBtn}
                          </button>
                        </div>

                        <VendorMapPicker
                          lat={Number(lat) || 18.5074}
                          lng={Number(lng) || 73.8077}
                          shopName={shopName || activeKhanawal.name}
                          hint={v.mapPinHint}
                          onPickCoords={(pickedLat, pickedLng) => {
                            setLat(String(pickedLat));
                            setLng(String(pickedLng));
                          }}
                        />

                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-semibold mb-1">
                              {v.latitudeLabel}
                            </label>
                            <input
                              type="number"
                              step="0.0001"
                              value={lat}
                              onChange={(e) => setLat(e.target.value)}
                              className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12px] bg-white"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-semibold mb-1">
                              {v.longitudeLabel}
                            </label>
                            <input
                              type="number"
                              step="0.0001"
                              value={lng}
                              onChange={(e) => setLng(e.target.value)}
                              className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12px] bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Food Safety Certificate / Document Upload */}
                      <div className="p-3 rounded-[12px] border border-[#e7e9e2] bg-[#fbfcf9] flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[12px] min-w-0">
                          <div className="font-bold text-[#202b24]">{v.foodSafetyDocLabel}</div>
                          {foodSafetyDocName && (
                            <div className="text-[#617947] truncate">
                              {v.uploadedDocPrefix}: {foodSafetyDocName}
                            </div>
                          )}
                        </div>
                        <label className="px-3 py-1.5 rounded-full bg-[#edf1e6] text-[#617947] text-[11px] font-bold cursor-pointer shrink-0">
                          {v.uploadSafetyDoc}
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            className="hidden"
                            onChange={(e) => handleSafetyDocSelect(e.target.files?.[0])}
                          />
                        </label>
                      </div>

                      {/* KYC Identity Fields (PAN + Aadhaar) */}
                      <div className="p-3.5 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-3">
                        <div className="text-[12px] font-bold text-[#202b24]">
                          KYC Documents (PAN &amp; Aadhaar)
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="block text-[11.5px] font-semibold">PAN Number</label>
                            <input
                              value={panNumber}
                              onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                              placeholder="ABCDE1234F"
                              className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                            />
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-[#617947] truncate">
                                {panDocName || (panDocUrl ? "PAN Uploaded" : "No PAN file")}
                              </span>
                              <label className="px-2.5 py-1 rounded-full bg-[#edf1e6] text-[#617947] font-bold cursor-pointer shrink-0">
                                Upload PAN
                                <input
                                  type="file"
                                  accept="image/*,.pdf"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    try {
                                      const url = file.type.startsWith("image/")
                                        ? await compressImageToDataUrl(file, 1200, 0.85)
                                        : await new Promise<string>((resolve, reject) => {
                                            const r = new FileReader();
                                            r.onload = () => resolve(String(r.result || ""));
                                            r.onerror = () => reject(new Error("Read error"));
                                            r.readAsDataURL(file);
                                          });
                                      setPanDocName(file.name);
                                      setPanDocUrl(url);
                                    } catch {
                                      setErrorMsg("Could not read PAN file.");
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <label className="block text-[11.5px] font-semibold">Aadhaar Number</label>
                            <input
                              value={aadhaarNumber}
                              onChange={(e) => setAadhaarNumber(e.target.value)}
                              placeholder="12-digit Aadhaar"
                              className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                            />
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-[#617947] truncate">
                                {aadhaarDocName || (aadhaarDocUrl ? "Aadhaar Uploaded" : "No Aadhaar file")}
                              </span>
                              <label className="px-2.5 py-1 rounded-full bg-[#edf1e6] text-[#617947] font-bold cursor-pointer shrink-0">
                                Upload Aadhaar
                                <input
                                  type="file"
                                  accept="image/*,.pdf"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    try {
                                      const url = file.type.startsWith("image/")
                                        ? await compressImageToDataUrl(file, 1200, 0.85)
                                        : await new Promise<string>((resolve, reject) => {
                                            const r = new FileReader();
                                            r.onload = () => resolve(String(r.result || ""));
                                            r.onerror = () => reject(new Error("Read error"));
                                            r.readAsDataURL(file);
                                          });
                                      setAadhaarDocName(file.name);
                                      setAadhaarDocUrl(url);
                                    } catch {
                                      setErrorMsg("Could not read Aadhaar file.");
                                    }
                                  }}
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      </div>

                      {isAdminPreview && (
                        <div className="p-4 rounded-[14px] border border-[#c6d3b6] bg-[#f4f7ef] space-y-3">
                          <div className="text-[12px] font-bold uppercase tracking-wider text-[#4f6439]">
                            Admin Verification, Plan &amp; Billing Controls
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[12px]">
                            <div>
                              <label className="block font-semibold mb-1">Shop Status</label>
                              <select
                                value={adminShopStatus}
                                onChange={(e) => setAdminShopStatus(e.target.value)}
                                className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                              >
                                <option value="LIVE">LIVE</option>
                                <option value="PENDING_REVIEW">PENDING_REVIEW</option>
                                <option value="APPROVED_FEE_PENDING">APPROVED_FEE_PENDING</option>
                                <option value="SUSPENDED">SUSPENDED</option>
                                <option value="NOT_APPROVED">NOT_APPROVED</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-semibold mb-1">Fee Status</label>
                              <select
                                value={adminFeeStatus}
                                onChange={(e) => setAdminFeeStatus(e.target.value)}
                                className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                              >
                                <option value="PAID_CONFIRMED">PAID_CONFIRMED</option>
                                <option value="UNPAID">UNPAID</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-semibold mb-1">Fee Amount (₹)</label>
                              <input
                                type="number"
                                min={0}
                                value={adminFeeAmount}
                                onChange={(e) => setAdminFeeAmount(e.target.value)}
                                className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold mb-1">Subscription Plan</label>
                              <select
                                value={adminPlanCycle}
                                onChange={(e) => setAdminPlanCycle(e.target.value)}
                                className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                              >
                                <option value="PLAN_6M">6 Months Plan (₹1,000)</option>
                                <option value="PLAN_1Y">1 Year Plan (₹2,000)</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-semibold mb-1">Valid Until Date</label>
                              <input
                                type="date"
                                value={adminRenewalDate}
                                onChange={(e) => setAdminRenewalDate(e.target.value)}
                                className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                              />
                            </div>
                            <div>
                              <label className="block font-semibold mb-1">Admin Tags (comma sep)</label>
                              <input
                                value={adminTagsText}
                                onChange={(e) => setAdminTagsText(e.target.value)}
                                placeholder="verified, top_hygiene"
                                className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white"
                              />
                            </div>
                          </div>
                          <div>
                            <label className="block text-[12px] font-semibold mb-1">
                              Admin Notes / Recommendations
                            </label>
                            <input
                              value={adminRecommendations}
                              onChange={(e) => setAdminRecommendations(e.target.value)}
                              className="w-full p-2 border border-[#c6d3b6] rounded-[9px] bg-white text-[12.5px]"
                            />
                          </div>
                        </div>
                      )}

                      <label className="flex items-center gap-2 text-[13px] cursor-pointer pt-1">
                        <input
                          type="checkbox"
                          checked={isCallEnabled}
                          onChange={(e) => setIsCallEnabled(e.target.checked)}
                          className="accent-[#617947]"
                        />
                        {v.allowCallButtonLabel}
                      </label>

                      <button
                        type="submit"
                        className="bg-[#617947] hover:bg-[#4f6439] text-white px-5 py-2.5 rounded-full text-[13px] font-bold cursor-pointer w-full"
                      >
                        {v.saveAllShopBtn}
                      </button>
                    </form>
                  </section>
                )}

                {/* Full Menu Editor Tab */}
                {vendorTab === "menu" && (
                    <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                      <h2 className="font-playfair font-bold text-[22px] m-0">
                        {v.manageMenuTitle} ({activeKhanawal.menuItems.length})
                      </h2>

                      <div className="space-y-2.5">
                        {activeKhanawal.menuItems.map((item) => (
                          <div
                            key={item.id}
                            className="p-3 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-2.5"
                          >
                            {editingDishId === item.id ? (
                              <div className="space-y-2.5">
                                <div className="flex items-center gap-3">
                                  <img
                                    src={editDishImage || item.imageUrl}
                                    alt={editDishName}
                                    className="w-16 h-16 rounded-[10px] object-cover border border-[#e7e9e2] shrink-0"
                                  />
                                  <div className="flex-1 space-y-1.5">
                                    <label className="inline-block px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[11px] font-bold cursor-pointer">
                                      {v.uploadNewDishImg}
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) =>
                                          handleFileSelect(e.target.files?.[0], setEditDishImage)
                                        }
                                      />
                                    </label>
                                    <input
                                      value={editDishImage}
                                      onChange={(e) => setEditDishImage(e.target.value)}
                                      placeholder={v.pasteDishUrl}
                                      className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12px] bg-white"
                                    />
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <input
                                    value={editDishName}
                                    onChange={(e) => setEditDishName(e.target.value)}
                                    placeholder={v.dishNamePlaceholder}
                                    className="sm:col-span-2 p-2 border border-[#e7e9e2] rounded-[8px] text-[13px] bg-white"
                                  />
                                  <input
                                    type="number"
                                    value={editDishPrice}
                                    onChange={(e) => setEditDishPrice(e.target.value)}
                                    placeholder="₹"
                                    className="p-2 border border-[#e7e9e2] rounded-[8px] text-[13px] bg-white"
                                  />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <select
                                    value={editDishCategory}
                                    onChange={(e) => setEditDishCategory(e.target.value)}
                                    className="p-2 border border-[#e7e9e2] rounded-[8px] text-[12px] bg-white"
                                  >
                                    <option>Thali</option>
                                    <option>Meal</option>
                                    <option>Rice</option>
                                    <option>Side</option>
                                    <option>Starter</option>
                                    <option>Sweet</option>
                                    <option>Comfort</option>
                                  </select>
                                  <label className="flex items-center gap-1.5 text-[12px] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={editDishSpecial}
                                      onChange={(e) => setEditDishSpecial(e.target.checked)}
                                      className="accent-[#617947]"
                                    />
                                    {v.specialCheckbox}
                                  </label>
                                  <div className="flex gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => saveEditDish(item.id)}
                                      className="px-3.5 py-1.5 rounded-full bg-[#617947] text-white text-[12px] font-bold cursor-pointer"
                                    >
                                      {v.saveChanges}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingDishId(null)}
                                      className="px-3 py-1.5 rounded-full bg-white border border-[#e7e9e2] text-[12px] cursor-pointer"
                                    >
                                      {v.cancel}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <img
                                    src={item.imageUrl}
                                    alt={item.name}
                                    className="w-12 h-12 rounded-[9px] object-cover border border-[#e7e9e2] shrink-0"
                                  />
                                  <div className="text-[13px] min-w-0">
                                    <div className="font-bold truncate">
                                      {item.name}
                                      {item.isSpecial && (
                                        <span className="ml-1.5 text-[10px] px-2 py-0.5 rounded-full bg-[#fff7ed] text-[#c77b3d] border border-[#f2cca8]">
                                          {v.specialBadge}
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-[#738078]">
                                      ₹{item.price} · {item.category}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleDish(item.id, item.isAvailable)}
                                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${item.isAvailable
                                      ? "bg-[#edf1e6] text-[#617947]"
                                      : "bg-[#fdf2f0] text-[#b9493f]"
                                      }`}
                                  >
                                    {item.isAvailable ? v.available : v.paused}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => startEditDish(item)}
                                    className="px-2.5 py-1 rounded-full bg-white border border-[#c6d3b6] text-[#617947] text-[11px] font-bold cursor-pointer"
                                  >
                                    {v.edit}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteDish(item.id)}
                                    className="px-2.5 py-1 rounded-full bg-white border border-[#e7b9b2] text-[#b9493f] text-[11px] font-semibold cursor-pointer"
                                  >
                                    {v.deleteBtn}
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* Create New Menu Item with Image Upload */}
                      <form
                        onSubmit={handleAddDish}
                        className="pt-3 border-t border-[#e7e9e2] space-y-2.5"
                      >
                        <div className="text-[12px] font-bold text-[#617947]">
                          {v.createNewMenuItem}
                        </div>
                        <div className="flex items-center gap-3">
                          <img
                            src={newDishImage}
                            alt="New dish preview"
                            className="w-14 h-14 rounded-[10px] object-cover border border-[#e7e9e2] shrink-0"
                          />
                          <div className="flex-1 space-y-1.5">
                            <label className="inline-block px-3 py-1 rounded-full bg-[#edf1e6] text-[#617947] text-[11px] font-bold cursor-pointer">
                              {v.uploadDishPhoto}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) =>
                                  handleFileSelect(e.target.files?.[0], setNewDishImage)
                                }
                              />
                            </label>
                            <input
                              value={newDishImage}
                              onChange={(e) => setNewDishImage(e.target.value)}
                              placeholder={v.pasteDishPhotoUrl}
                              className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[12px]"
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <input
                            required
                            value={newDishName}
                            onChange={(e) => setNewDishName(e.target.value)}
                            placeholder={v.dishNamePlaceholder}
                            className="flex-1 min-w-[140px] p-2 border border-[#e7e9e2] rounded-[9px] text-[13px]"
                          />
                          <input
                            type="number"
                            required
                            value={newDishPrice}
                            onChange={(e) => setNewDishPrice(e.target.value)}
                            placeholder="₹"
                            className="w-20 p-2 border border-[#e7e9e2] rounded-[9px] text-[13px]"
                          />
                          <select
                            value={newDishCategory}
                            onChange={(e) => setNewDishCategory(e.target.value)}
                            className="p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white"
                          >
                            <option>Thali</option>
                            <option>Meal</option>
                            <option>Rice</option>
                            <option>Side</option>
                            <option>Starter</option>
                            <option>Sweet</option>
                            <option>Comfort</option>
                          </select>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <label className="flex items-center gap-2 text-[12px] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={newDishSpecial}
                              onChange={(e) => setNewDishSpecial(e.target.checked)}
                              className="accent-[#617947]"
                            />
                            {v.markAsSpecial}
                          </label>
                          <button
                            type="submit"
                            className="bg-[#617947] text-white px-4 py-2 rounded-full text-[12px] font-bold cursor-pointer"
                          >
                            {v.addDishBtn}
                          </button>
                        </div>
                      </form>
                    </section>
                )}

                {/* Editable Header Carousel Ads Tab */}
                {vendorTab === "ads" && (
                    <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                      <h2 className="font-playfair font-bold text-[22px] m-0">
                        {v.carouselAdsTitle} ({activeKhanawal.adCampaigns?.length || 0})
                      </h2>
                      <p className="text-[12px] text-[#738078] m-0">{v.carouselAdsDesc}</p>

                      {activeKhanawal.adCampaigns && activeKhanawal.adCampaigns.length > 0 && (
                        <div className="space-y-2">
                          {activeKhanawal.adCampaigns.map((ad) => (
                            <div
                              key={ad.id}
                              className="p-3 rounded-[12px] border border-[#e7e9e2] bg-[#fbfcf9]"
                            >
                              {editingAdId === ad.id ? (
                                <div className="space-y-2">
                                  <input
                                    value={editAdHeadline}
                                    onChange={(e) => setEditAdHeadline(e.target.value)}
                                    placeholder={v.adHeadlinePlaceholder}
                                    className="w-full p-2 border border-[#e7e9e2] rounded-[8px] text-[13px] bg-white"
                                  />
                                  <div className="flex flex-wrap gap-2">
                                    <input
                                      value={editAdSubtext}
                                      onChange={(e) => setEditAdSubtext(e.target.value)}
                                      placeholder={v.adSubtextPlaceholder}
                                      className="flex-1 min-w-[140px] p-2 border border-[#e7e9e2] rounded-[8px] text-[12px] bg-white"
                                    />
                                    <select
                                      value={editAdPlanType}
                                      onChange={(e) => setEditAdPlanType(e.target.value)}
                                      className="p-2 border border-[#e7e9e2] rounded-[8px] text-[12px] bg-white"
                                    >
                                      <option value="FEATURED_DISH">{v.featuredDish}</option>
                                      <option value="WEEKEND_SPECIAL">{v.weekendSpecial}</option>
                                      <option value="DAILY_THALI">{v.dailyThali}</option>
                                    </select>
                                  </div>
                                  <div className="flex gap-2 justify-end">
                                    <button
                                      type="button"
                                      onClick={() => saveEditAd(ad.id)}
                                      className="px-3.5 py-1.5 rounded-full bg-[#617947] text-white text-[12px] font-bold cursor-pointer"
                                    >
                                      {v.saveAdBtn}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingAdId(null)}
                                      className="px-3 py-1.5 rounded-full bg-white border border-[#e7e9e2] text-[12px] cursor-pointer"
                                    >
                                      {v.cancel}
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="text-[13px] font-bold truncate">
                                      {ad.headline}
                                    </div>
                                    <div className="text-[11px] text-[#738078] truncate">
                                      {ad.planType} · {ad.subtext}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleAd(ad.id, ad.isActive)}
                                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${ad.isActive
                                        ? "bg-[#edf1e6] text-[#617947]"
                                        : "bg-[#f3f5ef] text-[#738078]"
                                        }`}
                                    >
                                      {ad.isActive ? v.active : v.paused}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => startEditAd(ad)}
                                      className="px-2.5 py-1 rounded-full bg-white border border-[#c6d3b6] text-[#617947] text-[11px] font-bold cursor-pointer"
                                    >
                                      {v.edit}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteAd(ad.id)}
                                      className="px-2.5 py-1 rounded-full bg-white border border-[#e7b9b2] text-[#b9493f] text-[11px] font-semibold cursor-pointer"
                                    >
                                      {v.deleteBtn}
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}

                      <form onSubmit={handleCreateAd} className="space-y-2 pt-2 border-t border-[#e7e9e2]">
                        <input
                          required
                          value={adHeadline}
                          onChange={(e) => setAdHeadline(e.target.value)}
                          placeholder={v.adHeadlinePlaceholder}
                          className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[13px]"
                        />
                        <div className="flex flex-wrap gap-2">
                          <input
                            value={adSubtext}
                            onChange={(e) => setAdSubtext(e.target.value)}
                            placeholder={v.adSubtextPlaceholder}
                            className="flex-1 p-2 border border-[#e7e9e2] rounded-[9px] text-[13px]"
                          />
                          <select
                            value={adPlanType}
                            onChange={(e) => setAdPlanType(e.target.value)}
                            className="p-2 border border-[#e7e9e2] rounded-[9px] text-[12px] bg-white"
                          >
                            <option value="FEATURED_DISH">{v.featuredDish}</option>
                            <option value="WEEKEND_SPECIAL">{v.weekendSpecial}</option>
                            <option value="DAILY_THALI">{v.dailyThali}</option>
                          </select>
                          <button
                            type="submit"
                            className="bg-[#617947] text-white px-4 py-2 rounded-full text-[12px] font-bold cursor-pointer"
                          >
                            {v.launchAdBtn}
                          </button>
                        </div>
                      </form>
                    </section>
                )}

                {/* Customer Honest Reviews Tab */}
                {vendorTab === "reviews" && (
                    <section className="bg-white border border-[#e7e9e2] rounded-[20px] p-5 space-y-3">
                      <div className="flex flex-wrap justify-between items-center gap-2">
                        <div>
                          <h2 className="font-playfair font-bold text-[22px] m-0">
                            {v.customerReviewsTitle} ({activeKhanawal.reviews?.length || 0})
                          </h2>
                          <p className="text-[12.5px] text-[#738078] m-0">{v.customerReviewsDesc}</p>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#fef7e6] border border-[#f3d99b] text-[#9b6a09] text-[12px] font-bold">
                          ★ {activeKhanawal.rating} / 5 ({activeKhanawal.reviewCount})
                        </span>
                      </div>

                      {!activeKhanawal.reviews || activeKhanawal.reviews.length === 0 ? (
                        <p className="text-[13.5px] text-[#738078] m-0">{v.noCustomerReviews}</p>
                      ) : (
                        <div className="space-y-2.5 max-h-[420px] overflow-auto pr-1">
                          {activeKhanawal.reviews.map((rev) => {
                            const stars = Math.min(5, Math.max(1, Math.round(rev.rating || 5)));
                            let tags: string[] = [];
                            try {
                              tags = JSON.parse(rev.tagsJson || "[]");
                            } catch {
                              tags = [];
                            }
                            return (
                              <div
                                key={rev.id}
                                className="p-3.5 rounded-[14px] border border-[#e7e9e2] bg-[#fbfcf9] space-y-1.5"
                              >
                                <div className="flex flex-wrap justify-between items-center gap-2 text-[13px]">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <b>{rev.authorName}</b>
                                    {rev.isVerifiedDineIn && (
                                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] font-bold">
                                        {v.verifiedDineInBadge}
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
                                  <div className="flex items-center gap-2">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#fef7e6] border border-[#f3d99b] text-[#9b6a09] text-[11.5px] font-bold">
                                      {"★".repeat(stars)}
                                      {"☆".repeat(5 - stars)} ({rev.rating}/5)
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteReview(rev.id)}
                                      className="px-2.5 py-0.5 rounded-full bg-[#fdf2f0] border border-[#e7b9b2] text-[#b9493f] hover:bg-[#fbe5e1] text-[11px] font-bold cursor-pointer"
                                    >
                                      {v.deleteBtn}
                                    </button>
                                  </div>
                                </div>
                                <p className="text-[13px] text-[#35423a] m-0 leading-[1.5]">
                                  {rev.comment}
                                </p>
                                {tags.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                                    {tags.map((tag) => (
                                      <span
                                        key={tag}
                                        className="text-[10px] px-2 py-0.5 rounded-full bg-[#f4f7ef] text-[#687a4c] font-semibold"
                                      >
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </section>
                )}
                  </div>
                </div>
              </>
            )
          )}
        </main>
      )}

      <VendorEnrollModal
        open={enrollOpen}
        onClose={() => setEnrollOpen(false)}
        onEnrolled={() => loadDashboard(true)}
      />
    </div>
  );
}

"use client";

import { useState } from "react";
import { apiFetch } from "@/lib/api";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { useCities } from "@/lib/useCities";

interface VendorEnrollModalProps {
  open: boolean;
  onClose: () => void;
  onEnrolled?: () => void;
}

const MARKETING_PLANS = [
  { id: "NONE", label: "Listing Only (₹0 add-on)" },
  { id: "ALL_PLAN", label: "All Plan Bundle (+₹2,500)" },
  { id: "META_ADS", label: "Meta Ads (+₹1,000)" },
  { id: "GOOGLE_ADS", label: "Google Ads (+₹1,200)" },
  { id: "PERFORMANCE_MARKETING", label: "Performance Marketing (+₹1,500)" },
  { id: "CONTENT_MANAGEMENT", label: "Content Management (+₹900)" },
  { id: "BRAND_GROWTH", label: "Brand Growth Program (+₹1,800)" },
  { id: "WEB_DEVELOPMENT", label: "Web Development (+₹2,000)" },
];

export default function VendorEnrollModal({ open, onClose, onEnrolled }: VendorEnrollModalProps) {
  const { cities } = useCities();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("Pune");
  const [address, setAddress] = useState("");
  const [googleMapsUrl, setGoogleMapsUrl] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [kind, setKind] = useState("veg");
  const [hours, setHours] = useState("11:30 AM – 3:00 PM · 7:30 PM – 10:00 PM");
  const [todaysSpecial, setTodaysSpecial] = useState("");
  const [description, setDescription] = useState("");
  const [dishName, setDishName] = useState("Daily Homely Thali");
  const [dishPrice, setDishPrice] = useState("140");
  const [onboardingTier, setOnboardingTier] = useState<"SELF_500" | "TEAM_1500">("SELF_500");
  const [marketingPlan, setMarketingPlan] = useState("NONE");
  const [isNotHotelConfirmed, setIsNotHotelConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    name: string;
    feeAmount: number;
    aiCheckStatus: string;
    aiCheckNotes?: string;
  } | null>(null);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!isNotHotelConfirmed) {
      setError("Mandatory Alert: Please confirm this is a homely Khanaval and NOT a hotel or restaurant.");
      return;
    }
    if (!termsAccepted) {
      setError("Please accept Terms & Conditions for AI Pre-Approval & Admin Review.");
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name,
        phone,
        area,
        city,
        address,
        googleMapsUrl,
        licenseNumber,
        kind,
        hours,
        todaysSpecial,
        description: description || "Homely seasonal meals cooked fresh.",
        onboardingTier,
        marketingPlan,
        isNotHotelConfirmed,
        termsAccepted,
        menuItems: [{ name: dishName || "Homely Thali", price: Number(dishPrice) || 130, isSpecial: true }],
      };

      const orderRes = await apiFetch<{
        paymentSkipped?: boolean;
        keyId?: string;
        orderId?: string;
        amount?: number;
        amountInr: number;
        currency?: string;
      }>("/api/payments/razorpay/vendor-order", {
        method: "POST",
        body: JSON.stringify({ ...payload, flow: "ENROLL" }),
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
          title: "Khanaval Enrollment Fee",
          description: `${onboardingTier === "TEAM_1500" ? "Team Setup" : "Self Submit"} Fee (₹${orderRes.amountInr})`,
          prefill: {
            name: name.trim(),
            contact: phone.trim(),
          },
          notes: {
            businessName: name.trim(),
            city,
            onboardingTier,
          },
        });
      }

      const res = await apiFetch<{
        khanawal: { name: string; feeAmount: number; aiCheckStatus: string; aiCheckNotes?: string };
      }>("/api/vendor/enroll", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          ...paymentProof,
        }),
      });
      setResult(res.khanawal);
      if (onEnrolled) onEnrolled();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to submit application");
    } finally {
      setSubmitting(false);
    }
  }

  function resetAndClose() {
    setResult(null);
    setError("");
    onClose();
  }

  return (
    <div
      className="fixed inset-0 bg-[#17221db0] flex items-center justify-center p-[18px] z-30"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="bg-white rounded-[22px] w-[min(640px,100%)] max-h-[92vh] overflow-auto shadow-[0_25px_80px_#0003] p-[25px]">
        <div className="flex justify-between items-start">
          <div>
            <div className="text-[#286647] text-[12px] font-bold tracking-[1.8px] uppercase">
              Join our local food community
            </div>
            <h2 className="font-playfair font-bold text-[26px] my-[7px]">
              List your Khanaval
            </h2>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="bg-[#f1f3ed] rounded-[9px] w-[34px] h-[34px] text-[19px] text-[#536058] cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Mandatory Not Hotels & No Restaurants Alert */}
        <div className="bg-[#fff7ed] border border-[#f2cca8] text-[#9a4d17] rounded-[12px] p-3 text-[13px] font-semibold my-2">
          ⚠ Mandatory Policy Alert: Strictly for genuine homely Khanavals &amp; messes. <b>Not Hotels &amp; No Commercial Restaurants.</b>
        </div>

        {result ? (
          <div className="text-center py-4">
            <div className="text-[48px] text-[#286647] my-2">✓</div>
            <div className="text-[#286647] text-[12px] font-bold tracking-[1.8px] uppercase">
              Application submitted for Admin review
            </div>
            <h3 className="font-playfair font-bold text-[24px] mt-1">{result.name}</h3>
            <p className="text-[#738078] text-[14px] mt-2 leading-[1.55]">
              Your Khanaval becomes visible to customers after Admin approval (within 24 hours) and platform fee confirmation (₹{result.feeAmount}).
            </p>
            <div className="bg-[#f3f6ee] text-[#286647] rounded-[11px] p-3 text-[13px] my-4 text-left">
              <b>AI Pre-Check ({result.aiCheckStatus}):</b> {result.aiCheckNotes}
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              className="bg-[#286647] text-white rounded-[11px] px-5 py-3 font-bold w-full cursor-pointer"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 mt-2">
            {error && (
              <div className="p-3 rounded-[10px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Business name *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aai’s Kitchen"
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Phone number *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Area / Locality *</label>
                <input
                  required
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="e.g. Kothrud"
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">City *</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white outline-[#9fc2a1]"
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
            </div>

            <div>
              <label className="block text-[13px] font-semibold mb-1.5">Full street address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Lane, landmark, pin code"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Google Maps link</label>
                <input
                  value={googleMapsUrl}
                  onChange={(e) => setGoogleMapsUrl(e.target.value)}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">FSSAI / Kitchen License</label>
                <input
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="FSSAI-MH-..."
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Meal type</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white outline-[#9fc2a1]"
                >
                  <option value="veg">Pure Veg</option>
                  <option value="nonveg">Non-Veg</option>
                  <option value="both">Veg &amp; Non-Veg</option>
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Serving hours</label>
                <input
                  value={hours}
                  onChange={(e) => setHours(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Signature dish / Menu item</label>
                <input
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Price (₹)</label>
                <input
                  type="number"
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold mb-1.5">Today’s Special &amp; Short Description</label>
              <input
                value={todaysSpecial}
                onChange={(e) => setTodaysSpecial(e.target.value)}
                placeholder="e.g. Pithla Bhakri with fresh Thecha"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1] mb-2"
              />
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell diners what makes your home kitchen special"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
              />
            </div>

            {/* Enrollment Fee Tier: Self 500 vs Our Team 1500 */}
            <div className="bg-[#f8f8f1] border border-[#e7e9e2] rounded-[14px] p-3">
              <div className="text-[13px] font-semibold mb-2">Enrollment Submission Tier</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOnboardingTier("SELF_500")}
                  className={`p-3 rounded-[10px] border text-left cursor-pointer ${
                    onboardingTier === "SELF_500"
                      ? "border-[#286647] bg-[#e8f1e7]"
                      : "border-[#e7e9e2] bg-white"
                  }`}
                >
                  <div className="font-bold text-[13px]">Your Form Submit · ₹500</div>
                  <div className="text-[12px] text-[#738078]">Self-onboarding &amp; menu upload</div>
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardingTier("TEAM_1500")}
                  className={`p-3 rounded-[10px] border text-left cursor-pointer ${
                    onboardingTier === "TEAM_1500"
                      ? "border-[#286647] bg-[#e8f1e7]"
                      : "border-[#e7e9e2] bg-white"
                  }`}
                >
                  <div className="font-bold text-[13px]">Our Team Setup · ₹1,500</div>
                  <div className="text-[12px] text-[#738078]">Photo shoot, map pin &amp; assisted setup</div>
                </button>
              </div>

              <div className="mt-3">
                <label className="block text-[13px] font-semibold mb-1.5">
                  Optional Advertise &amp; Growth Plan
                </label>
                <select
                  value={marketingPlan}
                  onChange={(e) => setMarketingPlan(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white outline-[#9fc2a1]"
                >
                  {MARKETING_PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-1 text-[13px]">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isNotHotelConfirmed}
                  onChange={(e) => setIsNotHotelConfirmed(e.target.checked)}
                  className="mt-1 accent-[#286647]"
                />
                <span>
                  <b>Mandatory Confirmation:</b> This kitchen is a genuine homely Khanaval / mess and <b>NOT a hotel or commercial restaurant</b>.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-1 accent-[#286647]"
                />
                <span>
                  I accept the <b>Terms &amp; Conditions</b> and consent to <b>AI Pre-Approval &amp; Admin verification</b>.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bg-[#286647] text-white rounded-[11px] px-[17px] py-3 font-bold w-full cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

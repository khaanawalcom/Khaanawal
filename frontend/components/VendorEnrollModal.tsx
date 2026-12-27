"use client";

import { useState } from "react";
import ShiftHoursEditor from "@/components/ShiftHoursEditor";
import { apiFetch } from "@/lib/api";
import { showToast } from "@/components/Toaster";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { useCities } from "@/lib/useCities";

interface VendorEnrollModalProps {
  open: boolean;
  onClose: () => void;
  onEnrolled?: () => void;
}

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
  const onboardingTier = "PLAN_6M" as const;
  const marketingPlan = "NONE" as const;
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
    if (!hours.trim()) {
      const msg = "1st Shift opening and closing time is compulsory.";
      setError(msg);
      showToast.error(msg);
      return;
    }
    if (!isNotHotelConfirmed) {
      const msg = "Mandatory Alert: Please confirm this is a homely Khaanawal and NOT a hotel or restaurant.";
      setError(msg);
      showToast.error(msg);
      return;
    }
    if (!termsAccepted) {
      const msg = "Please accept Terms & Conditions for AI Pre-Approval & Admin Review.";
      setError(msg);
      showToast.error(msg);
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
          title: "Khaanawal Vendor Registration",
          description: `One-time Registration Fee (₹${orderRes.amountInr ?? 200})`,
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
      showToast.success(`Application submitted for ${res.khanawal.name}!`);
      if (onEnrolled) onEnrolled();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to submit application";
      setError(msg);
      showToast.error(msg);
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
            <div className="text-[#617947] text-[12px] font-bold tracking-[1.8px] uppercase">
              Join our local food community
            </div>
            <h2 className="font-playfair font-bold text-[26px] my-[7px]">
              List your Khaanawal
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
          ⚠ Mandatory Policy Alert: Strictly for genuine homely Khaanawals &amp; messes. <b>Not Hotels &amp; No Commercial Restaurants.</b>
        </div>

        {result ? (
          <div className="text-center py-4">
            <div className="text-[48px] text-[#617947] my-2">✓</div>
            <div className="text-[#617947] text-[12px] font-bold tracking-[1.8px] uppercase">
              Application submitted for Admin review
            </div>
            <h3 className="font-playfair font-bold text-[24px] mt-1">{result.name}</h3>
            <p className="text-[#738078] text-[14px] mt-2 leading-[1.55]">
              Your Khaanawal becomes visible to customers after Admin approval (within 24 hours) and platform fee confirmation (₹{result.feeAmount}).
            </p>
            <div className="bg-[#f4f7ef] text-[#617947] rounded-[11px] p-3 text-[13px] my-4 text-left">
              <b>AI Pre-Check ({result.aiCheckStatus}):</b> {result.aiCheckNotes}
            </div>
            <button
              type="button"
              onClick={resetAndClose}
              className="bg-[#617947] text-white rounded-[11px] px-5 py-3 font-bold w-full cursor-pointer"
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
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Phone number *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98XXX XXXXX"
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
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
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">City *</label>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white outline-[#b3c4a0]"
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
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Google Maps link</label>
                <input
                  value={googleMapsUrl}
                  onChange={(e) => setGoogleMapsUrl(e.target.value)}
                  placeholder="https://maps.google.com/?q=..."
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">FSSAI / Kitchen License</label>
                <input
                  value={licenseNumber}
                  onChange={(e) => setLicenseNumber(e.target.value)}
                  placeholder="FSSAI-MH-..."
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold mb-1.5">Meal type</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value)}
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white outline-[#b3c4a0]"
              >
                <option value="veg">Pure Veg</option>
                <option value="nonveg">Non-Veg</option>
                <option value="both">Veg &amp; Non-Veg</option>
              </select>
            </div>

            <ShiftHoursEditor value={hours} onChange={setHours} />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Signature dish / Menu item</label>
                <input
                  value={dishName}
                  onChange={(e) => setDishName(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-semibold mb-1.5">Price (₹)</label>
                <input
                  type="number"
                  value={dishPrice}
                  onChange={(e) => setDishPrice(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold mb-1.5">Today’s Special &amp; Short Description</label>
              <input
                value={todaysSpecial}
                onChange={(e) => setTodaysSpecial(e.target.value)}
                placeholder="e.g. Pithla Bhakri with fresh Thecha"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0] mb-2"
              />
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Tell diners what makes your home kitchen special"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
              />
            </div>

            {/* Khaanawal Registration & Plans */}
            <div className="bg-[#f8f8f1] border border-[#e7e9e2] rounded-[14px] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[13px] font-semibold">Registration Fee + Subscription Plans</div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#edf1e6] border border-[#c6d3b6] text-[#4f6439] text-[11px] font-bold">
                  Reg. Fee: ₹200
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-[10px] border border-[#c6d3b6] bg-[#edf1e6] text-left">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#617947]">
                    6 Months Plan
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-extrabold text-[18px] text-[#202b24]">₹1,000</span>
                  </div>
                  <div className="text-[12px] text-[#536058] mt-0.5">
                    6 months full listing &amp; dashboard access (choose after registration)
                  </div>
                </div>
                <div className="p-3 rounded-[10px] border border-[#e7e9e2] bg-white text-left">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#738078]">
                    1 Year Plan
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-extrabold text-[18px] text-[#202b24]">₹2,000</span>
                  </div>
                  <div className="text-[12px] text-[#536058] mt-0.5">
                    12 months full listing &amp; dashboard access (choose after registration)
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1 text-[13px]">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isNotHotelConfirmed}
                  onChange={(e) => setIsNotHotelConfirmed(e.target.checked)}
                  className="mt-1 accent-[#617947]"
                />
                <span>
                  <b>Mandatory Confirmation:</b> This kitchen is a genuine homely Khaanawal / mess and <b>NOT a hotel or commercial restaurant</b>.
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                  className="mt-1 accent-[#617947]"
                />
                <span>
                  I accept the <b>Terms &amp; Conditions</b> and consent to <b>AI Pre-Approval &amp; Admin verification</b>.
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="bg-[#617947] text-white rounded-[11px] px-[17px] py-3 font-bold w-full cursor-pointer disabled:opacity-60"
            >
              {submitting ? "Processing ₹200 Registration..." : "Pay ₹200 Registration & Submit →"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

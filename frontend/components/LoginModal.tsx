"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, setStoredAuth } from "@/lib/api";
import { LangCode } from "@/lib/i18n";
import { compressImageToDataUrl } from "@/lib/imageUpload";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { User } from "@/lib/types";
import { useCities } from "@/lib/useCities";

export type AuthRole = "CUSTOMER" | "VENDOR" | "ADMIN";
export type AuthMode = "LOGIN" | "SIGNUP";

interface AuthPanelProps {
  lang?: LangCode;
  defaultRole?: AuthRole;
  defaultMode?: AuthMode;
  lockRole?: boolean;
  allowedRoles?: AuthRole[];
  onClose?: () => void;
  onVerified: (user: User) => void;
}

const DEMO_VENDORS = [
  { label: "Aai’s Kitchen", id: "aai@khanawal.in", pass: "khanawal123" },
  { label: "Mauli Khanawal", id: "mauli@khanawal.in", pass: "khanawal123" },
  { label: "Gharacha Swaad", id: "swaad@khanawal.in", pass: "khanawal123" },
  { label: "Annapurna Mess", id: "annapurna@khanawal.in", pass: "khanawal123" },
];

export function AuthPanel({
  lang = "en",
  defaultRole = "CUSTOMER",
  defaultMode = "LOGIN",
  lockRole = false,
  allowedRoles,
  onClose,
  onVerified,
}: AuthPanelProps) {
  const router = useRouter();
  const { cities } = useCities();
  const [role, setRole] = useState<AuthRole>(defaultRole);
  const [mode, setMode] = useState<AuthMode>(defaultMode);

  // Common fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState("1997-08-14");
  const [city, setCity] = useState("Pune");

  // Vendor signup fields (Food Safety + PAN Card + Aadhaar Card)
  const [businessName, setBusinessName] = useState("");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [kind, setKind] = useState("veg");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [foodSafetyDocName, setFoodSafetyDocName] = useState("");
  const [foodSafetyDocUrl, setFoodSafetyDocUrl] = useState("");
  const [panNumber, setPanNumber] = useState("");
  const [panDocName, setPanDocName] = useState("");
  const [panDocUrl, setPanDocUrl] = useState("");
  const [aadhaarNumber, setAadhaarNumber] = useState("");
  const [aadhaarDocName, setAadhaarDocName] = useState("");
  const [aadhaarDocUrl, setAadhaarDocUrl] = useState("");
  const [onboardingTier, setOnboardingTier] = useState<"SELF_500" | "TEAM_1500">("SELF_500");
  const [isNotHotelConfirmed, setIsNotHotelConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [pendingSuccessMsg, setPendingSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setRole(defaultRole);
    setMode(defaultRole === "ADMIN" ? "LOGIN" : defaultMode);
    setPendingSuccessMsg("");
    setError("");
  }, [defaultRole, defaultMode]);

  function switchRole(next: AuthRole) {
    setRole(next);
    if (next === "ADMIN") setMode("LOGIN");
    setPendingSuccessMsg("");
    setError("");
    setPassword("");
    setIdentifier("");
  }

  function finishAuth(user: User) {
    onVerified(user);
    if (!lockRole) {
      if (user.role === "VENDOR") router.push("/vendor");
      else if (user.role === "ADMIN") router.push("/admin");
    }
  }

  async function handleDocUpload(
    file: File | undefined,
    setUrl: (v: string) => void,
    setName: (v: string) => void
  ) {
    if (!file) return;
    setError("");
    try {
      if (file.type.startsWith("image/")) {
        const compressed = await compressImageToDataUrl(file, 1100, 0.85);
        setUrl(compressed);
        setName(file.name);
      } else {
        if (file.size > 2 * 1024 * 1024) {
          setError("Document size must be under 2 MB.");
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error("Could not read document."));
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        });
        setUrl(dataUrl);
        setName(file.name);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to attach document.");
    }
  }

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          identifier,
          password,
          expectedRole: role,
        }),
      });
      setStoredAuth(res.token, res.user);
      finishAuth(res.user);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload = {
        role,
        name,
        phone,
        email: email || undefined,
        password,
        dob: role === "CUSTOMER" ? dob : undefined,
        city,
        preferredLang: lang,
        businessName: role === "VENDOR" ? businessName : undefined,
        area: role === "VENDOR" ? area : undefined,
        address: role === "VENDOR" ? address : undefined,
        kind: role === "VENDOR" ? kind : undefined,
        licenseNumber: role === "VENDOR" ? licenseNumber : undefined,
        foodSafetyDocName: role === "VENDOR" ? foodSafetyDocName : undefined,
        foodSafetyDocUrl: role === "VENDOR" ? foodSafetyDocUrl : undefined,
        panNumber: role === "VENDOR" ? panNumber : undefined,
        panDocName: role === "VENDOR" ? panDocName : undefined,
        panDocUrl: role === "VENDOR" ? panDocUrl : undefined,
        aadhaarNumber: role === "VENDOR" ? aadhaarNumber : undefined,
        aadhaarDocName: role === "VENDOR" ? aadhaarDocName : undefined,
        aadhaarDocUrl: role === "VENDOR" ? aadhaarDocUrl : undefined,
        onboardingTier: role === "VENDOR" ? onboardingTier : undefined,
        isNotHotelConfirmed,
        termsAccepted,
      };

      let paymentProof: {
        razorpay_payment_id?: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      } = {};

      if (role === "VENDOR") {
        // 1. Validate vendor form & check Razorpay order (skips checkout automatically in testing phase)
        const orderRes = await apiFetch<{
          paymentSkipped?: boolean;
          keyId?: string;
          orderId?: string;
          amount?: number;
          amountInr: number;
          currency?: string;
        }>("/api/payments/razorpay/vendor-order", {
          method: "POST",
          body: JSON.stringify({ ...payload, flow: "SIGNUP" }),
        });

        // 2. Open Razorpay Checkout popup only when gateway keys are configured
        if (!orderRes.paymentSkipped && orderRes.keyId && orderRes.orderId && orderRes.amount) {
          paymentProof = await openRazorpayCheckout({
            keyId: orderRes.keyId,
            orderId: orderRes.orderId,
            amountPaise: orderRes.amount,
            currency: orderRes.currency || "INR",
            title: "Khanaval Vendor Onboarding",
            description: `${onboardingTier === "TEAM_1500" ? "Team Setup" : "Self Submit"} Fee (₹${orderRes.amountInr})`,
            prefill: {
              name: name.trim(),
              email: email.trim() || undefined,
              contact: phone.trim(),
            },
            notes: {
              businessName: businessName.trim(),
              city,
              onboardingTier,
            },
          });
        }
      }

      const res = await apiFetch<{
        token?: string;
        pendingApproval?: boolean;
        message?: string;
        user: User;
      }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({
          ...payload,
          ...paymentProof,
        }),
      });

      if (res.pendingApproval) {
        setPendingSuccessMsg(
          res.message ||
            "Your application & Food Safety Document were sent to Admin. Once approved, log in with your credentials."
        );
        return;
      }

      if (res.token) {
        setStoredAuth(res.token, res.user);
        finishAuth(res.user);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setLoading(false);
    }
  }

  const roleTitle =
    role === "VENDOR"
      ? "Vendor Shop Portal"
      : role === "ADMIN"
      ? "Admin Governance Portal"
      : "A little taste of home";

  return (
    <div className="bg-white rounded-[24px] w-[min(540px,100%)] max-h-[92vh] overflow-auto shadow-[0_25px_80px_#0003] p-6 border border-[#e5eae0]">
      <div className="flex justify-between items-start gap-3">
        <div>
          <div className="text-[#286647] text-[11px] font-bold tracking-[1.8px] uppercase">
            Khanaval Access · {role === "CUSTOMER" ? "Client" : role}
          </div>
          <h2 className="font-playfair font-bold text-[26px] my-1">{roleTitle}</h2>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="bg-[#f1f3ed] rounded-[9px] w-[34px] h-[34px] text-[19px] text-[#536058] cursor-pointer shrink-0"
          >
            ×
          </button>
        )}
      </div>

      {/* Role Selector Tabs */}
      {!lockRole && (
        <div
          className={`grid gap-1.5 bg-[#f3f6ef] p-1 rounded-[14px] mt-3 ${
            (allowedRoles?.length || 3) === 2 ? "grid-cols-2" : "grid-cols-3"
          }`}
        >
          {(
            [
              { key: "CUSTOMER", label: "Client" },
              { key: "VENDOR", label: "Vendor" },
              { key: "ADMIN", label: "Admin" },
            ] as const
          )
            .filter((tab) => !allowedRoles || allowedRoles.includes(tab.key))
            .map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => switchRole(tab.key)}
                className={`py-2 rounded-[10px] text-[13px] font-bold cursor-pointer transition ${
                  role === tab.key
                    ? "bg-white text-[#286647] shadow-xs"
                    : "text-[#637067] hover:text-[#202b24]"
                }`}
              >
                {tab.label}
              </button>
            ))}
        </div>
      )}

      {/* Login / Sign Up Switcher (Admin is Login-only) */}
      {role !== "ADMIN" ? (
        <div className="flex border-b border-[#e7e9e2] mt-4 mb-4">
          <button
            type="button"
            onClick={() => {
              setMode("LOGIN");
              setPendingSuccessMsg("");
              setError("");
            }}
            className={`flex-1 pb-2.5 text-[13.5px] font-bold border-b-2 cursor-pointer transition ${
              mode === "LOGIN"
                ? "border-[#286647] text-[#286647]"
                : "border-transparent text-[#738078]"
            }`}
          >
            Log In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("SIGNUP");
              setPendingSuccessMsg("");
              setError("");
            }}
            className={`flex-1 pb-2.5 text-[13.5px] font-bold border-b-2 cursor-pointer transition ${
              mode === "SIGNUP"
                ? "border-[#286647] text-[#286647]"
                : "border-transparent text-[#738078]"
            }`}
          >
            {role === "VENDOR" ? "List your Khanaval (Sign Up)" : "Create Client Account"}
          </button>
        </div>
      ) : (
        <div className="mt-3 mb-4 text-[13px] text-[#738078] border-b border-[#e7e9e2] pb-2.5">
          Authorized Administrator Log In
        </div>
      )}

      {error && (
        <div className="mb-3 p-3 rounded-[11px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
          {error}
        </div>
      )}

      {pendingSuccessMsg ? (
        <div className="py-4 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#e8f1e7] text-[#286647] text-[24px] font-bold grid place-items-center">
            ✓
          </div>
          <div className="text-[11px] font-bold uppercase tracking-[1.6px] text-[#286647]">
            Sent for Admin Approval
          </div>
          <h3 className="font-playfair font-bold text-[24px] m-0">{businessName}</h3>
          <p className="text-[13.5px] text-[#5e6c63] leading-[1.6] m-0">
            {pendingSuccessMsg}
          </p>
          {foodSafetyDocName && (
            <div className="text-[12px] bg-[#f6f8f4] border border-[#e3e9de] rounded-[10px] px-3 py-2 text-[#286647] font-semibold">
              📄 Attached Food Safety Doc: {foodSafetyDocName}
            </div>
          )}
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingSuccessMsg("");
                setMode("LOGIN");
                setIdentifier(email || phone);
              }}
              className="flex-1 bg-[#286647] text-white rounded-[11px] px-4 py-2.5 font-bold text-[13px] cursor-pointer"
            >
              Go to Vendor Log In →
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[11px] border border-[#e7e9e2] text-[13px] font-semibold cursor-pointer"
              >
                Close
              </button>
            )}
          </div>
        </div>
      ) : mode === "LOGIN" ? (
        <form onSubmit={handlePasswordLogin} className="space-y-3">
          <div>
            <label className="block text-[13px] font-semibold mb-1.5">
              {role === "VENDOR"
                ? "Owner Email or Mobile"
                : role === "ADMIN"
                ? "Admin Email or Mobile"
                : "Email or Mobile Number"}
            </label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={
                role === "VENDOR"
                  ? "aai@khanawal.in or +919822011223"
                  : role === "ADMIN"
                  ? "admin@khanawal.in"
                  : "client@khanawal.in or +919876543210"
              }
              className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold mb-1.5">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#9fc2a1]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-[#286647] hover:bg-[#20553a] text-white rounded-[11px] px-4 py-3 font-bold w-full cursor-pointer transition"
          >
            {loading
              ? "Signing in..."
              : role === "VENDOR"
              ? "Open My Shop Dashboard →"
              : role === "ADMIN"
              ? "Open Admin Panel →"
              : "Log In as Client →"}
          </button>

          {role === "CUSTOMER" && (
            <div className="bg-[#f3f6ee] rounded-[12px] p-3 flex items-center justify-between gap-2 text-[12px] text-[#536058]">
              <span>
                Demo Client: <b>client@khanawal.in</b> / <b>client123</b>
              </span>
              <button
                type="button"
                onClick={() => {
                  setIdentifier("client@khanawal.in");
                  setPassword("client123");
                }}
                className="px-2.5 py-1 rounded-full bg-white border border-[#cfe0cd] text-[11px] font-semibold text-[#286647] cursor-pointer"
              >
                Fill Client
              </button>
            </div>
          )}

          {role === "VENDOR" && (
            <div className="bg-[#f3f6ee] rounded-[12px] p-3 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#286647]">
                Quick Demo Approved Shop Owners (password: khanawal123)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DEMO_VENDORS.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setIdentifier(v.id);
                      setPassword(v.pass);
                    }}
                    className="px-2.5 py-1 rounded-full bg-white border border-[#cfe0cd] text-[11px] font-semibold text-[#286647] cursor-pointer hover:bg-[#e8f1e7]"
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {role === "ADMIN" && (
            <div className="bg-[#f3f6ee] rounded-[12px] p-3 flex items-center justify-between gap-2 text-[12px] text-[#536058]">
              <span>
                Demo Admin: <b>admin@khanawal.in</b> / <b>admin123</b>
              </span>
              <button
                type="button"
                onClick={() => {
                  setIdentifier("admin@khanawal.in");
                  setPassword("admin123");
                }}
                className="px-2.5 py-1 rounded-full bg-white border border-[#cfe0cd] text-[11px] font-semibold text-[#286647] cursor-pointer"
              >
                Fill Admin
              </button>
            </div>
          )}
        </form>
      ) : (
        <form onSubmit={handleSignup} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold mb-1">Full Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Sunita Deshmukh"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Mobile Number *</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold mb-1">
                Email {role === "CUSTOMER" ? "(optional)" : "*"}
              </label>
              <input
                type="email"
                required={role !== "CUSTOMER"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Password * (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create password"
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold mb-1">City</label>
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
            {role === "CUSTOMER" && (
              <div>
                <label className="block text-[12px] font-semibold mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                />
              </div>
            )}
            {role === "VENDOR" && (
              <div>
                <label className="block text-[12px] font-semibold mb-1">Meal Type</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                >
                  <option value="veg">Pure Veg</option>
                  <option value="nonveg">Non-Veg</option>
                  <option value="both">Veg &amp; Non-Veg</option>
                </select>
              </div>
            )}
          </div>

          {role === "VENDOR" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Khanaval / Shop Name *</label>
                  <input
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Asli Khanaval"
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">Area / Locality *</label>
                  <input
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g. Kothrud"
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold mb-1">Shop Address</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Lane, landmark, pin code"
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                />
              </div>

              {/* Verification Documents: Food Safety + PAN Card + Aadhaar Card */}
              <div className="p-3 rounded-[12px] border border-[#dce4d7] bg-[#f8faf6] space-y-3">
                <div className="text-[12px] font-bold text-[#286647]">
                  Required KYC &amp; Food Safety Documents *
                </div>

                {/* 1. FSSAI / Food Safety */}
                <div className="space-y-1.5 pb-2.5 border-b border-[#e5eae0]">
                  <label className="block text-[11.5px] font-semibold">
                    FSSAI / Food Safety License Number
                  </label>
                  <input
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value)}
                    placeholder="e.g. FSSAI-MH-21524098001122"
                    className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11.5px] font-semibold">
                      Food Safety Document (PDF / Photo)
                    </span>
                    <label className="px-3 py-1 rounded-full bg-[#286647] text-white text-[11px] font-bold cursor-pointer hover:bg-[#20553a]">
                      {foodSafetyDocUrl ? "Change FSSAI Doc" : "+ Upload FSSAI Doc"}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleDocUpload(
                            e.target.files?.[0],
                            setFoodSafetyDocUrl,
                            setFoodSafetyDocName
                          )
                        }
                      />
                    </label>
                  </div>
                  {foodSafetyDocName && (
                    <div className="text-[11px] text-[#286647] font-semibold bg-[#e8f1e7] px-2.5 py-1 rounded-[8px]">
                      📄 {foodSafetyDocName}
                    </div>
                  )}
                </div>

                {/* 2. PAN Card */}
                <div className="space-y-1.5 pb-2.5 border-b border-[#e5eae0]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold">PAN Card (Number &amp; File) *</span>
                    <label className="px-3 py-1 rounded-full bg-white border border-[#b7cfb8] text-[#286647] text-[11px] font-bold cursor-pointer hover:bg-[#f0f6ed]">
                      {panDocUrl ? "Change PAN" : "+ Upload PAN Card"}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleDocUpload(e.target.files?.[0], setPanDocUrl, setPanDocName)
                        }
                      />
                    </label>
                  </div>
                  <input
                    value={panNumber}
                    onChange={(e) => setPanNumber(e.target.value.toUpperCase())}
                    placeholder="PAN Number (e.g. ABCDE1234F)"
                    maxLength={10}
                    className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white uppercase"
                  />
                  {panDocName && (
                    <div className="text-[11px] text-[#286647] font-semibold bg-[#e8f1e7] px-2.5 py-1 rounded-[8px]">
                      🪪 PAN Attached: {panDocName}
                    </div>
                  )}
                </div>

                {/* 3. Aadhaar Card */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold">
                      Aadhaar Card (Number &amp; File) *
                    </span>
                    <label className="px-3 py-1 rounded-full bg-white border border-[#b7cfb8] text-[#286647] text-[11px] font-bold cursor-pointer hover:bg-[#f0f6ed]">
                      {aadhaarDocUrl ? "Change Aadhaar" : "+ Upload Aadhaar Card"}
                      <input
                        type="file"
                        accept=".pdf,image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleDocUpload(e.target.files?.[0], setAadhaarDocUrl, setAadhaarDocName)
                        }
                      />
                    </label>
                  </div>
                  <input
                    value={aadhaarNumber}
                    onChange={(e) => setAadhaarNumber(e.target.value)}
                    placeholder="Aadhaar Number (e.g. 1234 5678 9012)"
                    maxLength={16}
                    className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
                  />
                  {aadhaarDocName && (
                    <div className="text-[11px] text-[#286647] font-semibold bg-[#e8f1e7] px-2.5 py-1 rounded-[8px]">
                      🪪 Aadhaar Attached: {aadhaarDocName}
                    </div>
                  )}
                </div>
              </div>

              {/* Onboarding Tier */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setOnboardingTier("SELF_500")}
                  className={`p-2.5 rounded-[10px] border text-left cursor-pointer ${
                    onboardingTier === "SELF_500"
                      ? "border-[#286647] bg-[#e8f1e7]"
                      : "border-[#e7e9e2] bg-white"
                  }`}
                >
                  <div className="font-bold text-[12px]">Self Submit · ₹500</div>
                  <div className="text-[11px] text-[#738078]">DIY shop setup</div>
                </button>
                <button
                  type="button"
                  onClick={() => setOnboardingTier("TEAM_1500")}
                  className={`p-2.5 rounded-[10px] border text-left cursor-pointer ${
                    onboardingTier === "TEAM_1500"
                      ? "border-[#286647] bg-[#e8f1e7]"
                      : "border-[#e7e9e2] bg-white"
                  }`}
                >
                  <div className="font-bold text-[12px]">Team Setup · ₹1,500</div>
                  <div className="text-[11px] text-[#738078]">Photo &amp; menu assist</div>
                </button>
              </div>

              <div className="space-y-1.5 text-[12px] bg-[#fff7ed] border border-[#f2cca8] rounded-[10px] p-2.5">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isNotHotelConfirmed}
                    onChange={(e) => setIsNotHotelConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#286647]"
                  />
                  <span>
                    <b>Mandatory:</b> My shop is a genuine homely Khanaval (Not a Hotel or Restaurant).
                  </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#286647]"
                  />
                  <span>
                    I accept Terms &amp; Conditions. Account activates after Admin approval.
                  </span>
                </label>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="bg-[#286647] text-white rounded-[11px] px-4 py-3 font-bold w-full cursor-pointer disabled:opacity-60"
          >
            {loading
              ? "Submitting..."
              : role === "VENDOR"
              ? "Submit"
              : "Create Client Account →"}
          </button>
        </form>
      )}
    </div>
  );
}

interface LoginModalProps {
  open: boolean;
  lang: LangCode;
  defaultRole?: AuthRole;
  defaultMode?: AuthMode;
  lockRole?: boolean;
  allowedRoles?: AuthRole[];
  onClose: () => void;
  onVerified: (user: User) => void;
}

export default function LoginModal({
  open,
  lang,
  defaultRole = "CUSTOMER",
  defaultMode = "LOGIN",
  lockRole = false,
  allowedRoles,
  onClose,
  onVerified,
}: LoginModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 bg-[#17221db0] flex items-center justify-center p-[18px] z-30"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <AuthPanel
        lang={lang}
        defaultRole={defaultRole}
        defaultMode={defaultMode}
        lockRole={lockRole}
        allowedRoles={allowedRoles}
        onClose={onClose}
        onVerified={onVerified}
      />
    </div>
  );
}

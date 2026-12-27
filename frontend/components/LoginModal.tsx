"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, setStoredAuth } from "@/lib/api";
import { openRazorpayCheckout } from "@/lib/razorpay";
import { showToast } from "@/components/Toaster";
import { AUTH_I18N } from "@/lib/authI18n";
import { LangCode } from "@/lib/i18n";
import { useAutoTranslate } from "@/lib/useAutoTranslate";
import { User } from "@/lib/types";
import { useCities } from "@/lib/useCities";

export type AuthRole = "CUSTOMER" | "VENDOR" | "ADMIN";
export type AuthMode = "LOGIN" | "SIGNUP";

const COUNTRY_CODES = [
  { code: "+91", label: "+91 · India" },
  { code: "+1", label: "+1 · US / CA" },
  { code: "+44", label: "+44 · UK" },
  { code: "+971", label: "+971 · UAE" },
  { code: "+65", label: "+65 · SG" },
  { code: "+61", label: "+61 · AU" },
];

function splitInitialPhone(raw?: string): { code: string; local: string } {
  const s = String(raw || "").replace(/\s+/g, "").trim();
  if (!s) return { code: "+91", local: "" };
  for (const c of COUNTRY_CODES) {
    if (s.startsWith(c.code)) {
      return { code: c.code, local: s.slice(c.code.length) };
    }
  }
  return { code: "+91", local: s.replace(/^\+91/, "") };
}

interface AuthPanelProps {
  lang?: LangCode;
  defaultRole?: AuthRole;
  defaultMode?: AuthMode;
  lockRole?: boolean;
  allowedRoles?: AuthRole[];
  initialPhone?: string;
  forceVerifyMobile?: boolean;
  onClose?: () => void;
  onVerified: (user: User) => void;
}

function PasswordEyeToggle({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={visible ? "Hide password" : "Show password"}
      title={visible ? "Hide password" : "Show password"}
      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full grid place-items-center text-[#738078] hover:text-[#617947] hover:bg-[#f4f7ef] transition cursor-pointer"
    >
      {visible ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4"
          aria-hidden="true"
        >
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <path d="m1 1 22 22" />
          <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
        </svg>
      ) : (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4"
          aria-hidden="true"
        >
          <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      )}
    </button>
  );
}

export function AuthPanel({
  lang = "en",
  defaultRole = "CUSTOMER",
  defaultMode = "LOGIN",
  lockRole = false,
  allowedRoles,
  initialPhone,
  forceVerifyMobile = false,
  onClose,
  onVerified,
}: AuthPanelProps) {
  const enableOtpUi = process.env.NEXT_PUBLIC_ENABLE_OTP === "true";
  const router = useRouter();
  const { cities } = useCities();
  const a = AUTH_I18N[lang];
  const tr = useAutoTranslate(lang, [...cities.map((c) => c.name)]);
  const [role, setRole] = useState<AuthRole>(defaultRole);
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [authMethod, setAuthMethod] = useState<"OTP" | "PASSWORD">(
    enableOtpUi && defaultRole !== "ADMIN" ? "OTP" : "PASSWORD"
  );

  // OTP state
  const initSplit = splitInitialPhone(initialPhone);
  const [countryCode, setCountryCode] = useState(initSplit.code);
  const [otpPhoneInput, setOtpPhoneInput] = useState(initSplit.local);
  const [otpChannel, setOtpChannel] = useState<"sms" | "whatsapp">("sms");
  const [otpStep, setOtpStep] = useState<"INPUT_PHONE" | "ENTER_CODE">("INPUT_PHONE");
  const [otpCode, setOtpCode] = useState("");
  const [sentToDisplay, setSentToDisplay] = useState("");
  const [channelNotice, setChannelNotice] = useState("");
  const [resendCountdown, setResendCountdown] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [whatsappOptIn, setWhatsappOptIn] = useState(true);
  const [smsOptIn, setSmsOptIn] = useState(true);

  // Common fields
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [dob, setDob] = useState("1997-08-14");
  const [city, setCity] = useState("Pune");

  // Vendor signup fields
  const [businessName, setBusinessName] = useState("");
  const [area, setArea] = useState("");
  const [address, setAddress] = useState("");
  const [kind, setKind] = useState("veg");
  const [isNotHotelConfirmed, setIsNotHotelConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [pendingSuccessMsg, setPendingSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    queueMicrotask(() => {
      setRole(defaultRole);
      setMode(defaultRole === "ADMIN" ? "LOGIN" : defaultMode);
      setAuthMethod(enableOtpUi && defaultRole !== "ADMIN" ? "OTP" : "PASSWORD");
      setPendingSuccessMsg("");
      setError("");
    });
  }, [defaultRole, defaultMode, enableOtpUi]);

  useEffect(() => {
    if (initialPhone) {
      const parsed = splitInitialPhone(initialPhone);
      queueMicrotask(() => {
        setCountryCode(parsed.code);
        setOtpPhoneInput(parsed.local);
      });
    }
  }, [initialPhone]);

  useEffect(() => {
    if (resendCountdown <= 0) return;
    const t = setTimeout(() => setResendCountdown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCountdown]);

  function switchRole(next: AuthRole) {
    setRole(next);
    if (next === "ADMIN") {
      setMode("LOGIN");
      setAuthMethod("PASSWORD");
    } else {
      setAuthMethod(enableOtpUi ? "OTP" : "PASSWORD");
    }
    setOtpStep("INPUT_PHONE");
    setOtpCode("");
    setChannelNotice("");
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

  function formatE164Preview(): string {
    const clean = otpPhoneInput.replace(/[\s()-]/g, "");
    if (!clean) return "";
    if (clean.startsWith("+")) return clean;
    const digits = clean.replace(/\D/g, "");
    if (countryCode === "+91" && digits.length === 11 && digits.startsWith("0")) {
      return `+91${digits.slice(1)}`;
    }
    if (countryCode === "+91" && digits.length === 12 && digits.startsWith("91")) {
      return `+${digits}`;
    }
    return `${countryCode}${digits}`;
  }

  async function handleSendOtp(requestedChannel = otpChannel) {
    setError("");
    setChannelNotice("");
    if (mode === "SIGNUP" && role === "VENDOR") {
      if (!businessName.trim() || !area.trim()) {
        const msg = "Please enter your Khaanawal / Shop name and area before sending OTP.";
        setError(msg);
        showToast.error(msg);
        return;
      }
      if (!isNotHotelConfirmed || !termsAccepted) {
        const msg = "Please confirm this is a homely Khaanawal (Not Hotels) and accept Terms & Conditions.";
        setError(msg);
        showToast.error(msg);
        return;
      }
    }

    setOtpSending(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        e164: string;
        maskedPhone: string;
        channelUsed: "sms" | "whatsapp";
        fallbackUsed: boolean;
        fallbackReason?: string | null;
        resendCooldownSeconds: number;
      }>("/api/auth/send-otp", {
        method: "POST",
        body: JSON.stringify({
          phone: otpPhoneInput,
          countryCode,
          channel: requestedChannel,
          purpose: mode,
          role,
          lang,
        }),
      });
      setSentToDisplay(res.e164 || formatE164Preview());
      setOtpStep("ENTER_CODE");
      setOtpCode("");
      setResendCountdown(res.resendCooldownSeconds || 45);
      if (res.fallbackUsed && res.fallbackReason) {
        setChannelNotice(res.fallbackReason);
        showToast.info(res.fallbackReason);
      } else {
        const sentMsg =
          res.channelUsed === "whatsapp"
            ? `6-digit OTP sent to ${res.maskedPhone} on WhatsApp.`
            : `6-digit OTP sent via SMS to ${res.maskedPhone}.`;
        setChannelNotice(sentMsg);
        showToast.success(sentMsg);
      }
    } catch (err: unknown) {
      const apiErr = err as Error & { retryAfterSeconds?: number };
      if (typeof apiErr.retryAfterSeconds === "number") {
        setResendCountdown(apiErr.retryAfterSeconds);
      }
      const msg = apiErr instanceof Error ? apiErr.message : "Could not send OTP.";
      setError(msg);
      showToast.error(msg);
    } finally {
      setOtpSending(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const cleanCode = otpCode.replace(/\D/g, "").slice(0, 6);
    if (cleanCode.length !== 6) {
      setError("Please enter the 6-digit OTP code.");
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        isNewUser?: boolean;
        pendingApproval?: boolean;
        message?: string;
        token?: string;
        user: User;
      }>("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({
          phone: otpPhoneInput,
          countryCode,
          code: cleanCode,
          role,
          mode: forceVerifyMobile ? "VERIFY_MOBILE" : mode,
          name: name.trim() || undefined,
          email: email.trim() || undefined,
          city,
          dob: role === "CUSTOMER" ? dob : undefined,
          preferredLang: lang,
          whatsappOptIn,
          smsOptIn,
          preferredNotifyChannel: whatsappOptIn ? "WHATSAPP" : "SMS",
          businessName: role === "VENDOR" ? businessName.trim() : undefined,
          area: role === "VENDOR" ? area.trim() : undefined,
          address: role === "VENDOR" ? address.trim() : undefined,
          kind: role === "VENDOR" ? kind : undefined,
          isNotHotelConfirmed,
          termsAccepted,
        }),
      });

      if (res.pendingApproval) {
        const msg = res.message || a.pendingApprovalFallbackMsg;
        setPendingSuccessMsg(msg);
        showToast.success(msg);
        return;
      }

      if (res.token) {
        setStoredAuth(res.token, res.user);
        showToast.success(`Verified! Welcome, ${res.user.name}.`);
        finishAuth(res.user);
      }
    } catch (err: unknown) {
      const apiErr = err as Error & { code?: string };
      if (apiErr.code === "SIGNUP_DETAILS_REQUIRED") {
        setMode("SIGNUP");
      }
      const msg = apiErr instanceof Error ? apiErr.message : "Could not verify OTP.";
      setError(msg);
      showToast.error(msg);
    } finally {
      setLoading(false);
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
      showToast.success(`Logged in as ${res.user.name}.`);
      finishAuth(res.user);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : a.loginFailedErr;
      setError(msg);
      showToast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      let paymentProof: {
        razorpay_payment_id?: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
      } = {};

      if (role === "VENDOR") {
        const orderRes = await apiFetch<{
          paymentSkipped?: boolean;
          keyId?: string;
          orderId?: string;
          amount?: number;
          amountInr?: number;
          currency?: string;
        }>("/api/payments/razorpay/vendor-order", {
          method: "POST",
          body: JSON.stringify({
            flow: "SIGNUP",
            name,
            phone,
            email: email || undefined,
            password,
            businessName,
            area,
            isNotHotelConfirmed,
            termsAccepted,
          }),
        });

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
              email: email.trim() || undefined,
              contact: phone.trim(),
            },
            notes: {
              flow: "VENDOR_SIGNUP",
              businessName: businessName.trim(),
              city,
            },
          });
        }
      }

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
        onboardingTier: role === "VENDOR" ? "PLAN_6M" : undefined,
        isNotHotelConfirmed,
        termsAccepted,
        ...paymentProof,
      };

      const res = await apiFetch<{
        token?: string;
        pendingApproval?: boolean;
        message?: string;
        user: User;
      }>("/api/auth/register", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      if (res.pendingApproval) {
        const msg =
          lang === "en" ? res.message || a.pendingApprovalFallbackMsg : a.pendingApprovalFallbackMsg;
        setPendingSuccessMsg(msg);
        showToast.success(msg);
        return;
      }

      if (res.token) {
        setStoredAuth(res.token, res.user);
        showToast.success(`Account created! Welcome, ${res.user.name}.`);
        finishAuth(res.user);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : a.signupFailedErr;
      setError(msg);
      showToast.error(msg);
    } finally {
      setLoading(false);
    }
  }

  const roleTitle =
    role === "VENDOR" ? a.titleVendor : role === "ADMIN" ? a.titleAdmin : a.titleClient;
  const roleLabel =
    role === "VENDOR" ? a.roleVendor : role === "ADMIN" ? a.roleAdmin : a.roleClient;

  return (
    <div className="bg-white rounded-[24px] w-[min(540px,100%)] max-h-[92vh] overflow-auto shadow-[0_25px_80px_#0003] p-6 border border-[#e5eae0]">
      <div className="flex justify-between items-start gap-3">
        <div>
          <div className="text-[#617947] text-[11px] font-bold tracking-[1.8px] uppercase">
            {a.accessEyebrowPrefix} · {roleLabel}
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
              { key: "CUSTOMER", label: a.roleClient },
              { key: "VENDOR", label: a.roleVendor },
              { key: "ADMIN", label: a.roleAdmin },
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
                    ? "bg-white text-[#617947] shadow-xs"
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
                ? "border-[#617947] text-[#617947]"
                : "border-transparent text-[#738078]"
            }`}
          >
            {a.tabLogin}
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
                ? "border-[#617947] text-[#617947]"
                : "border-transparent text-[#738078]"
            }`}
          >
            {role === "VENDOR" ? a.tabVendorSignup : a.tabClientSignup}
          </button>
        </div>
      ) : (
        <div className="mt-3 mb-4 text-[13px] text-[#738078] border-b border-[#e7e9e2] pb-2.5">
          {a.adminLoginBanner}
        </div>
      )}

      {enableOtpUi && role !== "ADMIN" && !pendingSuccessMsg && (
        <div className="space-y-2.5 mb-3">
          {forceVerifyMobile && (
            <div className="px-3 py-2 rounded-[10px] bg-[#fff7ed] border border-[#f2cca8] text-[#9a4d17] text-[12px] font-semibold">
              Verify your mobile number via 6-digit OTP to place your order.
            </div>
          )}
          <div className="inline-flex w-full bg-[#f4f6f0] border border-[#e6ebe0] p-1 rounded-[11px] gap-1 text-[12.5px] font-semibold">
            <button
              type="button"
              onClick={() => {
                setAuthMethod("OTP");
                setError("");
              }}
              className={`flex-1 py-1.5 rounded-[8px] cursor-pointer transition inline-flex items-center justify-center gap-1.5 ${
                authMethod === "OTP"
                  ? "bg-white text-[#4f6439] shadow-[0_1px_4px_rgba(32,43,36,0.08)]"
                  : "text-[#637067] hover:text-[#202b24]"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-3.5 h-3.5"
                aria-hidden="true"
              >
                <rect width="14" height="20" x="5" y="2" rx="2" ry="2" />
                <path d="M12 18h.01" />
              </svg>
              <span>Mobile OTP</span>
            </button>
            {!forceVerifyMobile && (
              <button
                type="button"
                onClick={() => {
                  setAuthMethod("PASSWORD");
                  setError("");
                }}
                className={`flex-1 py-1.5 rounded-[8px] cursor-pointer transition inline-flex items-center justify-center gap-1.5 ${
                  authMethod === "PASSWORD"
                    ? "bg-white text-[#4f6439] shadow-[0_1px_4px_rgba(32,43,36,0.08)]"
                    : "text-[#637067] hover:text-[#202b24]"
                }`}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3.5 h-3.5"
                  aria-hidden="true"
                >
                  <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                  <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                </svg>
                <span>Password</span>
              </button>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="mb-3 p-3 rounded-[11px] bg-[#fdf2f0] border border-[#e7b9b2] text-[#a73c31] text-[13px]">
          {error}
        </div>
      )}

      {channelNotice && !error && (
        <div className="mb-3 p-2.5 rounded-[11px] bg-[#edf1e6] border border-[#c6d3b6] text-[#4f6439] text-[12.5px] font-medium">
          ✓ {channelNotice}
        </div>
      )}

      {pendingSuccessMsg ? (
        <div className="py-4 text-center space-y-3">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#edf1e6] text-[#617947] text-[24px] font-bold grid place-items-center">
            ✓
          </div>
          <div className="text-[11px] font-bold uppercase tracking-[1.6px] text-[#617947]">
            {a.sentForApprovalBadge}
          </div>
          <h3 className="font-playfair font-bold text-[24px] m-0">{businessName}</h3>
          <p className="text-[13.5px] text-[#5e6c63] leading-[1.6] m-0">
            {pendingSuccessMsg}
          </p>
          <div className="pt-2 flex flex-col sm:flex-row gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingSuccessMsg("");
                setMode("LOGIN");
                setOtpStep("INPUT_PHONE");
                setIdentifier(email || phone || formatE164Preview());
              }}
              className="flex-1 bg-[#617947] text-white rounded-[11px] px-4 py-2.5 font-bold text-[13px] cursor-pointer"
            >
              {a.goToVendorLoginBtn}
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[11px] border border-[#e7e9e2] text-[13px] font-semibold cursor-pointer"
              >
                {a.closeBtn}
              </button>
            )}
          </div>
        </div>
      ) : enableOtpUi && role !== "ADMIN" && authMethod === "OTP" ? (
        otpStep === "INPUT_PHONE" ? (
          <div className="space-y-3">
            {mode === "SIGNUP" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{a.fullNameLabel}</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={a.fullNamePlaceholder}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{a.cityLabel}</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                  >
                    {cities.map((c) => (
                      <option key={c.id} value={c.name}>
                        {tr(c.name)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {mode === "SIGNUP" && role === "VENDOR" && (
              <div className="space-y-2.5 p-3 rounded-[12px] bg-[#fbfcf9] border border-[#e7e9e2]">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">{a.shopNameLabel}</label>
                    <input
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder={a.shopNamePlaceholder}
                      className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold mb-1">{a.areaLabel}</label>
                    <input
                      value={area}
                      onChange={(e) => setArea(e.target.value)}
                      placeholder={a.areaPlaceholder}
                      className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[13px] bg-white"
                    />
                  </div>
                </div>
                <div className="space-y-1 text-[12px]">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isNotHotelConfirmed}
                      onChange={(e) => setIsNotHotelConfirmed(e.target.checked)}
                      className="mt-0.5 accent-[#617947]"
                    />
                    <span>
                      <b>{a.mandatoryBold}</b> {a.notHotelConfirmText}
                    </span>
                  </label>
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={termsAccepted}
                      onChange={(e) => setTermsAccepted(e.target.checked)}
                      className="mt-0.5 accent-[#617947]"
                    />
                    <span>{a.termsConfirmText}</span>
                  </label>
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-[12.5px] font-semibold text-[#202b24]">
                  Mobile Number
                </label>
                {otpPhoneInput.trim() && (
                  <span className="text-[11px] font-medium text-[#617947]">
                    {formatE164Preview()}
                  </span>
                )}
              </div>
              <div className="flex rounded-[11px] border border-[#dce2d5] focus-within:border-[#617947] focus-within:ring-2 focus-within:ring-[#617947]/15 bg-white overflow-hidden transition">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-[116px] px-2.5 py-2.5 bg-[#f8faf5] border-r border-[#e5eae0] text-[12.5px] font-semibold text-[#202b24] outline-none shrink-0 cursor-pointer"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
                <input
                  type="tel"
                  inputMode="tel"
                  value={otpPhoneInput}
                  onChange={(e) => setOtpPhoneInput(e.target.value)}
                  placeholder={countryCode === "+91" ? "Enter 10-digit mobile number" : "Enter mobile number"}
                  className="flex-1 px-3 py-2.5 bg-white text-[13.5px] text-[#202b24] placeholder:text-[#8f9a92] outline-none"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-[12px] font-semibold text-[#49574e]">
                  Deliver verification code via
                </label>
                <span className="text-[11px] text-[#738078]">
                  {otpChannel === "whatsapp" ? "SMS fallback active" : "Instant SMS"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 bg-[#f4f6f0] border border-[#e6ebe0] p-1 rounded-[10px]">
                <button
                  type="button"
                  onClick={() => setOtpChannel("sms")}
                  className={`py-1.5 px-2.5 rounded-[8px] text-[12.5px] font-semibold cursor-pointer transition inline-flex items-center justify-center gap-1.5 ${
                    otpChannel === "sms"
                      ? "bg-white text-[#4f6439] shadow-[0_1px_4px_rgba(32,43,36,0.08)]"
                      : "text-[#637067] hover:text-[#202b24]"
                  }`}
                >
                  <span>SMS</span>
                  <span className="text-[10.5px] font-normal text-[#738078]">(India default)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setOtpChannel("whatsapp")}
                  className={`py-1.5 px-2.5 rounded-[8px] text-[12.5px] font-semibold cursor-pointer transition inline-flex items-center justify-center gap-1.5 ${
                    otpChannel === "whatsapp"
                      ? "bg-white text-[#4f6439] shadow-[0_1px_4px_rgba(32,43,36,0.08)]"
                      : "text-[#637067] hover:text-[#202b24]"
                  }`}
                >
                  <span>WhatsApp</span>
                  <span className="text-[10.5px] font-normal text-[#738078]">(if supported)</span>
                </button>
              </div>
            </div>

            <div className="px-3 py-2 rounded-[10px] bg-[#f8f9f5] border border-[#e7e9e2] space-y-1 text-[11.5px] text-[#536058]">
              <label className="flex items-start gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={whatsappOptIn}
                  onChange={(e) => setWhatsappOptIn(e.target.checked)}
                  className="mt-0.5 accent-[#617947]"
                />
                <span>
                  Send order status, receipts &amp; arrival reminders on <b className="text-[#202b24]">WhatsApp</b> (reply STOP anytime).
                </span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsOptIn}
                  onChange={(e) => setSmsOptIn(e.target.checked)}
                  className="accent-[#617947]"
                />
                <span>Enable transactional <b className="text-[#202b24]">SMS</b> fallback.</span>
              </label>
            </div>

            <button
              type="button"
              disabled={otpSending}
              onClick={() => handleSendOtp(otpChannel)}
              className="w-full py-2.5 px-4 rounded-[11px] bg-[#617947] hover:bg-[#4f6439] text-white font-semibold text-[13.5px] cursor-pointer disabled:opacity-60 transition shadow-[0_6px_16px_rgba(97,121,71,0.2)]"
            >
              {otpSending ? "Sending verification code..." : "Continue with Mobile OTP →"}
            </button>
          </div>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-3.5">
            <div className="p-3 rounded-[12px] bg-[#f8f9f5] border border-[#dce4d0] flex items-center justify-between gap-2 text-[12.5px]">
              <span>
                Code sent to <b>{sentToDisplay || formatE164Preview()}</b>
              </span>
              <button
                type="button"
                onClick={() => {
                  setOtpStep("INPUT_PHONE");
                  setOtpCode("");
                  setError("");
                  setChannelNotice("");
                }}
                className="text-[#617947] font-bold underline cursor-pointer shrink-0"
              >
                Change number
              </button>
            </div>

            <div>
              <label className="block text-[13px] font-semibold mb-1.5">
                Enter 6-Digit Verification Code
              </label>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="• • • • • •"
                className="w-full p-3 border-2 border-[#c6d3b6] focus:border-[#617947] rounded-[12px] text-center text-[22px] tracking-[0.45em] font-bold outline-none bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length !== 6}
              className="w-full py-3 px-4 rounded-[11px] bg-[#617947] hover:bg-[#4f6439] text-white font-bold text-[14px] cursor-pointer disabled:opacity-60 transition"
            >
              {loading ? "Verifying OTP..." : "Verify & Continue →"}
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] pt-1">
              <button
                type="button"
                disabled={resendCountdown > 0 || otpSending}
                onClick={() => handleSendOtp(otpChannel)}
                className="font-semibold text-[#617947] disabled:text-[#8b968e] cursor-pointer disabled:cursor-not-allowed"
              >
                {resendCountdown > 0
                  ? `Resend OTP in ${resendCountdown}s`
                  : otpSending
                  ? "Resending..."
                  : "↻ Resend OTP"}
              </button>
              {otpChannel !== "sms" && (
                <button
                  type="button"
                  disabled={resendCountdown > 0 || otpSending}
                  onClick={() => {
                    setOtpChannel("sms");
                    handleSendOtp("sms");
                  }}
                  className="font-semibold text-[#4f6439] underline cursor-pointer disabled:opacity-50"
                >
                  Send via SMS instead
                </button>
              )}
            </div>
          </form>
        )
      ) : mode === "LOGIN" ? (
        <form onSubmit={handlePasswordLogin} className="space-y-3">
          <div>
            <label className="block text-[13px] font-semibold mb-1.5">
              {role === "VENDOR"
                ? a.labelVendorEmailPhone
                : role === "ADMIN"
                ? a.labelAdminEmailPhone
                : a.labelClientEmailPhone}
            </label>
            <input
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder={
                role === "VENDOR"
                  ? a.placeholderVendorId
                  : role === "ADMIN"
                  ? a.placeholderAdminId
                  : a.placeholderClientId
              }
              className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
            />
          </div>
          <div>
            <label className="block text-[13px] font-semibold mb-1.5">{a.labelPassword}</label>
            <div className="relative">
              <input
                required
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={a.placeholderPassword}
                className="w-full p-2.5 pr-10 border border-[#e7e9e2] rounded-[10px] outline-[#b3c4a0]"
              />
              <PasswordEyeToggle
                visible={showPassword}
                onToggle={() => setShowPassword((s) => !s)}
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="bg-[#617947] hover:bg-[#4f6439] text-white rounded-[11px] px-4 py-3 font-bold w-full cursor-pointer transition"
          >
            {loading
              ? a.signingInBtn
              : role === "VENDOR"
              ? a.openShopDashboardBtn
              : role === "ADMIN"
              ? a.openAdminPanelBtn
              : a.loginAsClientBtn}
          </button>
        </form>
      ) : (
        <form onSubmit={handleSignup} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold mb-1">{a.fullNameLabel}</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={a.fullNamePlaceholder}
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">{a.mobileLabel}</label>
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={a.mobilePlaceholder}
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold mb-1">
                {a.emailLabel} {role === "CUSTOMER" ? a.optionalTag : "*"}
              </label>
              <input
                type="email"
                required={role !== "CUSTOMER"}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={a.emailPlaceholder}
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">{a.signupPasswordLabel}</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={a.signupPasswordPlaceholder}
                  className="w-full p-2.5 pr-10 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                />
                <PasswordEyeToggle
                  visible={showPassword}
                  onToggle={() => setShowPassword((s) => !s)}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[12px] font-semibold mb-1">{a.cityLabel}</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
              >
                {cities.map((c) => (
                  <option key={c.id} value={c.name}>
                    {tr(c.name)}
                  </option>
                ))}
                {!cities.some((c) => c.name === city) && city && (
                  <option value={city}>{tr(city)}</option>
                )}
              </select>
            </div>
            {role === "CUSTOMER" && (
              <div>
                <label className="block text-[12px] font-semibold mb-1">{a.dobLabel}</label>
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
                <label className="block text-[12px] font-semibold mb-1">{a.mealTypeLabel}</label>
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] bg-white text-[13px]"
                >
                  <option value="veg">{a.pureVeg}</option>
                  <option value="nonveg">{a.nonVeg}</option>
                  <option value="both">{a.vegNonVeg}</option>
                </select>
              </div>
            )}
          </div>

          {role === "VENDOR" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{a.shopNameLabel}</label>
                  <input
                    required
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder={a.shopNamePlaceholder}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold mb-1">{a.areaLabel}</label>
                  <input
                    required
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder={a.areaPlaceholder}
                    className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold mb-1">{a.shopAddressLabel}</label>
                <input
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={a.shopAddressPlaceholder}
                  className="w-full p-2.5 border border-[#e7e9e2] rounded-[10px] text-[13px]"
                />
              </div>

              <div className="p-3 rounded-[10px] border border-[#c6d3b6] bg-[#f4f7ef] flex items-center justify-between gap-3 text-[12.5px]">
                <div>
                  <div className="font-bold text-[#202b24]">Registration Fee (Razorpay)</div>
                  <div className="text-[11px] text-[#536058]">
                    After registration, select <b>6 Months (₹1,000)</b> or <b>1 Year (₹2,000)</b> inside your portal.
                  </div>
                </div>
                <span className="font-extrabold text-[16px] text-[#4f6439] shrink-0">₹200</span>
              </div>

              <div className="space-y-1.5 text-[12px] bg-[#fff7ed] border border-[#f2cca8] rounded-[10px] p-2.5">
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isNotHotelConfirmed}
                    onChange={(e) => setIsNotHotelConfirmed(e.target.checked)}
                    className="mt-0.5 accent-[#617947]"
                  />
                  <span>
                    <b>{a.mandatoryBold}</b> {a.notHotelConfirmText}
                  </span>
                </label>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={termsAccepted}
                    onChange={(e) => setTermsAccepted(e.target.checked)}
                    className="mt-0.5 accent-[#617947]"
                  />
                  <span>{a.termsConfirmText}</span>
                </label>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="bg-[#617947] text-white rounded-[11px] px-4 py-3 font-bold w-full cursor-pointer disabled:opacity-60"
          >
            {loading
              ? a.submittingBtn
              : role === "VENDOR"
              ? a.vendorSubmitBtn
              : a.createClientAccountBtn}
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
  initialPhone?: string;
  forceVerifyMobile?: boolean;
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
  initialPhone,
  forceVerifyMobile = false,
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
        initialPhone={initialPhone}
        forceVerifyMobile={forceVerifyMobile}
        onClose={onClose}
        onVerified={onVerified}
      />
    </div>
  );
}

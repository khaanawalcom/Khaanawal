"use client";

import { useState } from "react";
import Link from "next/link";
import { LangCode, TRANSLATIONS } from "@/lib/i18n";
import { User } from "@/lib/types";

interface HeaderProps {
  lang: LangCode;
  onChangeLang: (lang: LangCode) => void;
  user: User | null;
  onOpenVendor?: () => void;
  onOpenLogin?: () => void;
  onLogout?: () => void;
}

export default function Header({
  lang,
  onChangeLang,
  user,
  onOpenVendor,
  onOpenLogin,
  onLogout,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const t = TRANSLATIONS[lang];

  function cycleLanguage() {
    const order: LangCode[] = ["en", "mr", "hi"];
    const next = order[(order.indexOf(lang) + 1) % order.length];
    onChangeLang(next);
  }

  return (
    <header className="border-b border-[#e5eae0]/80 bg-white/90 backdrop-blur-md sticky top-0 z-20">
      <div className="min-h-[88px] max-[520px]:min-h-[72px] py-1.5 w-full px-3 sm:px-5 flex items-center justify-between gap-2">
        <Link
          href="/"
          aria-label="Khaanawal Home"
          className="flex flex-col items-start justify-center group shrink-0"
        >
          <img
            src={lang === "en" ? "/images/logo-en.jpg" : "/images/logo-mr.jpg"}
            alt={lang === "en" ? "Khaanawal.com" : "खानावळ.कॉम"}
            className={`${
              lang === "en"
                ? "h-[52px] max-[520px]:h-[38px]"
                : "h-[58px] max-[520px]:h-[42px]"
            } w-auto object-contain brightness-[1.035] mix-blend-multiply transition group-hover:scale-[1.03]`}
          />
          <span className="text-[11.5px] sm:text-[12.5px] max-[420px]:text-[9.5px] font-bold text-[#617947] leading-tight mt-0.5 whitespace-nowrap">
            घरगुती जेवण शोधा एका क्लिक वर
          </span>
        </Link>

        {/* Desktop Actions */}
        <div className="hidden sm:flex items-center gap-2.5">
          <div
            className="inline-flex items-center bg-[#f6f8f4] border border-[#e7ece2] rounded-full p-1 text-[12px] font-semibold"
            role="group"
            aria-label="Website language"
          >
            {(
              [
                { code: "en", label: "EN" },
                { code: "mr", label: "मराठी" },
                { code: "hi", label: "हिंदी" },
              ] as const
            ).map((item) => (
              <button
                key={item.code}
                type="button"
                onClick={() => onChangeLang(item.code)}
                className={`px-2.5 py-1 rounded-full transition cursor-pointer ${lang === item.code
                    ? "bg-white text-[#617947] shadow-xs"
                    : "text-[#738078] hover:text-[#202b24]"
                  }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <a
            href="tel:+918793159153"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-[#c6d3b6] bg-[#f4f7ef] hover:bg-[#edf1e6] text-[#617947] text-[13px] font-semibold transition"
          >
            📞 {t.contactUs}
          </a>

          {onOpenVendor && (
            <button
              type="button"
              onClick={onOpenVendor}
              className="inline-flex items-center px-4 py-2 rounded-full bg-[#f4f7ef] hover:bg-[#edf1e6] text-[#617947] text-[13px] font-semibold cursor-pointer transition"
            >
              {t.listYourKhanawal}
            </button>
          )}

          {user ? (
            <div className="flex items-center gap-2">
              {user.role === "CUSTOMER" && (
                <Link
                  href="/orders"
                  className="px-4 py-2 bg-[#f4f7ef] border border-[#c6d3b6] text-[#617947] rounded-full font-semibold text-[13px] hover:bg-[#edf1e6] transition"
                >
                  My Orders
                </Link>
              )}
              {user.role === "VENDOR" && (
                <Link
                  href="/vendor"
                  className="px-4 py-2 bg-[#617947] text-white rounded-full font-semibold text-[13px] shadow-[0_6px_16px_rgba(97,121,71,0.22)] hover:bg-[#4f6439] transition"
                >
                  My Shop
                </Link>
              )}
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  className="px-4 py-2 bg-[#617947] text-white rounded-full font-semibold text-[13px] shadow-[0_6px_16px_rgba(97,121,71,0.22)] hover:bg-[#4f6439] transition"
                >
                  Admin Panel
                </Link>
              )}

              <button
                type="button"
                onClick={onLogout}
                title={`Signed in as ${user.name || user.phone} (${user.role})`}
                className="px-3.5 py-2 border border-[#e2e7dd] rounded-full bg-white text-[#202b24] font-semibold text-[13px] cursor-pointer hover:bg-[#f7f6ef] transition inline-flex items-center gap-1.5"
              >
                <span className="px-2 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] text-[10px] font-bold uppercase">
                  {user.role}
                </span>
                <span>{user.name ? user.name.split(" ")[0] : (user.phone || "").slice(-4)} · Log out</span>
              </button>
            </div>
          ) : (
            onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-4 py-2 rounded-full bg-[#202b24] hover:bg-[#617947] text-white text-[13px] font-semibold cursor-pointer shadow-xs transition"
              >
                {t.loginCta}
              </button>
            )
          )}
        </div>

        {/* Mobile Icon-First Controls */}
        <div className="flex sm:hidden items-center gap-1.5 shrink-0">
          <a
            href="tel:+918793159153"
            aria-label={t.contactUs}
            title={t.contactUs}
            className="w-8 h-8 rounded-full border border-[#c6d3b6] bg-[#f4f7ef] text-[#617947] grid place-items-center"
          >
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
              <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92Z" />
            </svg>
          </a>

          {/* Quick Language Icon */}
          <button
            type="button"
            onClick={cycleLanguage}
            aria-label="Switch language"
            title="Switch language"
            className="w-8 h-8 rounded-full border border-[#e2e7dd] bg-[#f8faf6] text-[#617947] grid place-items-center cursor-pointer relative"
          >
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
              <circle cx="12" cy="12" r="9" />
              <path d="M3.6 9h16.8M3.6 15h16.8" />
              <path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" />
            </svg>
            <span className="absolute -bottom-1 -right-1 px-1 rounded-full bg-[#617947] text-white text-[8px] font-bold uppercase leading-tight">
              {lang}
            </span>
          </button>

          {/* Role / Login Icon */}
          {user ? (
            <>
              {user.role === "VENDOR" && (
                <Link
                  href="/vendor"
                  aria-label="My Shop Dashboard"
                  title="My Shop Dashboard"
                  className="w-8 h-8 rounded-full bg-[#617947] text-white grid place-items-center"
                >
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
                    <path d="M3 9l2-5h14l2 5" />
                    <path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9" />
                    <path d="M9 20v-6h6v6" />
                  </svg>
                </Link>
              )}
              {user.role === "ADMIN" && (
                <Link
                  href="/admin"
                  aria-label="Admin Panel"
                  title="Admin Panel"
                  className="w-8 h-8 rounded-full bg-[#617947] text-white grid place-items-center"
                >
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
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                </Link>
              )}
            </>
          ) : (
            onOpenLogin && (
              <button
                type="button"
                onClick={onOpenLogin}
                aria-label={t.loginCta}
                title={t.loginCta}
                className="w-8 h-8 rounded-full bg-[#202b24] text-white grid place-items-center cursor-pointer"
              >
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
                  <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </button>
            )
          )}

          {/* Menu Icon */}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="w-8 h-8 rounded-full border border-[#e2e7dd] bg-[#f8faf6] text-[#202b24] grid place-items-center cursor-pointer"
          >
            {mobileMenuOpen ? (
              <span className="text-[18px] leading-none font-bold">×</span>
            ) : (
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
                <line x1="4" x2="20" y1="7" y2="7" />
                <line x1="4" x2="20" y1="12" y2="12" />
                <line x1="4" x2="20" y1="17" y2="17" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="sm:hidden border-t border-[#e5eae0] bg-white px-4 py-3.5 space-y-3 shadow-lg">
          {user && (
            <div className="flex items-center justify-between gap-2 p-2.5 rounded-[14px] bg-[#f6f8f4] border border-[#e5eae0]">
              <div className="text-[13px] min-w-0">
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#edf1e6] text-[#617947] text-[10px] font-bold uppercase mr-1.5">
                  {user.role}
                </span>
                <b className="truncate">{user.name || user.phone}</b>
              </div>
              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="px-3 py-1 rounded-full bg-white border border-[#e2e7dd] text-[12px] font-semibold text-[#b9493f] cursor-pointer shrink-0"
                >
                  Log out
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-semibold text-[#738078]">Language</span>
            <div className="inline-flex items-center bg-[#f6f8f4] border border-[#e7ece2] rounded-full p-1 text-[12px] font-semibold">
              {(
                [
                  { code: "en", label: "EN" },
                  { code: "mr", label: "मराठी" },
                  { code: "hi", label: "हिंदी" },
                ] as const
              ).map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeLang(item.code)}
                  className={`px-2.5 py-1 rounded-full transition cursor-pointer ${lang === item.code
                      ? "bg-white text-[#617947] shadow-xs"
                      : "text-[#738078]"
                    }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-1">
            {user?.role === "CUSTOMER" && (
              <Link
                href="/orders"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full py-2.5 rounded-full bg-[#617947] text-white text-[13px] font-semibold text-center"
              >
                My Orders
              </Link>
            )}
            <a
              href="tel:+918793159153"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full py-2.5 rounded-full border border-[#c6d3b6] bg-[#f4f7ef] text-[#617947] text-[13px] font-semibold text-center"
            >
              📞 {t.contactUs}
            </a>
            {onOpenVendor && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenVendor();
                }}
                className="w-full py-2.5 rounded-full bg-[#f4f7ef] text-[#617947] text-[13px] font-semibold cursor-pointer"
              >
                {t.listYourKhanawal}
              </button>
            )}
            {!user && onOpenLogin && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLogin();
                }}
                className="w-full py-2.5 rounded-full bg-[#202b24] text-white text-[13px] font-semibold cursor-pointer"
              >
                {t.loginCta}
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

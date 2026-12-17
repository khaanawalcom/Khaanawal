"use client";

import { AUTH_I18N } from "@/lib/authI18n";
import { LangCode } from "@/lib/i18n";
import { compressImageToDataUrl } from "@/lib/imageUpload";

export interface VendorKycTierValues {
  licenseNumber: string;
  foodSafetyDocName: string;
  foodSafetyDocUrl: string;
  panNumber: string;
  panDocName: string;
  panDocUrl: string;
  aadhaarNumber: string;
  aadhaarDocName: string;
  aadhaarDocUrl: string;
  onboardingTier: "SELF_500" | "TEAM_1500";
}

interface VendorKycAndTierFieldsProps {
  lang?: LangCode;
  values: VendorKycTierValues;
  onChange: (patch: Partial<VendorKycTierValues>) => void;
  onError?: (message: string) => void;
  showKyc?: boolean;
  showTier?: boolean;
}

export default function VendorKycAndTierFields({
  lang = "en",
  values,
  onChange,
  onError,
  showKyc = true,
  showTier = true,
}: VendorKycAndTierFieldsProps) {
  const a = AUTH_I18N[lang];

  async function handleDocUpload(
    file: File | undefined,
    urlKey: "foodSafetyDocUrl" | "panDocUrl" | "aadhaarDocUrl",
    nameKey: "foodSafetyDocName" | "panDocName" | "aadhaarDocName"
  ) {
    if (!file) return;
    if (onError) onError("");
    try {
      if (file.type.startsWith("image/")) {
        const compressed = await compressImageToDataUrl(file, 1100, 0.85);
        onChange({ [urlKey]: compressed, [nameKey]: file.name });
      } else {
        if (file.size > 2 * 1024 * 1024) {
          if (onError) onError(a.docTooLargeErr);
          return;
        }
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error(a.docReadErr));
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        });
        onChange({ [urlKey]: dataUrl, [nameKey]: file.name });
      }
    } catch (err: unknown) {
      if (onError) onError(err instanceof Error ? err.message : a.docAttachErr);
    }
  }

  return (
    <>
      {showKyc && (
        <div className="p-3 rounded-[12px] border border-[#dce4d7] bg-[#f8faf6] space-y-3">
          <div className="text-[12px] font-bold text-[#617947]">{a.kycHeading}</div>

          {/* 1. FSSAI / Food Safety */}
          <div className="space-y-1.5 pb-2.5 border-b border-[#e5eae0]">
            <label className="block text-[11.5px] font-semibold">
              {a.fssaiNumberLabel}
            </label>
            <input
              value={values.licenseNumber}
              onChange={(e) => onChange({ licenseNumber: e.target.value })}
              placeholder={a.fssaiNumberPlaceholder}
              className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-[11.5px] font-semibold">
                {a.foodSafetyDocLabel}
              </span>
              <label className="px-3 py-1 rounded-full bg-[#617947] text-white text-[11px] font-bold cursor-pointer hover:bg-[#4f6439]">
                {values.foodSafetyDocUrl ? a.changeFssaiBtn : a.uploadFssaiBtn}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleDocUpload(
                      e.target.files?.[0],
                      "foodSafetyDocUrl",
                      "foodSafetyDocName"
                    )
                  }
                />
              </label>
            </div>
            {values.foodSafetyDocName && (
              <div className="text-[11px] text-[#617947] font-semibold bg-[#edf1e6] px-2.5 py-1 rounded-[8px]">
                📄 {values.foodSafetyDocName}
              </div>
            )}
          </div>

          {/* 2. PAN Card */}
          <div className="space-y-1.5 pb-2.5 border-b border-[#e5eae0]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold">{a.panLabel}</span>
              <label className="px-3 py-1 rounded-full bg-white border border-[#c6d3b6] text-[#617947] text-[11px] font-bold cursor-pointer hover:bg-[#f4f7ef]">
                {values.panDocUrl ? a.changePanBtn : a.uploadPanBtn}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleDocUpload(e.target.files?.[0], "panDocUrl", "panDocName")
                  }
                />
              </label>
            </div>
            <input
              value={values.panNumber}
              onChange={(e) => onChange({ panNumber: e.target.value.toUpperCase() })}
              placeholder={a.panPlaceholder}
              maxLength={10}
              className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white uppercase"
            />
            {values.panDocName && (
              <div className="text-[11px] text-[#617947] font-semibold bg-[#edf1e6] px-2.5 py-1 rounded-[8px]">
                🪪 {a.panAttachedPrefix} {values.panDocName}
              </div>
            )}
          </div>

          {/* 3. Aadhaar Card */}
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11.5px] font-semibold">{a.aadhaarLabel}</span>
              <label className="px-3 py-1 rounded-full bg-white border border-[#c6d3b6] text-[#617947] text-[11px] font-bold cursor-pointer hover:bg-[#f4f7ef]">
                {values.aadhaarDocUrl ? a.changeAadhaarBtn : a.uploadAadhaarBtn}
                <input
                  type="file"
                  accept=".pdf,image/*"
                  className="hidden"
                  onChange={(e) =>
                    handleDocUpload(
                      e.target.files?.[0],
                      "aadhaarDocUrl",
                      "aadhaarDocName"
                    )
                  }
                />
              </label>
            </div>
            <input
              value={values.aadhaarNumber}
              onChange={(e) => onChange({ aadhaarNumber: e.target.value })}
              placeholder={a.aadhaarPlaceholder}
              maxLength={16}
              className="w-full p-2 border border-[#e7e9e2] rounded-[9px] text-[12.5px] bg-white"
            />
            {values.aadhaarDocName && (
              <div className="text-[11px] text-[#617947] font-semibold bg-[#edf1e6] px-2.5 py-1 rounded-[8px]">
                🪪 {a.aadhaarAttachedPrefix} {values.aadhaarDocName}
              </div>
            )}
          </div>
        </div>
      )}

      {showTier && (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChange({ onboardingTier: "SELF_500" })}
            className={`p-2.5 rounded-[10px] border text-left cursor-pointer ${
              values.onboardingTier === "SELF_500"
                ? "border-[#617947] bg-[#edf1e6]"
                : "border-[#e7e9e2] bg-white"
            }`}
          >
            <div className="font-bold text-[12px]">{a.tierSelfTitle}</div>
            <div className="text-[11px] text-[#738078]">{a.tierSelfDesc}</div>
          </button>
          <button
            type="button"
            onClick={() => onChange({ onboardingTier: "TEAM_1500" })}
            className={`p-2.5 rounded-[10px] border text-left cursor-pointer ${
              values.onboardingTier === "TEAM_1500"
                ? "border-[#617947] bg-[#edf1e6]"
                : "border-[#e7e9e2] bg-white"
            }`}
          >
            <div className="font-bold text-[12px]">{a.tierTeamTitle}</div>
            <div className="text-[11px] text-[#738078]">{a.tierTeamDesc}</div>
          </button>
        </div>
      )}
    </>
  );
}

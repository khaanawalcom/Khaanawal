"use client";

interface HowItWorksRoadProps {
  howTitle: string;
  howSub: string;
  step1Title: string;
  step1Desc: string;
  step2Title: string;
  step2Desc: string;
  step3Title: string;
  step3Desc: string;
}

function Step1Illustration() {
  return (
    <svg viewBox="0 0 180 150" className="w-[155px] h-[130px]" aria-hidden="true">
      {/* Warm grid backdrop circle */}
      <circle cx="90" cy="78" r="52" fill="#fce8cc" opacity="0.65" />
      <path d="M46 65 H134 M42 85 H138 M68 35 V120 M95 30 V124 M118 40 V116" stroke="#f5cfa0" strokeWidth="1" opacity="0.6" />
      {/* Armchair */}
      <rect x="44" y="82" width="52" height="36" rx="14" fill="#ea7862" />
      <rect x="38" y="96" width="14" height="24" rx="7" fill="#d9634c" />
      <rect x="86" y="96" width="14" height="24" rx="7" fill="#d9634c" />
      {/* Person */}
      <circle cx="70" cy="54" r="10" fill="#f3b88c" />
      <path d="M60 52 C60 41, 80 41, 80 52 C77 48, 63 48, 60 52 Z" fill="#6b3e26" />
      <path d="M56 84 C56 68, 84 68, 84 84 Z" fill="#f6c445" />
      {/* Laptop */}
      <polygon points="68,80 96,80 91,92 63,92" fill="#4f6d7a" />
      <rect x="70" y="92" width="22" height="3" rx="1.5" fill="#2d4049" />
      {/* Clock badge */}
      <circle cx="118" cy="48" r="17" fill="#ffffff" stroke="#ea7862" strokeWidth="3.5" />
      <path d="M118 48 V39 M118 48 L125 51" stroke="#202b24" strokeWidth="2.5" strokeLinecap="round" />
      {/* Plant */}
      <rect x="122" y="106" width="18" height="16" rx="3" fill="#c77b3d" />
      <path d="M131 106 C125 94, 118 90, 124 84 C129 90, 131 98, 131 106 Z" fill="#617947" />
      <path d="M131 106 C137 92, 144 90, 139 82 C133 88, 131 98, 131 106 Z" fill="#738e55" />
      {/* Ground shadow */}
      <ellipse cx="90" cy="126" rx="58" ry="6" fill="#e2e9d6" />
    </svg>
  );
}

function Step2Illustration() {
  return (
    <svg viewBox="0 0 180 150" className="w-[155px] h-[130px]" aria-hidden="true">
      <circle cx="92" cy="76" r="52" fill="#fce8cc" opacity="0.65" />
      <path d="M46 65 H134 M42 85 H138 M68 35 V120 M95 30 V124 M118 40 V116" stroke="#f5cfa0" strokeWidth="1" opacity="0.6" />
      {/* Phone Frame */}
      <rect x="72" y="24" width="54" height="98" rx="10" fill="#ea7862" />
      <rect x="76" y="30" width="46" height="86" rx="6" fill="#fff7ec" />
      {/* Awning */}
      <path d="M72 30 H126 L123 39 H75 Z" fill="#c94f3d" />
      {/* Food cards in app */}
      <rect x="81" y="46" width="36" height="18" rx="4" fill="#fde2b8" />
      <circle cx="91" cy="55" r="5" fill="#617947" />
      <rect x="81" y="70" width="36" height="18" rx="4" fill="#edf1e6" />
      <circle cx="91" cy="79" r="5" fill="#f6bd2c" />
      <rect x="81" y="94" width="36" height="14" rx="4" fill="#617947" />
      {/* Floating dish circle */}
      <circle cx="126" cy="48" r="14" fill="#f6bd2c" stroke="#fff" strokeWidth="2.5" />
      <circle cx="126" cy="48" r="7" fill="#fff" />
      <path d="M122 48 H130" stroke="#c77b3d" strokeWidth="2.5" strokeLinecap="round" />
      {/* Person tapping phone */}
      <circle cx="55" cy="60" r="8" fill="#f3b88c" />
      <path d="M48 59 C48 51, 62 51, 62 59 Z" fill="#5e331f" />
      <path d="M46 70 H64 L66 96 H44 Z" fill="#f6c445" />
      <path d="M62 74 L84 68" stroke="#f3b88c" strokeWidth="4" strokeLinecap="round" />
      <path d="M48 96 L45 122 M60 96 L64 122" stroke="#c94f3d" strokeWidth="5.5" strokeLinecap="round" />
      {/* Plant */}
      <path d="M36 122 C30 106, 26 96, 33 90 C38 98, 37 110, 36 122 Z" fill="#f6bd2c" />
      <ellipse cx="90" cy="126" rx="58" ry="6" fill="#e2e9d6" />
    </svg>
  );
}

function Step3Illustration() {
  return (
    <svg viewBox="0 0 180 150" className="w-[155px] h-[130px]" aria-hidden="true">
      {/* Warm grid backdrop circle */}
      <circle cx="90" cy="76" r="52" fill="#fce8cc" opacity="0.65" />
      <path d="M46 65 H134 M42 85 H138 M68 35 V120 M95 30 V124 M118 40 V116" stroke="#f5cfa0" strokeWidth="1" opacity="0.6" />

      {/* Warm hanging lamp above */}
      <line x1="124" y1="18" x2="124" y2="34" stroke="#8b978d" strokeWidth="2" />
      <path d="M113 34 H135 L139 42 H109 Z" fill="#f6bd2c" />
      <ellipse cx="124" cy="43" rx="7" ry="2.5" fill="#fff5d6" />

      {/* Cozy Sofa / Couch */}
      <rect x="34" y="72" width="70" height="36" rx="12" fill="#617947" />
      <rect x="30" y="88" width="12" height="28" rx="6" fill="#4f6439" />
      <rect x="94" y="88" width="12" height="28" rx="6" fill="#4f6439" />
      <rect x="38" y="96" width="60" height="18" rx="6" fill="#738e55" />
      {/* Sofa legs */}
      <rect x="38" y="114" width="5" height="9" rx="2" fill="#8d5524" />
      <rect x="95" y="114" width="5" height="9" rx="2" fill="#8d5524" />

      {/* Person sitting happily on sofa eating food */}
      <circle cx="68" cy="54" r="9.5" fill="#f3b88c" />
      <path d="M58 53 C58 41, 78 41, 78 53 C75 49, 61 49, 58 53 Z" fill="#5e331f" />
      {/* Smile */}
      <path d="M65 57 Q68 60 71 57" fill="none" stroke="#5e331f" strokeWidth="1.5" strokeLinecap="round" />
      {/* Shirt */}
      <path d="M54 96 C54 70, 82 70, 82 96 Z" fill="#f6c445" />
      {/* Legs seated */}
      <path d="M58 96 L52 118 M76 96 L83 118" stroke="#c94f3d" strokeWidth="6" strokeLinecap="round" />
      {/* Arms holding bowl & spoon */}
      <path d="M58 76 L72 86" stroke="#f3b88c" strokeWidth="4.2" strokeLinecap="round" />
      <path d="M78 75 L91 83" stroke="#f3b88c" strokeWidth="4.2" strokeLinecap="round" />
      {/* Spoon lifted towards diner */}
      <line x1="82" y1="81" x2="73" y2="66" stroke="#b0bac0" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="72" cy="65" r="2.5" fill="#b0bac0" />

      {/* Little Wooden Side / Dining Table */}
      <rect x="104" y="88" width="44" height="6" rx="3" fill="#c77b3d" />
      <rect x="112" y="94" width="4.5" height="28" rx="2" fill="#9c5d2a" />
      <rect x="136" y="94" width="4.5" height="28" rx="2" fill="#9c5d2a" />

      {/* Homely Thali / Hot Meal Bowl on Table */}
      <ellipse cx="126" cy="87" rx="16" ry="4" fill="#d9a441" />
      <path d="M115 84 C115 76, 137 76, 137 84 Z" fill="#ea7862" />
      <circle cx="121" cy="81" r="3" fill="#617947" />
      <circle cx="130" cy="81" r="3" fill="#f6c445" />

      {/* Steam curls rising from hot meal */}
      <path d="M120 74 C118 69, 122 66, 120 61" fill="none" stroke="#ea7862" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M127 72 C125 67, 129 64, 127 59" fill="none" stroke="#c77b3d" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M133 74 C131 69, 135 66, 133 61" fill="none" stroke="#ea7862" strokeWidth="1.8" strokeLinecap="round" />

      {/* Ground shadow */}
      <ellipse cx="90" cy="126" rx="62" ry="6" fill="#e2e9d6" />
    </svg>
  );
}

export default function HowItWorksRoad({
  howTitle,
  howSub,
  step1Title,
  step1Desc,
  step2Title,
  step2Desc,
  step3Title,
  step3Desc,
}: HowItWorksRoadProps) {
  const steps = [
    {
      num: 1,
      title: step1Title,
      desc: step1Desc,
      Illustration: Step1Illustration,
    },
    {
      num: 2,
      title: step2Title,
      desc: step2Desc,
      Illustration: Step2Illustration,
    },
    {
      num: 3,
      title: step3Title,
      desc: step3Desc,
      Illustration: Step3Illustration,
    },
  ];

  return (
    <section className="pt-2 pb-14">
      <div className="mb-5">
        <h2 className="font-playfair font-bold text-[30px] m-0 mb-1.5">{howTitle}</h2>
        <p className="text-[#738078] m-0 text-[15px]">{howSub}</p>
      </div>

      {/* Wavy Road Container */}
      <div
        className="relative rounded-[28px] border border-[#e2e9d6] overflow-hidden shadow-[0_20px_50px_-16px_rgba(97,121,71,0.14)]"
        style={{
          backgroundColor: "#edf1e6",
          backgroundImage:
            "radial-gradient(#c6d3b6 1.2px, transparent 1.2px), radial-gradient(#e2e9d6 1px, #edf1e6 1px)",
          backgroundSize: "28px 28px",
          backgroundPosition: "0 0, 14px 14px",
        }}
      >
        {/* Desktop Wavy Road Layout */}
        <div className="hidden md:block relative min-h-[395px] px-6 py-6">
          {/* Sweeping Wavy Asphalt Road SVG */}
          <svg
            viewBox="0 0 1200 390"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            {/* Subtle road shadow */}
            <path
              d="M -20 158 C 160 88, 360 228, 550 220 C 740 212, 850 118, 1015 178 C 1110 212, 1160 328, 1230 356"
              fill="none"
              stroke="#1b2620"
              strokeOpacity="0.14"
              strokeWidth="28"
              strokeLinecap="round"
            />
            {/* Main dark asphalt road */}
            <path
              d="M -20 150 C 160 80, 360 220, 550 212 C 740 204, 850 110, 1015 170 C 1110 204, 1160 320, 1230 348"
              fill="none"
              stroke="#202622"
              strokeWidth="22"
              strokeLinecap="round"
            />
            {/* Dashed yellow/cream lane markings */}
            <path
              d="M -20 150 C 160 80, 360 220, 550 212 C 740 204, 850 110, 1015 170 C 1110 204, 1160 320, 1230 348"
              fill="none"
              stroke="#f6e7c8"
              strokeWidth="2.5"
              strokeDasharray="10 10"
              className="animate-road-dash"
            />
          </svg>

          {/* 3 Positioned Checkpoints along the Wavy Road */}
          <div className="relative z-10 grid grid-cols-3 gap-6 h-full">
            {/* Step 1 */}
            <div className="flex flex-col items-center pt-1">
              <div className="flex items-start gap-2.5 max-w-[270px]">
                <span className="font-black text-[56px] leading-[0.88] text-[#617947] select-none">
                  1
                </span>
                <div>
                  <h3 className="font-bold text-[17px] leading-[1.25] text-[#1d2822] m-0">
                    {step1Title}
                  </h3>
                  <p className="text-[12.5px] text-[#46574c] leading-[1.4] m-0 mt-1">
                    {step1Desc}
                  </p>
                </div>
              </div>

              {/* Yellow road dot */}
              <div className="mt-5 mb-4 w-10 h-10 rounded-full bg-[#f6bd2c] border-4 border-white shadow-[0_6px_16px_rgba(246,189,44,0.45)]" />

              <div className="mt-2 transition-transform duration-300 hover:-translate-y-1.5">
                <Step1Illustration />
              </div>
            </div>

            {/* Step 2 (lower dip on road) */}
            <div className="flex flex-col items-center pt-14">
              <div className="flex items-start gap-2.5 max-w-[275px]">
                <span className="font-black text-[56px] leading-[0.88] text-[#617947] select-none">
                  2
                </span>
                <div>
                  <h3 className="font-bold text-[17px] leading-[1.25] text-[#1d2822] m-0">
                    {step2Title}
                  </h3>
                  <p className="text-[12.5px] text-[#46574c] leading-[1.4] m-0 mt-1">
                    {step2Desc}
                  </p>
                </div>
              </div>

              {/* Yellow road dot */}
              <div className="mt-5 mb-2 w-10 h-10 rounded-full bg-[#f6bd2c] border-4 border-white shadow-[0_6px_16px_rgba(246,189,44,0.45)]" />

              <div className="mt-1 transition-transform duration-300 hover:-translate-y-1.5">
                <Step2Illustration />
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col items-center pt-4">
              <div className="flex items-start gap-2.5 max-w-[275px]">
                <span className="font-black text-[56px] leading-[0.88] text-[#617947] select-none">
                  3
                </span>
                <div>
                  <h3 className="font-bold text-[17px] leading-[1.25] text-[#1d2822] m-0">
                    {step3Title}
                  </h3>
                  <p className="text-[12.5px] text-[#46574c] leading-[1.4] m-0 mt-1">
                    {step3Desc}
                  </p>
                </div>
              </div>

              {/* Yellow road dot */}
              <div className="mt-6 mb-3 w-10 h-10 rounded-full bg-[#f6bd2c] border-4 border-white shadow-[0_6px_16px_rgba(246,189,44,0.45)]" />

              <div className="mt-1 transition-transform duration-300 hover:-translate-y-1.5">
                <Step3Illustration />
              </div>
            </div>
          </div>
        </div>

        {/* Mobile Responsive Timeline */}
        <div className="md:hidden p-5 space-y-6 relative">
          <div className="absolute left-9 top-10 bottom-10 w-2 bg-[#202622] rounded-full" />
          <div className="absolute left-[39px] top-10 bottom-10 w-0.5 border-l-2 border-dashed border-[#f6e7c8]" />

          {steps.map(({ num, title, desc, Illustration }) => (
            <div key={num} className="relative flex items-start gap-4 pl-2">
              <div className="relative z-10 mt-2 w-7 h-7 rounded-full bg-[#f6bd2c] border-4 border-white shadow-md shrink-0" />
              <div className="bg-white/80 backdrop-blur-xs rounded-[18px] p-4 border border-[#e2e9d6] flex-1">
                <div className="flex items-center gap-2.5">
                  <span className="font-black text-[34px] leading-none text-[#617947]">
                    {num}
                  </span>
                  <h3 className="font-bold text-[16px] text-[#1d2822] m-0">{title}</h3>
                </div>
                <p className="text-[13px] text-[#4e5f54] mt-1.5 mb-2 leading-[1.45]">{desc}</p>
                <div className="flex justify-center">
                  <Illustration />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

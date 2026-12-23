// Attractive Indian Railways / Vande Bharat-inspired SVG illustration
window.RC = window.RC || {};

RC.TrainHeroIllustration = ({ className = 'w-full h-auto' }) => (
  <svg viewBox="0 0 640 240" className={className} fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    {/* Stylized sky horizon arcs */}
    <path d="M40 170 Q240 60 600 170" stroke="rgba(255,255,255,0.14)" strokeWidth="1.5" strokeDasharray="6 6" />
    <circle cx="520" cy="64" r="28" fill="rgba(249,115,22,0.22)" />
    <circle cx="520" cy="64" r="14" fill="rgba(251,146,60,0.45)" />

    {/* Distant skyline / bridge arches */}
    <g opacity="0.22">
      <rect x="60" y="138" width="22" height="36" fill="#bfdbfe" />
      <rect x="88" y="122" width="16" height="52" fill="#93c5fd" />
      <rect x="112" y="144" width="30" height="30" fill="#bfdbfe" />
      <path d="M180 174 Q220 130 260 174 Q300 130 340 174 Q380 130 420 174" stroke="#93c5fd" strokeWidth="4" fill="none" />
    </g>

    {/* Railway track & sleepers */}
    <rect x="0" y="176" width="640" height="6" fill="rgba(255,255,255,0.2)" />
    <rect x="0" y="188" width="640" height="3" fill="rgba(255,255,255,0.35)" />
    {Array.from({ length: 24 }).map((_, i) => (
      <rect key={i} x={i * 28} y="182" width="12" height="4" rx="1" fill="rgba(255,255,255,0.22)" />
    ))}

    {/* Modern aerodynamic Vande Bharat-inspired train */}
    <g className="animate-rail-nudge">
      {/* Rear coach */}
      <rect x="30" y="114" width="175" height="58" rx="8" fill="#ffffff" />
      <rect x="30" y="144" width="175" height="10" fill="#0b3b8c" />
      <rect x="30" y="156" width="175" height="4" fill="#ea580c" />
      {[48, 86, 124, 162].map((x) => (
        <rect key={x} x={x} y="123" width="28" height="16" rx="3" fill="#1e3a8a" opacity="0.88" />
      ))}

      {/* Connector */}
      <rect x="206" y="122" width="10" height="46" fill="#0f172a" opacity="0.55" />

      {/* Middle coach */}
      <rect x="217" y="114" width="175" height="58" rx="8" fill="#ffffff" />
      <rect x="217" y="144" width="175" height="10" fill="#0b3b8c" />
      <rect x="217" y="156" width="175" height="4" fill="#ea580c" />
      {[235, 273, 311, 349].map((x) => (
        <rect key={x} x={x} y="123" width="28" height="16" rx="3" fill="#1e3a8a" opacity="0.88" />
      ))}

      {/* Connector */}
      <rect x="393" y="122" width="10" height="46" fill="#0f172a" opacity="0.55" />

      {/* Lead Engine Nose */}
      <path d="M404 114 H532 C568 114 598 134 612 158 C615 165 610 172 602 172 H404 V114 Z" fill="#ffffff" />
      <path d="M404 144 H598 C602 148 605 151 607 154 H404 V144 Z" fill="#0b3b8c" />
      <path d="M404 156 H610 L611 160 H404 V156 Z" fill="#ea580c" />
      <path d="M518 122 H554 C570 122 584 131 592 141 H518 V122 Z" fill="#0f172a" />
      {[422, 460].map((x) => (
        <rect key={x} x={x} y="123" width="28" height="16" rx="3" fill="#1e3a8a" opacity="0.88" />
      ))}
      {/* Headlight glow */}
      <ellipse cx="604" cy="164" rx="8" ry="3" fill="#fde047" />
      <path d="M610 164 L640 154 L640 174 Z" fill="url(#beam)" opacity="0.45" />

      {/* Wheels / bogies */}
      {[68, 166, 255, 353, 444, 548].map((x) => (
        <g key={x}>
          <rect x={x - 16} y="168" width="32" height="6" rx="2" fill="#334155" />
          <circle cx={x - 8} cy="175" r="4" fill="#1e293b" />
          <circle cx={x + 8} cy="175" r="4" fill="#1e293b" />
        </g>
      ))}
    </g>

    <defs>
      <linearGradient id="beam" x1="610" y1="164" x2="640" y2="164" gradientUnits="userSpaceOnUse">
        <stop stopColor="#fde047" stopOpacity="0.9" />
        <stop offset="1" stopColor="#fde047" stopOpacity="0" />
      </linearGradient>
    </defs>
  </svg>
);

// Crisp inline SVG icon library
window.RC = window.RC || {};

const iconBase = (cls = 'w-5 h-5') => ({
  className: cls,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  viewBox: '0 0 24 24',
});

RC.Icons = {
  Train: ({ className }) => (
    <svg {...iconBase(className)}>
      <rect x="4" y="3" width="16" height="16" rx="3" />
      <path d="M4 11h16M12 3v8M8 19l-2 3M16 19l2 3M9 15h.01M15 15h.01" />
    </svg>
  ),
  Swap: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4" />
    </svg>
  ),
  Search: ({ className }) => (
    <svg {...iconBase(className)}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.35-4.35" />
    </svg>
  ),
  Calendar: ({ className }) => (
    <svg {...iconBase(className)}>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  ),
  ArrowRight: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  ),
  Clock: ({ className }) => (
    <svg {...iconBase(className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  ),
  MapPin: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  ),
  User: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  ),
  Shield: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
  Ticket: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
      <path d="M13 5v2M13 17v2M13 11v2" />
    </svg>
  ),
  Download: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />
    </svg>
  ),
  Printer: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="8" />
    </svg>
  ),
  Mail: ({ className }) => (
    <svg {...iconBase(className)}>
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  ),
  CheckCircle: ({ className }) => (
    <svg {...iconBase(className)}>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  ),
  Alert: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <path d="M12 9v4M12 17h.01" />
    </svg>
  ),
  Menu: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M3 12h18M3 6h18M3 18h18" />
    </svg>
  ),
  X: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  ),
  Plus: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  ),
  Trash: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
    </svg>
  ),
  Edit: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  ChevronDown: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  ),
  CreditCard: ({ className }) => (
    <svg {...iconBase(className)}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </svg>
  ),
  Logout: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
    </svg>
  ),
  Sparkles: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z" />
    </svg>
  ),
  Phone: ({ className }) => (
    <svg {...iconBase(className)}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
    </svg>
  ),
};

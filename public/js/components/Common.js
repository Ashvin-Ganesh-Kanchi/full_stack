// Reusable UI Components: Spinner, Badges, Modal, Demo Disclaimer, Empty State
window.RC = window.RC || {};

RC.Spinner = ({ label = 'Loading...', size = 'md' }) => {
  const dim = size === 'sm' ? 'w-5 h-5 border-2' : size === 'lg' ? 'w-11 h-11 border-4' : 'w-8 h-8 border-[3px]';
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3 text-rail-700">
      <div className={`spinner-ring ${dim}`} />
      {label && <p className="text-sm font-medium text-slate-500">{label}</p>}
    </div>
  );
};

RC.AvailabilityBadge = ({ status, label, compact = false }) => {
  const s = RC.availStyle(status);
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${compact ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'} ${s.bg} ${s.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
      {label || s.label}
    </span>
  );
};

RC.BookingStatusBadge = ({ status }) => (
  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${RC.bookingBadgeClass(status)}`}>
    {(status || '').replace('_', ' ')}
  </span>
);

RC.DemoDisclaimer = ({ text, className = '' }) => (
  <div className={`flex items-start gap-2.5 rounded-xl bg-saffron-50 border border-saffron-200 px-3.5 py-2.5 text-xs text-saffron-700 ${className}`}>
    <RC.Icons.Alert className="w-4 h-4 shrink-0 mt-0.5 text-saffron-600" />
    <span>
      <strong>Demo Data Notice:</strong>{' '}
      {text || 'Schedules, fares, seat availability, payments, and PNR numbers shown here are simulated for demonstration and are NOT official Indian Railways / IRCTC records.'}
    </span>
  </div>
);

RC.Modal = ({ open, title, onClose, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-sm animate-fade-up" onClick={onClose}>
      <div className={`bg-white rounded-2xl shadow-2xl border border-slate-200 w-full ${maxWidth} max-h-[90vh] flex flex-col overflow-hidden`} onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <h3 className="font-display font-bold text-lg text-rail-900">{title}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 transition">
            <RC.Icons.X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

RC.EmptyState = ({ icon, title, desc, action }) => (
  <div className="text-center py-14 px-6 bg-white rounded-2xl border border-slate-200">
    <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-rail-50 text-rail-700 flex items-center justify-center">
      {icon || <RC.Icons.Train className="w-7 h-7" />}
    </div>
    <h3 className="font-display font-bold text-lg text-slate-900">{title}</h3>
    {desc && <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">{desc}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

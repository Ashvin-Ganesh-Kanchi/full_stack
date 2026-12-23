// Shared formatters, constants, and status style helpers
window.RC = window.RC || {};

RC.CLASS_LIST = [
  { code: 'ALL', name: 'All Classes' },
  { code: '1A', name: 'First AC (1A)' },
  { code: '2A', name: 'AC 2 Tier (2A)' },
  { code: '3A', name: 'AC 3 Tier (3A)' },
  { code: '3E', name: 'AC 3 Economy (3E)' },
  { code: 'SL', name: 'Sleeper Class (SL)' },
  { code: 'CC', name: 'AC Chair Car (CC)' },
  { code: 'EC', name: 'Executive Chair Car (EC)' },
  { code: '2S', name: 'Second Sitting (2S)' },
];

RC.CLASS_NAMES = {
  '1A': 'First AC',
  '2A': 'AC 2 Tier',
  '3A': 'AC 3 Tier',
  '3E': 'AC 3 Economy',
  'SL': 'Sleeper Class',
  'CC': 'AC Chair Car',
  'EC': 'Executive Chair Car',
  '2S': 'Second Sitting',
};

RC.QUOTA_LIST = ['General', 'Tatkal', 'Ladies', 'Senior Citizen'];

RC.BERTH_PREFERENCES = [
  'No Preference',
  'Lower Berth',
  'Middle Berth',
  'Upper Berth',
  'Side Lower',
  'Side Upper',
];

RC.TRAIN_TYPES = ['Vande Bharat', 'Rajdhani', 'Shatabdi', 'Duronto', 'Superfast', 'Mail/Express', 'Intercity'];

RC.formatINR = (val) => {
  const num = Number(val || 0);
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: num % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 });
};

RC.formatDuration = (mins) => {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `${h}h ${r.toString().padStart(2, '0')}m`;
};

RC.todayISO = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

RC.tomorrowISO = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

RC.formatDateDisplay = (iso) => {
  if (!iso) return '—';
  const dt = new Date(iso + (iso.length === 10 ? 'T00:00:00' : ''));
  if (isNaN(dt.getTime())) return iso;
  return dt.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
};

RC.availStyle = (status) => {
  switch ((status || '').toUpperCase()) {
    case 'AVAILABLE':
      return { bg: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700', dot: 'bg-emerald-500', label: 'Available' };
    case 'LIMITED':
      return { bg: 'bg-orange-50 border-orange-200', text: 'text-orange-700', dot: 'bg-orange-500', label: 'Limited Availability' };
    case 'RAC':
      return { bg: 'bg-amber-50 border-amber-200', text: 'text-amber-700', dot: 'bg-amber-500', label: 'RAC' };
    case 'WL':
      return { bg: 'bg-red-50 border-red-200', text: 'text-red-700', dot: 'bg-red-500', label: 'Waiting List' };
    default:
      return { bg: 'bg-slate-100 border-slate-200', text: 'text-slate-500', dot: 'bg-slate-400', label: 'Not Available' };
  }
};

RC.bookingBadgeClass = (status) => {
  switch ((status || '').toUpperCase()) {
    case 'CONFIRMED': return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    case 'COMPLETED': return 'bg-blue-100 text-blue-800 border-blue-200';
    case 'RAC': return 'bg-amber-100 text-amber-800 border-amber-200';
    case 'WAITLISTED': return 'bg-orange-100 text-orange-800 border-orange-200';
    case 'CANCELLED':
    case 'FAILED': return 'bg-red-100 text-red-800 border-red-200';
    default: return 'bg-slate-100 text-slate-700 border-slate-200';
  }
};

RC.errMsg = (err, fallback = 'Something went wrong. Please try again.') => {
  return (err && err.response && err.response.data && err.response.data.error) || err.message || fallback;
};

RC.parseQuery = (search) => {
  const params = new URLSearchParams(search || '');
  const out = {};
  for (const [k, v] of params.entries()) out[k] = v;
  return out;
};

RC.DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

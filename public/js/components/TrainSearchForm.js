// Reusable Train Search Form with swap button, validation, quota & passenger selector
window.RC = window.RC || {};

RC.TrainSearchForm = ({ initial = {}, compact = false, onSearch }) => {
  const history = ReactRouterDOM.useHistory();
  const toast = RC.useToast();
  const [stations, setStations] = React.useState([]);
  const [from, setFrom] = React.useState(initial.from || 'MAS');
  const [to, setTo] = React.useState(initial.to || 'SBC');
  const [date, setDate] = React.useState(initial.date || RC.tomorrowISO());
  const [travelClass, setTravelClass] = React.useState(initial.class || 'ALL');
  const [quota, setQuota] = React.useState(initial.quota || 'General');
  const [passengers, setPassengers] = React.useState(Number(initial.passengers || 1));

  React.useEffect(() => {
    RC.api.stations().then((res) => setStations(res.stations || [])).catch(() => {});
  }, []);

  React.useEffect(() => {
    if (initial.from) setFrom(initial.from);
    if (initial.to) setTo(initial.to);
    if (initial.date) setDate(initial.date);
    if (initial.class) setTravelClass(initial.class);
    if (initial.quota) setQuota(initial.quota);
    if (initial.passengers) setPassengers(Number(initial.passengers));
  }, [initial.from, initial.to, initial.date, initial.class, initial.quota, initial.passengers]);

  const handleSwap = () => {
    setFrom(to);
    setTo(from);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!from || !to) return toast.error('Please select both origin and destination stations.');
    if (from === to) return toast.error('Origin and destination stations cannot be the same.');
    if (!date || date < RC.todayISO()) return toast.error('Journey date cannot be in the past.');
    const maxPax = quota === 'Tatkal' ? 4 : 6;
    if (passengers < 1 || passengers > maxPax) {
      return toast.error(`Select between 1 and ${maxPax} passengers for ${quota} quota.`);
    }
    const qs = new URLSearchParams({ from, to, date, class: travelClass, quota, passengers: String(passengers) }).toString();
    if (onSearch) onSearch({ from, to, date, class: travelClass, quota, passengers });
    history.push(`/search?${qs}`);
  };

  return (
    <form onSubmit={handleSubmit} className={`bg-white rounded-2xl shadow-xl border border-slate-200/80 ${compact ? 'p-4' : 'p-5 sm:p-7'}`}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
        {/* From Station */}
        <div className="lg:col-span-3">
          <RC.StationAutocomplete
            label="From Station"
            placeholder="Origin city or code"
            value={from}
            onChange={setFrom}
            stations={stations}
          />
        </div>

        {/* Swap Button */}
        <div className="lg:col-span-1 flex justify-center lg:pb-0.5">
          <button
            type="button"
            onClick={handleSwap}
            title="Swap stations"
            className="w-10 h-10 rounded-full bg-rail-50 hover:bg-saffron-50 text-rail-700 hover:text-saffron-600 border border-rail-200 hover:border-saffron-300 flex items-center justify-center transition transform hover:rotate-180 duration-300"
          >
            <RC.Icons.Swap className="w-4 h-4 rotate-90 lg:rotate-0" />
          </button>
        </div>

        {/* To Station */}
        <div className="lg:col-span-3">
          <RC.StationAutocomplete
            label="To Station"
            placeholder="Destination city or code"
            value={to}
            onChange={setTo}
            stations={stations}
          />
        </div>

        {/* Journey Date */}
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Journey Date</label>
          <input
            type="date"
            min={RC.todayISO()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-rail-500 focus:ring-2 focus:ring-rail-100 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-900 focus:outline-none transition"
            required
          />
        </div>

        {/* Search Button (desktop inline) */}
        <div className="lg:col-span-3">
          <button
            type="submit"
            className="w-full bg-gradient-to-r from-saffron-600 to-saffron-500 hover:from-saffron-700 hover:to-saffron-600 text-white font-display font-bold text-sm px-5 py-3 rounded-xl shadow-lg shadow-saffron-500/25 flex items-center justify-center gap-2 transition transform active:scale-[0.98]"
          >
            <RC.Icons.Search className="w-4 h-4" />
            Search Trains
          </button>
        </div>
      </div>

      {/* Secondary Row: Class, Quota, Passengers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 mt-4 pt-4 border-t border-slate-100">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Travel Class</label>
          <select
            value={travelClass}
            onChange={(e) => setTravelClass(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 focus:border-rail-500 rounded-xl px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none"
          >
            {RC.CLASS_LIST.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Quota</label>
          <select
            value={quota}
            onChange={(e) => {
              const q = e.target.value;
              setQuota(q);
              if (q === 'Tatkal' && passengers > 4) setPassengers(4);
            }}
            className="w-full bg-slate-50 border border-slate-200 focus:border-rail-500 rounded-xl px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none"
          >
            {RC.QUOTA_LIST.map((q) => <option key={q} value={q}>{q}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
            Passengers ({quota === 'Tatkal' ? 'max 4' : 'max 6'})
          </label>
          <select
            value={passengers}
            onChange={(e) => setPassengers(Number(e.target.value))}
            className="w-full bg-slate-50 border border-slate-200 focus:border-rail-500 rounded-xl px-3 py-2 text-sm font-medium text-slate-800 focus:outline-none"
          >
            {Array.from({ length: quota === 'Tatkal' ? 4 : 6 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n} {n === 1 ? 'Passenger' : 'Passengers'}</option>
            ))}
          </select>
        </div>
      </div>
    </form>
  );
};

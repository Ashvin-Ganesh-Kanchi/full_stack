// Searchable Railway Station Autocomplete Dropdown
window.RC = window.RC || {};

RC.StationAutocomplete = ({ label, placeholder, value, onChange, stations = [], icon }) => {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const wrapRef = React.useRef(null);

  const selected = React.useMemo(
    () => stations.find((s) => s.station_code === value) || null,
    [stations, value]
  );

  React.useEffect(() => {
    const onDoc = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return stations.slice(0, 14);
    return stations.filter(
      (s) =>
        s.station_code.toLowerCase().includes(q) ||
        s.station_name.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q) ||
        s.state.toLowerCase().includes(q)
    ).slice(0, 14);
  }, [stations, query]);

  const handleSelect = (st) => {
    onChange(st.station_code);
    setQuery('');
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative">
      <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
        {label}
      </label>
      <div
        onClick={() => setOpen(true)}
        className={`flex items-center gap-2.5 bg-slate-50 hover:bg-white border rounded-xl px-3.5 py-2.5 cursor-text transition ${open ? 'border-rail-500 ring-2 ring-rail-100 bg-white' : 'border-slate-200'}`}
      >
        <span className="text-rail-700 shrink-0">{icon || <RC.Icons.MapPin className="w-4 h-4" />}</span>
        <div className="flex-1 min-w-0">
          {open ? (
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={selected ? `${selected.city} (${selected.station_code})` : placeholder}
              className="w-full bg-transparent text-sm font-semibold text-slate-900 placeholder-slate-400 focus:outline-none"
            />
          ) : selected ? (
            <div className="flex items-center justify-between gap-2">
              <div className="truncate">
                <span className="text-sm font-bold text-slate-900">{selected.city}</span>
                <span className="text-xs text-slate-500 ml-1.5 hidden sm:inline truncate">{selected.station_name}</span>
              </div>
              <span className="text-[11px] font-bold px-1.5 py-0.5 rounded bg-rail-100 text-rail-700 shrink-0">{selected.station_code}</span>
            </div>
          ) : (
            <span className="text-sm text-slate-400">{placeholder}</span>
          )}
        </div>
      </div>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-2xl z-40 max-h-72 overflow-y-auto animate-fade-up">
          {filtered.length === 0 ? (
            <div className="px-4 py-5 text-sm text-slate-500 text-center">No matching stations found</div>
          ) : (
            filtered.map((s) => (
              <button
                key={s.station_code}
                type="button"
                onClick={() => handleSelect(s)}
                className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-rail-50 transition border-b border-slate-50 last:border-0 ${s.station_code === value ? 'bg-rail-50' : ''}`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 truncate">{s.city} — {s.station_name}</div>
                  <div className="text-xs text-slate-500">{s.state} • {s.zone} Zone</div>
                </div>
                <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-slate-100 text-rail-700 shrink-0">
                  {s.station_code}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
};

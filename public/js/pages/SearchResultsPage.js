// Train Search Results with full filtering, sorting, class cards, and availability indicators
window.RC = window.RC || {};

const TIME_BUCKETS = [
  { id: 'all', label: 'Any Time' },
  { id: 'morning', label: '00:00 – 12:00' },
  { id: 'afternoon', label: '12:00 – 18:00' },
  { id: 'evening', label: '18:00 – 24:00' },
];

const inTimeBucket = (hhmm, bucket) => {
  if (bucket === 'all' || !hhmm) return true;
  const h = Number((hhmm || '0').split(':')[0]);
  if (bucket === 'morning') return h < 12;
  if (bucket === 'afternoon') return h >= 12 && h < 18;
  return h >= 18;
};

RC.SearchResultsPage = () => {
  const location = ReactRouterDOM.useLocation();
  const history = ReactRouterDOM.useHistory();
  const query = React.useMemo(() => RC.parseQuery(location.search), [location.search]);

  const [results, setResults] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');
  const [expandedStops, setExpandedStops] = React.useState({});
  const [selectedClassByTrain, setSelectedClassByTrain] = React.useState({});

  // Filters & sorting
  const [sortBy, setSortBy] = React.useState('earliest');
  const [depBucket, setDepBucket] = React.useState('all');
  const [arrBucket, setArrBucket] = React.useState('all');
  const [selectedTypes, setSelectedTypes] = React.useState([]);
  const [filterClass, setFilterClass] = React.useState('ALL');
  const [maxFare, setMaxFare] = React.useState(6000);
  const [maxDurationHrs, setMaxDurationHrs] = React.useState(40);
  const [onlyAvailable, setOnlyAvailable] = React.useState(false);

  const from = (query.from || 'MAS').toUpperCase();
  const to = (query.to || 'SBC').toUpperCase();
  const date = query.date || RC.tomorrowISO();
  const quota = query.quota || 'General';
  const passengers = Number(query.passengers || 1);
  const initialClass = (query.class || 'ALL').toUpperCase();

  React.useEffect(() => {
    setLoading(true);
    setError('');
    RC.api.searchTrains({ from, to, date, class: initialClass, quota, passengers })
      .then((res) => setResults(res.trains || []))
      .catch((err) => setError(RC.errMsg(err, 'Failed to load trains.')))
      .finally(() => setLoading(false));
  }, [from, to, date, initialClass, quota, passengers]);

  const toggleType = (tp) => {
    setSelectedTypes((prev) => prev.includes(tp) ? prev.filter((x) => x !== tp) : [...prev, tp]);
  };

  const resetFilters = () => {
    setDepBucket('all');
    setArrBucket('all');
    setSelectedTypes([]);
    setFilterClass('ALL');
    setMaxFare(6000);
    setMaxDurationHrs(40);
    setOnlyAvailable(false);
  };

  const filtered = React.useMemo(() => {
    let list = results.filter((t) => {
      if (!inTimeBucket(t.departure_time, depBucket)) return false;
      if (!inTimeBucket(t.arrival_time, arrBucket)) return false;
      if (selectedTypes.length && !selectedTypes.includes(t.train_type)) return false;
      if (t.duration_minutes > maxDurationHrs * 60) return false;
      if (filterClass !== 'ALL' && !t.classes.some((c) => c.class_code === filterClass)) return false;
      if (t.min_fare > maxFare) return false;
      if (onlyAvailable && !t.classes.some((c) => c.availability.available_seats > 0)) return false;
      return true;
    });
    if (sortBy === 'cheapest') list = [...list].sort((a, b) => a.min_fare - b.min_fare);
    else if (sortBy === 'shortest') list = [...list].sort((a, b) => a.duration_minutes - b.duration_minutes);
    else if (sortBy === 'availability') list = [...list].sort((a, b) => b.max_available - a.max_available);
    else {
      const toMin = (s) => { const [h, m] = (s || '0:0').split(':').map(Number); return h * 60 + m; };
      list = [...list].sort((a, b) => toMin(a.departure_time) - toMin(b.departure_time));
    }
    return list;
  }, [results, depBucket, arrBucket, selectedTypes, filterClass, maxFare, maxDurationHrs, onlyAvailable, sortBy]);

  const handleBook = (train, cls) => {
    const qs = new URLSearchParams({
      train_id: String(train.train_id),
      train_number: train.train_number,
      from: train.from_code,
      to: train.to_code,
      date: train.journey_date,
      class: cls.class_code,
      quota,
      passengers: String(passengers),
    }).toString();
    history.push(`/book?${qs}`);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <RC.TrainSearchForm compact initial={{ from, to, date, class: initialClass, quota, passengers }} />

      <RC.DemoDisclaimer className="mt-4" />

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Filters */}
        <aside className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-5 space-y-5 lg:sticky lg:top-20">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="font-display font-bold text-base text-rail-900">Filters</h2>
            <button onClick={resetFilters} className="text-xs font-semibold text-saffron-600 hover:underline">Reset All</button>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer text-sm font-medium text-slate-800">
            <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} className="rounded text-rail-700 w-4 h-4" />
            Show Available Seats Only
          </label>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Travel Class</div>
            <select value={filterClass} onChange={(e) => setFilterClass(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50">
              {RC.CLASS_LIST.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Departure Time</div>
            <div className="grid grid-cols-2 gap-1.5">
              {TIME_BUCKETS.map((b) => (
                <button key={b.id} type="button" onClick={() => setDepBucket(b.id)} className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition ${depBucket === b.id ? 'bg-rail-700 text-white border-rail-700' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}>
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Arrival Time</div>
            <div className="grid grid-cols-2 gap-1.5">
              {TIME_BUCKETS.map((b) => (
                <button key={b.id} type="button" onClick={() => setArrBucket(b.id)} className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition ${arrBucket === b.id ? 'bg-rail-700 text-white border-rail-700' : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'}`}>
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">Train Type</div>
            <div className="space-y-1.5">
              {RC.TRAIN_TYPES.map((tp) => (
                <label key={tp} className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input type="checkbox" checked={selectedTypes.includes(tp)} onChange={() => toggleType(tp)} className="rounded text-rail-700" />
                  {tp}
                </label>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
              <span className="uppercase tracking-wider">Max Starting Fare</span>
              <span className="text-rail-700">{RC.formatINR(maxFare)}</span>
            </div>
            <input type="range" min="150" max="6000" step="50" value={maxFare} onChange={(e) => setMaxFare(Number(e.target.value))} className="w-full accent-saffron-600" />
          </div>

          <div>
            <div className="flex justify-between text-xs font-bold text-slate-500 mb-1">
              <span className="uppercase tracking-wider">Max Duration</span>
              <span className="text-rail-700">{maxDurationHrs} hrs</span>
            </div>
            <input type="range" min="3" max="40" step="1" value={maxDurationHrs} onChange={(e) => setMaxDurationHrs(Number(e.target.value))} className="w-full accent-rail-700" />
          </div>
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9 space-y-4">
          {/* Header & Sort Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="font-display font-extrabold text-lg text-rail-900">
                {from} <span className="text-saffron-500">→</span> {to}
                <span className="ml-2 text-sm font-semibold text-slate-500">({filtered.length} trains found)</span>
              </h1>
              <p className="text-xs text-slate-500">{RC.formatDateDisplay(date)} • Quota: {quota} • {passengers} {passengers === 1 ? 'Passenger' : 'Passengers'}</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-500">Sort by:</span>
              {[
                { id: 'earliest', label: 'Earliest' },
                { id: 'cheapest', label: 'Cheapest' },
                { id: 'shortest', label: 'Shortest' },
                { id: 'availability', label: 'Most Seats' },
              ].map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSortBy(s.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${sortBy === s.id ? 'bg-rail-700 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 font-medium">{error}</div>}
          {loading && <RC.Spinner label="Searching trains & calculating fares..." />}

          {!loading && !error && filtered.length === 0 && (
            <RC.EmptyState
              title="No matching trains found"
              desc="Try adjusting your filters or explore popular routes like Chennai (MAS) → Bengaluru (SBC), Delhi (NDLS) → Mumbai (MMCT), or Mumbai (CSMT) → Pune (PUNE)."
              action={<button onClick={resetFilters} className="px-4 py-2 rounded-lg bg-rail-700 text-white text-sm font-bold">Clear Filters</button>}
            />
          )}

          {!loading && filtered.map((train) => {
            const activeCode = selectedClassByTrain[train.train_id] || (train.classes[0] && train.classes[0].class_code);
            const activeClass = train.classes.find((c) => c.class_code === activeCode) || train.classes[0];
            const showStops = !!expandedStops[train.train_id];

            return (
              <div key={train.train_id} className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:border-rail-300 transition overflow-hidden animate-fade-up">
                {/* Train Top Bar */}
                <div className="px-5 py-3.5 bg-slate-50/80 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-md bg-rail-700 text-white font-display font-bold text-xs">{train.train_number}</span>
                    <h3 className="font-display font-extrabold text-base text-rail-900">{train.train_name}</h3>
                    <span className="px-2 py-0.5 rounded-full bg-saffron-50 text-saffron-700 border border-saffron-200 text-[11px] font-bold">{train.train_type}</span>
                    {!train.runs_on_date && (
                      <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-semibold">Does not normally run this weekday</span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[11px]">
                    {RC.DAYS.map((d) => {
                      const active = (train.running_days || '').includes(d);
                      return (
                        <span key={d} className={`w-6 h-5 rounded flex items-center justify-center font-bold ${active ? 'bg-rail-100 text-rail-800' : 'text-slate-300'}`}>
                          {d[0]}
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Timings Row */}
                <div className="p-5">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                    <div className="md:col-span-3">
                      <div className="font-display font-extrabold text-2xl text-slate-900">{train.departure_time}</div>
                      <div className="text-xs font-semibold text-rail-700">{train.from_code}</div>
                      <div className="text-xs text-slate-500 truncate">{train.from_name}</div>
                    </div>
                    <div className="md:col-span-4 flex flex-col items-center">
                      <div className="text-xs font-bold text-slate-600">{RC.formatDuration(train.duration_minutes)}</div>
                      <div className="w-full flex items-center gap-2 my-1">
                        <span className="w-2.5 h-2.5 rounded-full bg-rail-700 shrink-0" />
                        <div className="flex-1 h-0.5 bg-gradient-to-r from-rail-600 to-saffron-500" />
                        <span className="w-2.5 h-2.5 rounded-full bg-saffron-500 shrink-0" />
                      </div>
                      <div className="text-[11px] text-slate-500">{train.distance_km} km • {Math.max(0, train.intermediate_stops.length - 2)} intermediate stops</div>
                    </div>
                    <div className="md:col-span-3 md:text-right">
                      <div className="font-display font-extrabold text-2xl text-slate-900">
                        {train.arrival_time}
                        {train.day_diff > 0 && <span className="text-xs font-bold text-saffron-600 ml-1">+{train.day_diff}d</span>}
                      </div>
                      <div className="text-xs font-semibold text-rail-700">{train.to_code}</div>
                      <div className="text-xs text-slate-500 truncate">{train.to_name}</div>
                    </div>
                    <div className="md:col-span-2 flex md:flex-col gap-2 md:items-end">
                      <button
                        onClick={() => setExpandedStops((p) => ({ ...p, [train.train_id]: !p[train.train_id] }))}
                        className="text-xs font-semibold text-rail-700 hover:text-saffron-600"
                      >
                        {showStops ? 'Hide Stops ▲' : 'View Stops ▼'}
                      </button>
                      <ReactRouterDOM.Link to={`/trains/${train.train_number}?date=${date}`} className="text-xs font-semibold text-slate-500 hover:text-rail-700 underline">
                        Full Schedule
                      </ReactRouterDOM.Link>
                    </div>
                  </div>

                  {/* Expandable Intermediate Stations */}
                  {showStops && (
                    <div className="mt-4 p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-wrap gap-2 items-center text-xs">
                      {train.intermediate_stops.map((st, idx) => (
                        <React.Fragment key={st.station_code}>
                          <div className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5">
                            <span className="font-bold text-rail-800">{st.station_code}</span>
                            <span className="text-slate-500 ml-1">{st.station_name}</span>
                            <span className="text-slate-400 ml-1.5">({st.arrival_time || 'Start'} / {st.departure_time || 'End'})</span>
                          </div>
                          {idx < train.intermediate_stops.length - 1 && <span className="text-slate-400">→</span>}
                        </React.Fragment>
                      ))}
                    </div>
                  )}

                  {/* Travel Class Comparison Cards */}
                  <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-2.5">
                    {train.classes.map((cls) => {
                      const st = RC.availStyle(cls.availability.status);
                      const isSel = activeClass && activeClass.class_code === cls.class_code;
                      return (
                        <button
                          key={cls.class_code}
                          type="button"
                          onClick={() => setSelectedClassByTrain((p) => ({ ...p, [train.train_id]: cls.class_code }))}
                          className={`text-left rounded-xl border p-3 transition ${isSel ? 'ring-2 ring-rail-600 border-rail-600 bg-rail-50/40' : 'border-slate-200 hover:border-rail-300 bg-white'}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-display font-extrabold text-sm text-slate-900">{cls.class_code}</span>
                            <span className="font-display font-extrabold text-sm text-rail-800">{RC.formatINR(cls.fare_breakdown.per_passenger_fare)}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">{cls.class_name}</div>
                          <div className={`mt-2 text-[11px] font-bold flex items-center gap-1.5 ${st.text}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                            {cls.availability.label}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5">{cls.num_coaches} coaches ({cls.coach_prefix}1–{cls.coach_prefix}{cls.num_coaches})</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Class Action Bar */}
                  {activeClass && (
                    <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span><strong>{activeClass.class_code} — {activeClass.class_name}</strong></span>
                        <span>Base: {RC.formatINR(activeClass.fare_breakdown.base_fare_unit)}</span>
                        <span>Res+SF: {RC.formatINR((activeClass.fare_breakdown.reservation_charge_total + activeClass.fare_breakdown.superfast_charge_total) / passengers)}</span>
                        <span>GST ({activeClass.fare_breakdown.gst_percent}%): {RC.formatINR(activeClass.fare_breakdown.tax_amount / passengers)}</span>
                        <RC.AvailabilityBadge status={activeClass.availability.status} label={activeClass.availability.label} compact />
                      </div>
                      <button
                        onClick={() => handleBook(train, activeClass)}
                        className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-saffron-600 to-saffron-500 hover:from-saffron-700 hover:to-saffron-600 text-white font-display font-bold text-sm shadow-md shadow-saffron-500/20 shrink-0 transition"
                      >
                        Book {activeClass.class_code} • {RC.formatINR(activeClass.fare_breakdown.total_amount)}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

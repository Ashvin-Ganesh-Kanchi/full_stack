// Dedicated Train Details & Visual Route Timeline Page
window.RC = window.RC || {};

RC.TrainDetailsPage = () => {
  const { id } = ReactRouterDOM.useParams();
  const location = ReactRouterDOM.useLocation();
  const history = ReactRouterDOM.useHistory();
  const query = RC.parseQuery(location.search);
  const [date, setDate] = React.useState(query.date || RC.tomorrowISO());
  const [train, setTrain] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    setLoading(true);
    RC.api.trainDetail(id, date)
      .then((res) => setTrain(res.train))
      .catch((err) => setError(RC.errMsg(err, 'Train not found.')))
      .finally(() => setLoading(false));
  }, [id, date]);

  if (loading) return <div className="max-w-6xl mx-auto px-4 py-12"><RC.Spinner label="Loading train schedule..." /></div>;
  if (error || !train) return <div className="max-w-4xl mx-auto px-4 py-12"><RC.EmptyState title="Train not found" desc={error} /></div>;

  const bookClass = (cls) => {
    const qs = new URLSearchParams({
      train_id: String(train.train_id),
      train_number: train.train_number,
      from: train.source_code,
      to: train.dest_code,
      date,
      class: cls.class_code,
      quota: 'General',
      passengers: '1',
    }).toString();
    history.push(`/book?${qs}`);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
      {/* Banner */}
      <div className="hero-bg rounded-3xl p-6 sm:p-8 text-white shadow-xl">
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <span className="px-3 py-1 rounded-full bg-white/15 font-display font-bold text-xs">{train.train_number}</span>
          <span className="px-3 py-1 rounded-full bg-saffron-500/90 font-bold text-xs">{train.train_type}</span>
          <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 font-semibold text-xs border border-emerald-400/30">Simulated Demo Schedule</span>
        </div>
        <h1 className="font-display font-extrabold text-2xl sm:text-4xl">{train.train_name}</h1>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-white/10 rounded-2xl p-4 border border-white/15">
          <div>
            <div className="text-[11px] text-blue-200 uppercase font-semibold">Origin</div>
            <div className="font-display font-bold text-lg">{train.source_code} • {train.departure_time}</div>
            <div className="text-xs text-blue-100/80 truncate">{train.source_name}</div>
          </div>
          <div>
            <div className="text-[11px] text-blue-200 uppercase font-semibold">Destination</div>
            <div className="font-display font-bold text-lg">{train.dest_code} • {train.arrival_time}</div>
            <div className="text-xs text-blue-100/80 truncate">{train.dest_name}</div>
          </div>
          <div>
            <div className="text-[11px] text-blue-200 uppercase font-semibold">Total Distance</div>
            <div className="font-display font-bold text-lg">{train.distance_km} km</div>
            <div className="text-xs text-blue-100/80">{train.stops.length} stations</div>
          </div>
          <div>
            <div className="text-[11px] text-blue-200 uppercase font-semibold">Journey Duration</div>
            <div className="font-display font-bold text-lg">{RC.formatDuration(train.duration_minutes)}</div>
            <div className="text-xs text-blue-100/80">Runs: {train.running_days}</div>
          </div>
        </div>
      </div>

      <RC.DemoDisclaimer />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Visual Route Timeline */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-display font-bold text-lg text-rail-900">Route Schedule & Timeline</h2>
            <span className="text-xs font-semibold text-slate-500">{train.stops.length} Total Stops</span>
          </div>
          <div className="relative pl-6">
            <div className="absolute left-[11px] top-2 bottom-2 w-0.5 bg-gradient-to-b from-rail-600 via-blue-300 to-saffron-500" />
            <div className="space-y-5">
              {train.stops.map((s, idx) => {
                const isFirst = idx === 0;
                const isLast = idx === train.stops.length - 1;
                return (
                  <div key={s.route_id || s.station_code} className="relative flex items-start justify-between gap-4 bg-slate-50/70 hover:bg-rail-50/50 rounded-xl p-3.5 border border-slate-100 transition">
                    <span className={`-left-[23px] top-4 absolute w-4 h-4 rounded-full border-2 border-white shadow ${isFirst ? 'bg-rail-700' : isLast ? 'bg-saffron-500' : 'bg-blue-400'}`} />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-extrabold text-sm text-rail-900">{s.station_name}</span>
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-rail-100 text-rail-800">{s.station_code}</span>
                        <span className="text-[11px] text-slate-500">PF #{s.platform_no}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-1">
                        Day {s.day_number} • {s.distance_from_source_km} km from origin
                        {s.halt_minutes > 0 ? ` • Halt: ${s.halt_minutes} min` : isFirst ? ' • Source Station' : ' • Destination'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs text-slate-500">Arr: <strong className="text-slate-900">{s.arrival_time || 'Start'}</strong></div>
                      <div className="text-xs text-slate-500 mt-0.5">Dep: <strong className="text-slate-900">{s.departure_time || 'End'}</strong></div>
                      {s.latitude && s.longitude && (
                        <a
                          href={`https://www.google.com/maps?q=${s.latitude},${s.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[10px] font-semibold text-rail-600 hover:underline mt-1"
                        >
                          <RC.Icons.MapPin className="w-3 h-3" /> Map
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Classes, Coaches & Availability Picker */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display font-bold text-lg text-rail-900">Classes & Fares</h2>
              <input type="date" min={RC.todayISO()} value={date} onChange={(e) => setDate(e.target.value)} className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold" />
            </div>
            <div className="space-y-3">
              {train.classes.map((c) => (
                <div key={c.class_code} className="border border-slate-200 rounded-xl p-4 hover:border-rail-300 transition">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-display font-extrabold text-base text-rail-900">{c.class_code}</span>
                      <span className="ml-2 text-xs font-semibold text-slate-500">{c.class_name}</span>
                    </div>
                    <span className="font-display font-extrabold text-lg text-rail-800">{RC.formatINR(c.fare_breakdown.total_amount)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                    <span>{c.num_coaches} Coaches ({c.coach_prefix}1–{c.coach_prefix}{c.num_coaches}) • {c.seats_per_coach} seats/coach</span>
                    <RC.AvailabilityBadge status={c.availability.status} label={c.availability.label} compact />
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Base {RC.formatINR(c.base_fare)} + Res {RC.formatINR(c.reservation_charge)} + SF {RC.formatINR(c.superfast_charge)} + GST {c.gst_percent}%</span>
                    <button onClick={() => bookClass(c)} className="px-3.5 py-1.5 rounded-lg bg-saffron-600 hover:bg-saffron-700 text-white font-bold text-xs transition">
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h3 className="font-display font-bold text-sm text-rail-900 mb-3">Weekly Operating Days</h3>
            <div className="grid grid-cols-7 gap-1.5">
              {RC.DAYS.map((d) => {
                const runs = (train.running_days || '').includes(d);
                return (
                  <div key={d} className={`py-2 rounded-lg text-center text-xs font-bold border ${runs ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-50 text-slate-300 border-slate-100'}`}>
                    {d}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

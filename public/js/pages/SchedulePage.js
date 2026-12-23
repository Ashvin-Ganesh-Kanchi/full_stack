// Train Schedule Directory & Search Page
window.RC = window.RC || {};

RC.SchedulePage = () => {
  const [query, setQuery] = React.useState('');
  const [trains, setTrains] = React.useState([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setLoading(true);
      RC.api.listTrains(query)
        .then((res) => setTrains(res.trains || []))
        .finally(() => setLoading(false));
    }, 200);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h1 className="font-display font-extrabold text-2xl text-rail-900">Indian Railway Train Schedule</h1>
        <p className="text-sm text-slate-500 mt-1">Search by train number, name, or city to view complete route timelines, halts, and coaches.</p>
        <div className="mt-4 relative max-w-xl">
          <RC.Icons.Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Try '20607', 'Vande Bharat', 'Rajdhani', 'Chennai', or 'Mumbai'"
            className="w-full pl-11 pr-4 py-3 rounded-xl border border-slate-200 focus:border-rail-500 focus:ring-2 focus:ring-rail-100 text-sm focus:outline-none bg-slate-50 focus:bg-white transition"
          />
        </div>
      </div>

      <RC.DemoDisclaimer />

      {loading ? <RC.Spinner /> : trains.length === 0 ? (
        <RC.EmptyState title="No trains match your search" desc="Try searching a different train number or station city." />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-rail-900 text-white text-xs uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3.5">Train</th>
                  <th className="px-5 py-3.5">Type</th>
                  <th className="px-5 py-3.5">From</th>
                  <th className="px-5 py-3.5">To</th>
                  <th className="px-5 py-3.5">Duration</th>
                  <th className="px-5 py-3.5">Distance</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trains.map((t) => (
                  <tr key={t.train_id} className="hover:bg-rail-50/50 transition">
                    <td className="px-5 py-3.5">
                      <div className="font-display font-bold text-rail-900">{t.train_number} — {t.train_name}</div>
                      <div className="text-[11px] text-slate-400">Runs: {t.running_days}</div>
                    </td>
                    <td className="px-5 py-3.5"><span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-saffron-50 text-saffron-700 border border-saffron-200">{t.train_type}</span></td>
                    <td className="px-5 py-3.5"><strong>{t.source_code}</strong> <span className="text-slate-500 text-xs">{t.departure_time}</span></td>
                    <td className="px-5 py-3.5"><strong>{t.dest_code}</strong> <span className="text-slate-500 text-xs">{t.arrival_time}</span></td>
                    <td className="px-5 py-3.5 text-slate-600">{RC.formatDuration(t.duration_minutes)}</td>
                    <td className="px-5 py-3.5 text-slate-600">{t.distance_km} km</td>
                    <td className="px-5 py-3.5 text-right">
                      <ReactRouterDOM.Link to={`/trains/${t.train_number}`} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rail-700 hover:bg-rail-800 text-white text-xs font-bold">
                        View Timeline <RC.Icons.ArrowRight className="w-3.5 h-3.5" />
                      </ReactRouterDOM.Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// PNR Status Lookup Page (Simulated Demo PNRs)
window.RC = window.RC || {};

RC.PnrStatusPage = () => {
  const [pnrInput, setPnrInput] = React.useState('');
  const [result, setResult] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState('');

  const lookup = async (val) => {
    const clean = (val || pnrInput).trim();
    if (!/^\d{10}$/.test(clean)) {
      return setError('Please enter a valid 10-digit PNR number.');
    }
    setPnrInput(clean);
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await RC.api.pnrStatus(clean);
      setResult(res.pnr);
    } catch (err) {
      setError(RC.errMsg(err, 'PNR not found.'));
    } finally {
      setLoading(false);
    }
  };

  const samples = [
    { pnr: '9876543210', label: 'Confirmed (MAS→SBC)' },
    { pnr: '9123456789', label: 'Completed (NDLS→MMCT)' },
    { pnr: '9456123789', label: 'Cancelled (MAS→NDLS)' },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6 animate-fade-up">
      <div className="hero-bg rounded-3xl p-7 text-white text-center shadow-xl">
        <h1 className="font-display font-extrabold text-3xl">Check PNR Status</h1>
        <p className="text-blue-100 text-sm mt-2">Enter your 10-digit simulated PNR to view booking status, coach/berth & chart preparation.</p>
        <form onSubmit={(e) => { e.preventDefault(); lookup(); }} className="mt-6 max-w-lg mx-auto flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            maxLength={10}
            value={pnrInput}
            onChange={(e) => setPnrInput(e.target.value.replace(/\D/g, ''))}
            placeholder="Enter 10-digit PNR (e.g. 9876543210)"
            className="flex-1 px-4 py-3 rounded-xl text-slate-900 font-mono font-bold tracking-widest text-center sm:text-left focus:outline-none focus:ring-2 focus:ring-saffron-400"
          />
          <button type="submit" disabled={loading} className="px-6 py-3 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white font-display font-bold text-sm shadow-lg transition">
            {loading ? 'Checking...' : 'Check Status'}
          </button>
        </form>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs">
          <span className="text-blue-200 self-center">Try demo PNRs:</span>
          {samples.map((s) => (
            <button key={s.pnr} type="button" onClick={() => lookup(s.pnr)} className="px-2.5 py-1 rounded-full bg-white/15 hover:bg-white/25 text-white font-mono transition">
              {s.pnr} ({s.label})
            </button>
          ))}
        </div>
      </div>

      <RC.DemoDisclaimer text="PNR status lookup uses RailConnect India's simulated database. These are NOT official Indian Railways / NTES / IRCTC PNR records." />

      {error && <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-sm text-red-700 font-medium">{error}</div>}
      {loading && <RC.Spinner label="Fetching PNR details..." />}

      {result && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-lg overflow-hidden animate-fade-up">
          <div className="px-6 py-4 bg-rail-50 border-b border-rail-100 flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-xs font-bold uppercase text-slate-500">PNR Number</span>
              <div className="font-mono font-extrabold text-2xl text-rail-900">{result.pnr_number}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold px-3 py-1 rounded-full bg-white border border-slate-200 text-slate-700">{result.chart_status}</span>
              <RC.BookingStatusBadge status={result.booking_status} />
            </div>
          </div>
          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div><div className="text-xs text-slate-500">Train</div><strong>{result.train_number}</strong><div className="text-xs text-slate-600">{result.train_name}</div></div>
              <div><div className="text-xs text-slate-500">Route</div><strong>{result.from_code} → {result.to_code}</strong><div className="text-xs text-slate-600">{result.departure_time} – {result.arrival_time}</div></div>
              <div><div className="text-xs text-slate-500">Journey Date</div><strong>{RC.formatDateDisplay(result.journey_date)}</strong></div>
              <div><div className="text-xs text-slate-500">Class / Quota</div><strong>{result.class_code} / {result.quota}</strong><div className="text-xs text-slate-600">Fare: {RC.formatINR(result.total_amount)}</div></div>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Passenger</th>
                    <th className="px-4 py-2.5">Age / Gender</th>
                    <th className="px-4 py-2.5">Coach / Berth</th>
                    <th className="px-4 py-2.5">Current Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.passengers.map((p, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2.5">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-semibold">{p.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{p.age} / {p.gender}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-rail-800">{p.assigned_coach || '-'} / {p.assigned_berth || '-'}</td>
                      <td className="px-4 py-2.5 font-bold text-emerald-700">{p.current_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

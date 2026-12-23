// Multi-Passenger Details & Booking Summary Page
window.RC = window.RC || {};

const emptyPassenger = () => ({
  name: '',
  age: '',
  gender: 'Male',
  berth_preference: 'No Preference',
  is_senior_citizen: false,
});

RC.BookingPage = () => {
  const location = ReactRouterDOM.useLocation();
  const history = ReactRouterDOM.useHistory();
  const { user } = RC.useAuth();
  const toast = RC.useToast();
  const q = React.useMemo(() => RC.parseQuery(location.search), [location.search]);

  const trainId = q.train_id || q.train_number;
  const from = (q.from || '').toUpperCase();
  const to = (q.to || '').toUpperCase();
  const date = q.date || RC.tomorrowISO();
  const classCode = (q.class || '3A').toUpperCase();
  const quota = q.quota || 'General';
  const initCount = Math.max(1, Math.min(quota === 'Tatkal' ? 4 : 6, Number(q.passengers || 1)));

  const [train, setTrain] = React.useState(null);
  const [passengers, setPassengers] = React.useState(() =>
    Array.from({ length: initCount }, (_, idx) => ({
      ...emptyPassenger(),
      name: idx === 0 && user ? user.full_name : '',
      gender: idx === 0 && user && ['Male', 'Female', 'Other'].includes(user.gender) ? user.gender : 'Male',
    }))
  );
  const [fare, setFare] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [submitting, setSubmitting] = React.useState(false);

  const maxPax = quota === 'Tatkal' ? 4 : 6;

  React.useEffect(() => {
    if (!trainId) { setLoading(false); return; }
    RC.api.trainDetail(trainId, date)
      .then((res) => setTrain(res.train))
      .catch((err) => toast.error(RC.errMsg(err, 'Could not load train.')))
      .finally(() => setLoading(false));
  }, [trainId, date]);

  // Recalculate fare authoritatively from backend whenever passengers change
  React.useEffect(() => {
    if (!train) return;
    const validPax = passengers.map((p) => ({
      ...p,
      age: Number(p.age) || 30,
    }));
    RC.api.calculateFare({
      train_id: train.train_id,
      class_code: classCode,
      quota,
      from_code: from || train.source_code,
      to_code: to || train.dest_code,
      passengers: validPax,
    }).then((res) => setFare(res.fare)).catch(() => {});
  }, [train, passengers, classCode, quota, from, to]);

  const updatePax = (idx, field, val) => {
    setPassengers((prev) => prev.map((p, i) => {
      if (i !== idx) return p;
      const next = { ...p, [field]: val };
      const ageNum = Number(next.age);
      if (field === 'age' || field === 'gender') {
        next.is_senior_citizen = (next.gender === 'Female' && ageNum >= 58) || (next.gender !== 'Female' && ageNum >= 60);
      }
      return next;
    }));
  };

  const addPassenger = () => {
    if (passengers.length >= maxPax) return toast.warning(`Maximum ${maxPax} passengers allowed for ${quota} quota.`);
    setPassengers((p) => [...p, emptyPassenger()]);
  };

  const removePassenger = (idx) => {
    if (passengers.length <= 1) return;
    setPassengers((p) => p.filter((_, i) => i !== idx));
  };

  const handleConfirm = async (e) => {
    e.preventDefault();
    if (!user) {
      toast.info('Please log in to continue booking.');
      history.push(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    for (let i = 0; i < passengers.length; i++) {
      const p = passengers[i];
      if (p.name.trim().length < 2) return toast.error(`Passenger ${i + 1}: enter full name.`);
      const a = Number(p.age);
      if (!a || a < 1 || a > 120) return toast.error(`Passenger ${i + 1}: enter valid age (1–120).`);
    }
    setSubmitting(true);
    try {
      const res = await RC.api.createBooking({
        train_id: train.train_id,
        from_code: from || train.source_code,
        to_code: to || train.dest_code,
        journey_date: date,
        class_code: classCode,
        quota,
        passengers: passengers.map((p) => ({
          name: p.name.trim(),
          age: Number(p.age),
          gender: p.gender,
          berth_preference: p.berth_preference,
          is_senior_citizen: !!p.is_senior_citizen,
        })),
      });
      toast.success('Booking draft created! Proceed to payment.');
      history.push(`/payment/${res.booking.booking_id}`);
    } catch (err) {
      toast.error(RC.errMsg(err, 'Could not create booking.'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="max-w-6xl mx-auto px-4 py-12"><RC.Spinner /></div>;
  if (!train) return <div className="max-w-4xl mx-auto px-4 py-12"><RC.EmptyState title="Select a train first" desc="Search for trains and pick a travel class to begin booking." action={<ReactRouterDOM.Link to="/search" className="px-4 py-2 rounded-lg bg-rail-700 text-white text-sm font-bold">Search Trains</ReactRouterDOM.Link>} /></div>;

  const clsInfo = train.classes.find((c) => c.class_code === classCode);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up">
      {/* Progress Steps */}
      <div className="mb-6 flex items-center justify-center gap-3 sm:gap-6 text-xs font-bold">
        <span className="flex items-center gap-2 text-emerald-700"><span className="w-6 h-6 rounded-full bg-emerald-100 flex items-center justify-center">✓</span> Select Train</span>
        <span className="w-8 h-px bg-rail-300" />
        <span className="flex items-center gap-2 text-rail-800"><span className="w-6 h-6 rounded-full bg-rail-700 text-white flex items-center justify-center">2</span> Passenger Details</span>
        <span className="w-8 h-px bg-slate-300" />
        <span className="flex items-center gap-2 text-slate-400"><span className="w-6 h-6 rounded-full bg-slate-200 flex items-center justify-center">3</span> Payment & Ticket</span>
      </div>

      <form onSubmit={handleConfirm} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Passenger Forms */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
              <div>
                <h1 className="font-display font-extrabold text-xl text-rail-900">Passenger Information</h1>
                <p className="text-xs text-slate-500 mt-0.5">Add up to {maxPax} passengers for {quota} quota.</p>
              </div>
              <button
                type="button"
                onClick={addPassenger}
                disabled={passengers.length >= maxPax}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rail-50 hover:bg-rail-100 disabled:opacity-40 text-rail-700 font-bold text-xs transition"
              >
                <RC.Icons.Plus className="w-4 h-4" /> Add Passenger
              </button>
            </div>

            <div className="space-y-4">
              {passengers.map((p, idx) => (
                <div key={idx} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-display font-bold text-rail-800 uppercase tracking-wider">Passenger {idx + 1}</span>
                    {passengers.length > 1 && (
                      <button type="button" onClick={() => removePassenger(idx)} className="text-xs text-red-600 hover:underline flex items-center gap-1">
                        <RC.Icons.Trash className="w-3.5 h-3.5" /> Remove
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Full Name *</label>
                      <input type="text" required value={p.name} onChange={(e) => updatePax(idx, 'name', e.target.value)} placeholder="As on Govt. ID" className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-rail-500 focus:outline-none" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Age *</label>
                      <input type="number" min="1" max="120" required value={p.age} onChange={(e) => updatePax(idx, 'age', e.target.value)} placeholder="Age" className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm focus:border-rail-500 focus:outline-none" />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Gender *</label>
                      <select value={p.gender} onChange={(e) => updatePax(idx, 'gender', e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-sm focus:outline-none">
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Berth Preference</label>
                      <select value={p.berth_preference} onChange={(e) => updatePax(idx, 'berth_preference', e.target.value)} className="w-full bg-white border border-slate-200 rounded-lg px-2.5 py-2 text-sm focus:outline-none">
                        {RC.BERTH_PREFERENCES.map((b) => <option key={b} value={b}>{b}</option>)}
                      </select>
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                    <input type="checkbox" checked={!!p.is_senior_citizen} onChange={(e) => updatePax(idx, 'is_senior_citizen', e.target.checked)} className="rounded text-rail-700" />
                    Senior Citizen preference / concession eligibility (Women 58+, Men 60+ in demo)
                  </label>
                </div>
              ))}
            </div>
          </div>

          <RC.DemoDisclaimer />
        </div>

        {/* Sticky Booking Summary */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-rail-800 px-5 py-4 text-white">
              <div className="text-[11px] font-bold uppercase tracking-wider text-saffron-300">Booking Summary</div>
              <div className="font-display font-bold text-base mt-0.5">{train.train_number} — {train.train_name}</div>
            </div>
            <div className="p-5 space-y-4 text-sm">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <div className="font-bold text-rail-900">{from || train.source_code} → {to || train.dest_code}</div>
                  <div className="text-xs text-slate-500">{RC.formatDateDisplay(date)}</div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-slate-900">{classCode}</div>
                  <div className="text-xs text-slate-500">{quota} Quota</div>
                </div>
              </div>

              {clsInfo && clsInfo.availability && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Current Status</span>
                  <RC.AvailabilityBadge status={clsInfo.availability.status} label={clsInfo.availability.label} compact />
                </div>
              )}

              {fare && (
                <div className="space-y-2 pt-2 border-t border-slate-100 text-xs">
                  <div className="flex justify-between"><span className="text-slate-600">Base Fare ({fare.num_passengers} × {RC.formatINR(fare.base_fare_unit)})</span><span className="font-semibold">{RC.formatINR(fare.base_fare_total)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-600">Reservation Charges</span><span className="font-semibold">{RC.formatINR(fare.reservation_charge_total)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-600">Superfast Charges</span><span className="font-semibold">{RC.formatINR(fare.superfast_charge_total)}</span></div>
                  {fare.quota_charge_total > 0 && (
                    <div className="flex justify-between"><span className="text-slate-600">Tatkal Quota Charges</span><span className="font-semibold">{RC.formatINR(fare.quota_charge_total)}</span></div>
                  )}
                  <div className="flex justify-between"><span className="text-slate-600">GST / Taxes ({fare.gst_percent}%)</span><span className="font-semibold">{RC.formatINR(fare.tax_amount)}</span></div>
                  {fare.discount_amount > 0 && (
                    <div className="flex justify-between text-emerald-700"><span>Senior Citizen Demo Discount</span><span className="font-semibold">- {RC.formatINR(fare.discount_amount)}</span></div>
                  )}
                  <div className="pt-3 mt-2 border-t border-slate-200 flex justify-between items-center text-base font-display font-extrabold text-rail-900">
                    <span>Total Payable</span>
                    <span>{RC.formatINR(fare.total_amount)}</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-saffron-600 to-saffron-500 hover:from-saffron-700 hover:to-saffron-600 disabled:opacity-60 text-white font-display font-bold text-sm shadow-lg shadow-saffron-500/25 transition"
              >
                {submitting ? 'Creating Booking...' : 'Confirm Booking & Pay'}
              </button>
              {!user && (
                <p className="text-[11px] text-center text-slate-500">You will be prompted to sign in before completing payment.</p>
              )}
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
};

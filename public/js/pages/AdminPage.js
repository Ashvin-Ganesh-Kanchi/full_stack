// Admin Dashboard: Analytics, Trains CRUD, Stations CRUD, Fares & Availability, Bookings & Cancellations
window.RC = window.RC || {};

RC.AdminPage = () => {
  const toast = RC.useToast();
  const [tab, setTab] = React.useState('analytics');
  const [analytics, setAnalytics] = React.useState(null);
  const [trains, setTrains] = React.useState([]);
  const [stations, setStations] = React.useState([]);
  const [bookings, setBookings] = React.useState([]);
  const [cancellations, setCancellations] = React.useState([]);
  const [pnrFilter, setPnrFilter] = React.useState('');
  const [loading, setLoading] = React.useState(true);

  // Forms / Modals
  const [newTrain, setNewTrain] = React.useState({
    train_number: '', train_name: '', train_type: 'Superfast',
    source_code: 'MAS', dest_code: 'SBC', departure_time: '08:00', arrival_time: '13:30',
    duration_minutes: 330, distance_km: 362, running_days: 'Mon,Tue,Wed,Thu,Fri,Sat,Sun',
  });
  const [newStation, setNewStation] = React.useState({
    station_code: '', station_name: '', city: '', state: '', zone: 'SR', platforms: 6,
  });
  const [fareEdit, setFareEdit] = React.useState(null); // { train_id, train_name, class_code, base_fare, available_seats, journey_date }

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [an, tr, st, bk, cn] = await Promise.all([
        RC.api.adminAnalytics(),
        RC.api.adminTrains(),
        RC.api.stations(),
        RC.api.adminBookings(pnrFilter),
        RC.api.adminCancellations(),
      ]);
      setAnalytics(an);
      setTrains(tr.trains || []);
      setStations(st.stations || []);
      setBookings(bk.bookings || []);
      setCancellations(cn.cancellations || []);
    } catch (err) {
      toast.error(RC.errMsg(err, 'Failed to load admin data.'));
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => { refreshAll(); }, []);

  const addTrain = async (e) => {
    e.preventDefault();
    try {
      await RC.api.adminCreateTrain(newTrain);
      toast.success('Train added successfully!');
      setNewTrain({ ...newTrain, train_number: '', train_name: '' });
      refreshAll();
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const deleteTrain = async (id) => {
    if (!window.confirm('Delete this train and its routes?')) return;
    try {
      await RC.api.adminDeleteTrain(id);
      toast.success('Train deleted.');
      refreshAll();
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const addStation = async (e) => {
    e.preventDefault();
    try {
      await RC.api.adminCreateStation(newStation);
      toast.success('Station added!');
      setNewStation({ station_code: '', station_name: '', city: '', state: '', zone: 'SR', platforms: 6 });
      refreshAll();
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const deleteStation = async (id) => {
    if (!window.confirm('Delete this station?')) return;
    try {
      await RC.api.adminDeleteStation(id);
      toast.success('Station deleted.');
      refreshAll();
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const saveFare = async (e) => {
    e.preventDefault();
    if (!fareEdit) return;
    try {
      await RC.api.adminUpdateFare(fareEdit.train_id, fareEdit.class_code, {
        base_fare: fareEdit.base_fare,
        available_seats: fareEdit.available_seats,
        journey_date: fareEdit.journey_date,
      });
      toast.success(`Updated ${fareEdit.class_code} fare & availability!`);
      setFareEdit(null);
      refreshAll();
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const searchBookings = async () => {
    const res = await RC.api.adminBookings(pnrFilter);
    setBookings(res.bookings || []);
  };

  const updateCanStatus = async (id, status) => {
    try {
      await RC.api.adminUpdateCancellation(id, { status, admin_remarks: `Marked ${status} by admin` });
      toast.success('Cancellation updated.');
      refreshAll();
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const tabs = [
    { id: 'analytics', label: 'Analytics' },
    { id: 'trains', label: `Trains (${trains.length})` },
    { id: 'stations', label: `Stations (${stations.length})` },
    { id: 'fares', label: 'Fares & Seats' },
    { id: 'bookings', label: `Bookings (${bookings.length})` },
    { id: 'cancellations', label: `Cancellations (${cancellations.length})` },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-saffron-600">Operations Panel</span>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-rail-900">RailConnect Admin Dashboard</h1>
        </div>
        <button onClick={refreshAll} className="px-4 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50">
          ↻ Refresh Data
        </button>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition ${tab === t.id ? 'bg-rail-800 text-white border-rail-800' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !analytics ? <RC.Spinner /> : (
        <>
          {/* ANALYTICS TAB */}
          {tab === 'analytics' && analytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Registered Users', value: analytics.summary.total_users, color: 'bg-rail-700' },
                  { label: 'Active Trains', value: analytics.summary.total_trains, color: 'bg-sky-600' },
                  { label: 'Total Bookings', value: analytics.summary.total_bookings, color: 'bg-emerald-600' },
                  { label: 'Demo Revenue', value: RC.formatINR(analytics.summary.total_revenue), color: 'bg-saffron-600' },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <div className={`w-10 h-1.5 rounded-full ${kpi.color} mb-3`} />
                    <div className="text-xs font-semibold text-slate-500">{kpi.label}</div>
                    <div className="font-display font-extrabold text-2xl sm:text-3xl text-rail-900 mt-1">{kpi.value}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <h3 className="font-display font-bold text-base text-rail-900 mb-4">Most Popular Routes</h3>
                  <div className="space-y-3">
                    {(analytics.top_routes || []).map((r) => {
                      const max = Math.max(1, ...(analytics.top_routes || []).map((x) => x.bookings));
                      const pct = Math.round((r.bookings / max) * 100);
                      return (
                        <div key={r.route}>
                          <div className="flex justify-between text-xs font-semibold mb-1"><span>{r.route}</span><span>{r.bookings} bookings</span></div>
                          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-rail-700 to-saffron-500 rounded-full" style={{ width: `${pct}%` }} /></div>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-slate-200 p-6">
                  <h3 className="font-display font-bold text-base text-rail-900 mb-4">Monthly Booking Statistics</h3>
                  <div className="space-y-3">
                    {(analytics.monthly_stats || []).map((m) => (
                      <div key={m.month} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm">
                        <span className="font-mono font-bold text-rail-800">{m.month}</span>
                        <span className="text-slate-600">{m.bookings} bookings</span>
                        <span className="font-bold text-emerald-700">{RC.formatINR(m.revenue)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TRAINS TAB */}
          {tab === 'trains' && (
            <div className="space-y-6">
              <form onSubmit={addTrain} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-2 md:grid-cols-5 gap-3">
                <h3 className="col-span-full font-display font-bold text-base text-rail-900">Add New Train</h3>
                <input required placeholder="Train No." value={newTrain.train_number} onChange={(e) => setNewTrain({ ...newTrain, train_number: e.target.value })} className="border rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="Train Name" value={newTrain.train_name} onChange={(e) => setNewTrain({ ...newTrain, train_name: e.target.value })} className="border rounded-lg px-3 py-2 text-xs md:col-span-2" />
                <select value={newTrain.train_type} onChange={(e) => setNewTrain({ ...newTrain, train_type: e.target.value })} className="border rounded-lg px-3 py-2 text-xs bg-white">{RC.TRAIN_TYPES.map((tp) => <option key={tp}>{tp}</option>)}</select>
                <input placeholder="From Code (MAS)" value={newTrain.source_code} onChange={(e) => setNewTrain({ ...newTrain, source_code: e.target.value.toUpperCase() })} className="border rounded-lg px-3 py-2 text-xs" />
                <input placeholder="To Code (SBC)" value={newTrain.dest_code} onChange={(e) => setNewTrain({ ...newTrain, dest_code: e.target.value.toUpperCase() })} className="border rounded-lg px-3 py-2 text-xs" />
                <input placeholder="Dep HH:MM" value={newTrain.departure_time} onChange={(e) => setNewTrain({ ...newTrain, departure_time: e.target.value })} className="border rounded-lg px-3 py-2 text-xs" />
                <input placeholder="Arr HH:MM" value={newTrain.arrival_time} onChange={(e) => setNewTrain({ ...newTrain, arrival_time: e.target.value })} className="border rounded-lg px-3 py-2 text-xs" />
                <input type="number" placeholder="Duration min" value={newTrain.duration_minutes} onChange={(e) => setNewTrain({ ...newTrain, duration_minutes: e.target.value })} className="border rounded-lg px-3 py-2 text-xs" />
                <input type="number" placeholder="Distance km" value={newTrain.distance_km} onChange={(e) => setNewTrain({ ...newTrain, distance_km: e.target.value })} className="border rounded-lg px-3 py-2 text-xs" />
                <button type="submit" className="col-span-2 md:col-span-1 bg-rail-700 hover:bg-rail-800 text-white rounded-lg py-2 text-xs font-bold">+ Add Train</button>
              </form>

              <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr><th className="px-4 py-3">Number / Name</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Route</th><th className="px-4 py-3">Timings</th><th className="px-4 py-3 text-right">Actions</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trains.map((t) => (
                      <tr key={t.train_id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-rail-900">{t.train_number} — {t.train_name}</td>
                        <td className="px-4 py-3 text-xs">{t.train_type}</td>
                        <td className="px-4 py-3 text-xs font-bold">{t.source_code} → {t.dest_code}</td>
                        <td className="px-4 py-3 text-xs">{t.departure_time} – {t.arrival_time}</td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <ReactRouterDOM.Link to={`/trains/${t.train_number}`} className="text-xs font-semibold text-rail-700 hover:underline">Route</ReactRouterDOM.Link>
                          <button onClick={() => deleteTrain(t.train_id)} className="text-xs font-semibold text-red-600 hover:underline">Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STATIONS TAB */}
          {tab === 'stations' && (
            <div className="space-y-6">
              <form onSubmit={addStation} className="bg-white rounded-2xl border border-slate-200 p-5 grid grid-cols-2 md:grid-cols-6 gap-3">
                <h3 className="col-span-full font-display font-bold text-base text-rail-900">Add Station</h3>
                <input required placeholder="Code (e.g. MDU)" value={newStation.station_code} onChange={(e) => setNewStation({ ...newStation, station_code: e.target.value.toUpperCase() })} className="border rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="Station Name" value={newStation.station_name} onChange={(e) => setNewStation({ ...newStation, station_name: e.target.value })} className="border rounded-lg px-3 py-2 text-xs md:col-span-2" />
                <input required placeholder="City" value={newStation.city} onChange={(e) => setNewStation({ ...newStation, city: e.target.value })} className="border rounded-lg px-3 py-2 text-xs" />
                <input required placeholder="State" value={newStation.state} onChange={(e) => setNewStation({ ...newStation, state: e.target.value })} className="border rounded-lg px-3 py-2 text-xs" />
                <button type="submit" className="bg-rail-700 text-white rounded-lg py-2 text-xs font-bold">+ Add</button>
              </form>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">City / State</th><th className="px-4 py-3">Zone</th><th className="px-4 py-3 text-right">Action</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stations.map((s) => (
                      <tr key={s.station_id} className="hover:bg-slate-50">
                        <td className="px-4 py-2.5 font-mono font-bold text-rail-800">{s.station_code}</td>
                        <td className="px-4 py-2.5">{s.station_name}</td>
                        <td className="px-4 py-2.5 text-xs text-slate-600">{s.city}, {s.state}</td>
                        <td className="px-4 py-2.5 text-xs">{s.zone}</td>
                        <td className="px-4 py-2.5 text-right"><button onClick={() => deleteStation(s.station_id)} className="text-xs text-red-600 font-semibold hover:underline">Remove</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* FARES TAB */}
          {tab === 'fares' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <h3 className="font-display font-bold text-base text-rail-900">Class-wise Fare & Availability Manager</h3>
              <div className="space-y-4">
                {trains.map((t) => (
                  <div key={t.train_id} className="border border-slate-200 rounded-xl p-4">
                    <div className="font-display font-bold text-sm text-rail-900 mb-2">{t.train_number} — {t.train_name} ({t.source_code}→{t.dest_code})</div>
                    <div className="flex flex-wrap gap-2">
                      {(t.classes || []).map((c) => (
                        <button
                          key={c.class_code}
                          onClick={() => setFareEdit({ train_id: t.train_id, train_name: t.train_name, class_code: c.class_code, base_fare: c.base_fare, available_seats: 50, journey_date: RC.tomorrowISO() })}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-rail-50 text-xs font-semibold flex items-center gap-2"
                        >
                          <span className="font-bold text-rail-800">{c.class_code}</span>
                          <span>{RC.formatINR(c.base_fare)}</span>
                          <RC.Icons.Edit className="w-3.5 h-3.5 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BOOKINGS TAB */}
          {tab === 'bookings' && (
            <div className="space-y-4">
              <div className="flex gap-2 max-w-md">
                <input value={pnrFilter} onChange={(e) => setPnrFilter(e.target.value)} placeholder="Search by PNR number..." className="flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-sm" />
                <button onClick={searchBookings} className="px-4 py-2 rounded-xl bg-rail-700 text-white text-xs font-bold">Search</button>
              </div>
              <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                    <tr><th className="px-4 py-3">PNR</th><th className="px-4 py-3">Train</th><th className="px-4 py-3">Route / Date</th><th className="px-4 py-3">Fare</th><th className="px-4 py-3">Payment</th><th className="px-4 py-3">Status</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {bookings.map((b) => (
                      <tr key={b.booking_id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono font-bold text-rail-800">{b.pnr_number}</td>
                        <td className="px-4 py-3 text-xs">{b.train_number} {b.train_name}</td>
                        <td className="px-4 py-3 text-xs">{b.from_code}→{b.to_code} • {b.journey_date}</td>
                        <td className="px-4 py-3 font-bold">{RC.formatINR(b.total_amount)}</td>
                        <td className="px-4 py-3 text-xs font-semibold">{b.payment_status}</td>
                        <td className="px-4 py-3"><RC.BookingStatusBadge status={b.booking_status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CANCELLATIONS TAB */}
          {tab === 'cancellations' && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600">
                  <tr><th className="px-4 py-3">PNR</th><th className="px-4 py-3">Reason</th><th className="px-4 py-3">Charge</th><th className="px-4 py-3">Refund</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Update</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cancellations.length === 0 ? (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-sm">No cancellation records yet.</td></tr>
                  ) : cancellations.map((c) => (
                    <tr key={c.cancellation_id}>
                      <td className="px-4 py-3 font-mono font-bold text-rail-800">{c.pnr_number || c.booking_id}</td>
                      <td className="px-4 py-3 text-xs">{c.reason}</td>
                      <td className="px-4 py-3 text-xs">{RC.formatINR(c.cancellation_charge)}</td>
                      <td className="px-4 py-3 text-xs font-bold text-emerald-700">{RC.formatINR(c.refund_amount)}</td>
                      <td className="px-4 py-3 text-xs font-bold">{c.status}</td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button onClick={() => updateCanStatus(c.cancellation_id, 'APPROVED')} className="text-xs font-semibold text-emerald-700 hover:underline">Approve</button>
                        <button onClick={() => updateCanStatus(c.cancellation_id, 'PROCESSED')} className="text-xs font-semibold text-rail-700 hover:underline">Mark Processed</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* Fare Edit Modal */}
      <RC.Modal open={!!fareEdit} title={fareEdit ? `Edit ${fareEdit.class_code} — ${fareEdit.train_name}` : ''} onClose={() => setFareEdit(null)}>
        {fareEdit && (
          <form onSubmit={saveFare} className="space-y-4">
            <div><label className="block text-xs font-bold text-slate-500 mb-1">Base Fare (INR)</label><input type="number" required value={fareEdit.base_fare} onChange={(e) => setFareEdit({ ...fareEdit, base_fare: e.target.value })} className="w-full border rounded-xl px-3.5 py-2.5 text-sm" /></div>
            <div><label className="block text-xs font-bold text-slate-500 mb-1">Journey Date (for seat override)</label><input type="date" value={fareEdit.journey_date} onChange={(e) => setFareEdit({ ...fareEdit, journey_date: e.target.value })} className="w-full border rounded-xl px-3.5 py-2.5 text-sm" /></div>
            <div><label className="block text-xs font-bold text-slate-500 mb-1">Set Available Seats</label><input type="number" min="0" value={fareEdit.available_seats} onChange={(e) => setFareEdit({ ...fareEdit, available_seats: e.target.value })} className="w-full border rounded-xl px-3.5 py-2.5 text-sm" /></div>
            <div className="flex justify-end gap-2"><button type="button" onClick={() => setFareEdit(null)} className="px-4 py-2 rounded-xl border text-sm">Cancel</button><button type="submit" className="px-4 py-2 rounded-xl bg-rail-700 text-white text-sm font-bold">Save Changes</button></div>
          </form>
        )}
      </RC.Modal>
    </div>
  );
};

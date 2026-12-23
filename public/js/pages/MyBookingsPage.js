// My Bookings Dashboard: Upcoming, Completed, Cancelled, History + Cancel Modal
window.RC = window.RC || {};

RC.MyBookingsPage = () => {
  const { user } = RC.useAuth();
  const toast = RC.useToast();
  const [bookings, setBookings] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const [tab, setTab] = React.useState('UPCOMING');
  const [cancelTarget, setCancelTarget] = React.useState(null);
  const [reason, setReason] = React.useState('Change of travel plans');
  const [cancelling, setCancelling] = React.useState(false);

  const load = () => {
    setLoading(true);
    RC.api.myBookings()
      .then((res) => setBookings(res.bookings || []))
      .catch((err) => toast.error(RC.errMsg(err)))
      .finally(() => setLoading(false));
  };

  React.useEffect(() => { if (user) load(); }, [user]);

  const handleCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await RC.api.cancelBooking(cancelTarget.booking_id, reason);
      toast.success(res.message || 'Booking cancelled.');
      setCancelTarget(null);
      load();
    } catch (err) {
      toast.error(RC.errMsg(err));
    } finally {
      setCancelling(false);
    }
  };

  const tabs = [
    { id: 'UPCOMING', label: 'Upcoming Journeys' },
    { id: 'COMPLETED', label: 'Completed' },
    { id: 'CANCELLED', label: 'Cancelled' },
    { id: 'ALL', label: 'All History' },
  ];

  const list = tab === 'ALL' ? bookings : bookings.filter((b) => b.display_group === tab);

  if (loading) return <div className="max-w-6xl mx-auto px-4 py-12"><RC.Spinner /></div>;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl sm:text-3xl text-rail-900">My Bookings</h1>
          <p className="text-sm text-slate-500">Manage upcoming trips, download PDF e-tickets, or cancel eligible demo bookings.</p>
        </div>
        <ReactRouterDOM.Link to="/search" className="px-4 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white text-sm font-bold shadow-sm">
          + Book New Ticket
        </ReactRouterDOM.Link>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => {
          const count = t.id === 'ALL' ? bookings.length : bookings.filter((b) => b.display_group === t.id).length;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition ${tab === t.id ? 'bg-rail-700 text-white border-rail-700' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
            >
              {t.label} ({count})
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <RC.EmptyState
          title="No bookings in this category"
          desc="Search for a train and book your first demonstration ticket in seconds!"
          action={<ReactRouterDOM.Link to="/search" className="px-4 py-2 rounded-lg bg-rail-700 text-white text-sm font-bold">Search Trains</ReactRouterDOM.Link>}
        />
      ) : (
        <div className="space-y-4">
          {list.map((b) => (
            <div key={b.booking_id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:border-rail-300 transition">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
                <div className="flex items-center gap-3 flex-wrap">
                  <span className="font-mono font-extrabold text-sm px-2.5 py-1 rounded-lg bg-rail-50 text-rail-800 border border-rail-200">
                    PNR: {b.pnr_number}
                  </span>
                  <span className="font-display font-bold text-base text-slate-900">{b.train_number} — {b.train_name}</span>
                </div>
                <RC.BookingStatusBadge status={b.booking_status} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-4 text-sm items-center">
                <div className="md:col-span-4">
                  <div className="font-display font-bold text-lg text-rail-900">{b.from_code} → {b.to_code}</div>
                  <div className="text-xs text-slate-500">{RC.formatDateDisplay(b.journey_date)} • {b.class_code} / {b.quota}</div>
                </div>
                <div className="md:col-span-4 text-xs text-slate-600">
                  <strong>{b.num_passengers} Passenger{b.num_passengers > 1 ? 's' : ''}:</strong>{' '}
                  {b.passengers.map((p) => `${p.name} (${p.current_status})`).join(', ')}
                </div>
                <div className="md:col-span-4 md:text-right">
                  <div className="font-display font-extrabold text-lg text-rail-900">{RC.formatINR(b.total_amount)}</div>
                  <div className="text-xs text-slate-500">Payment: {b.payment_status}</div>
                </div>
              </div>

              {b.cancellation && (
                <div className="mb-3 rounded-xl bg-red-50 border border-red-100 px-3.5 py-2.5 text-xs text-red-800 flex flex-wrap gap-x-5 gap-y-1">
                  <span><strong>Cancelled:</strong> {b.cancellation.reason}</span>
                  <span><strong>Charge:</strong> {RC.formatINR(b.cancellation.cancellation_charge)}</span>
                  <span><strong>Refund:</strong> {RC.formatINR(b.cancellation.refund_amount)} ({b.cancellation.status})</span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 justify-end">
                <ReactRouterDOM.Link to={`/ticket/${b.booking_id}`} className="px-3.5 py-1.5 rounded-lg bg-rail-50 hover:bg-rail-100 text-rail-700 text-xs font-bold">
                  View Ticket
                </ReactRouterDOM.Link>
                <button onClick={() => RC.api.downloadTicketPdf(b.booking_id, b.pnr_number)} className="px-3.5 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold">
                  Download PDF
                </button>
                {b.booking_status === 'PENDING_PAYMENT' && (
                  <ReactRouterDOM.Link to={`/payment/${b.booking_id}`} className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold">
                    Complete Payment
                  </ReactRouterDOM.Link>
                )}
                {b.display_group === 'UPCOMING' && b.booking_status !== 'CANCELLED' && (
                  <button onClick={() => setCancelTarget(b)} className="px-3.5 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold">
                    Cancel Booking
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Cancel Modal */}
      <RC.Modal open={!!cancelTarget} title="Cancel Demo Booking" onClose={() => setCancelTarget(null)}>
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              Cancel PNR <strong className="font-mono text-rail-900">{cancelTarget.pnr_number}</strong> ({cancelTarget.train_name}) on {RC.formatDateDisplay(cancelTarget.journey_date)}?
              Seats will be released back to inventory immediately.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Reason for cancellation</label>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setCancelTarget(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600">Keep Ticket</button>
              <button onClick={handleCancel} disabled={cancelling} className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold">
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        )}
      </RC.Modal>
    </div>
  );
};

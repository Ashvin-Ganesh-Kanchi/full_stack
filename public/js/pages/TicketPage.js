// Electronic Ticket Confirmation Page (PDF Download, Print, Email, Simulated PNR Notice)
window.RC = window.RC || {};

RC.TicketPage = () => {
  const { bookingId } = ReactRouterDOM.useParams();
  const toast = RC.useToast();
  const { user } = RC.useAuth();
  const [booking, setBooking] = React.useState(null);
  const [loading, setLoading] = React.useState(true);
  const [emailing, setEmailing] = React.useState(false);

  React.useEffect(() => {
    RC.api.getBooking(bookingId)
      .then((res) => setBooking(res.booking))
      .catch((err) => toast.error(RC.errMsg(err, 'Could not load ticket.')))
      .finally(() => setLoading(false));
  }, [bookingId]);

  const handleDownloadPdf = async () => {
    try {
      await RC.api.downloadTicketPdf(booking.booking_id, booking.pnr_number);
      toast.success('E-Ticket PDF downloaded!');
    } catch (err) {
      toast.error('Failed to download PDF ticket.');
    }
  };

  const handleEmail = async () => {
    setEmailing(true);
    try {
      const res = await RC.api.emailTicket(booking.booking_id, user?.email);
      toast.success(res.message || 'Ticket email dispatched!');
    } catch (err) {
      toast.error(RC.errMsg(err));
    } finally {
      setEmailing(false);
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-12"><RC.Spinner label="Loading your electronic ticket..." /></div>;
  if (!booking) return <div className="max-w-4xl mx-auto px-4 py-12"><RC.EmptyState title="Ticket not found" /></div>;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5 animate-fade-up">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 text-emerald-700 font-display font-bold text-lg">
          <RC.Icons.CheckCircle className="w-6 h-6" />
          Electronic Reservation Slip
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleDownloadPdf} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rail-700 hover:bg-rail-800 text-white text-xs font-bold shadow-sm transition">
            <RC.Icons.Download className="w-4 h-4" /> Download PDF
          </button>
          <button onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold transition">
            <RC.Icons.Printer className="w-4 h-4" /> Print Ticket
          </button>
          <button onClick={handleEmail} disabled={emailing} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-saffron-50 hover:bg-saffron-100 border border-saffron-200 text-saffron-700 text-xs font-bold transition">
            <RC.Icons.Mail className="w-4 h-4" /> {emailing ? 'Sending...' : 'Email Ticket'}
          </button>
          <ReactRouterDOM.Link to="/my-bookings" className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-bold hover:bg-slate-50">
            My Bookings
          </ReactRouterDOM.Link>
        </div>
      </div>

      {/* Printable E-Ticket Card */}
      <div className="print-ticket-card bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="hero-bg p-6 sm:p-7 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b-4 border-saffron-500">
          <div>
            <div className="font-display font-extrabold text-2xl">RailConnect <span className="text-saffron-400">India</span></div>
            <div className="text-xs text-blue-100 mt-0.5">Electronic Reservation Slip (ERS) • Demonstration Ticket</div>
          </div>
          <div className="sm:text-right">
            <div className="text-[11px] uppercase tracking-widest text-blue-200 font-bold">Simulated PNR Number</div>
            <div className="font-mono font-extrabold text-3xl tracking-wider text-white">{booking.pnr_number}</div>
            <div className="text-xs text-blue-200">Booking Ref: <strong>{booking.booking_ref}</strong></div>
          </div>
        </div>

        <div className="p-6 sm:p-7 space-y-6">
          <RC.DemoDisclaimer text="SIMULATED PNR: This ticket and PNR number are generated strictly for demonstration on RailConnect India and are NOT valid for actual Indian Railways travel." />

          {/* Journey Block */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 bg-slate-50 rounded-2xl p-5 border border-slate-200">
            <div>
              <div className="text-[11px] uppercase font-bold text-slate-400">Boarding Station</div>
              <div className="font-display font-extrabold text-xl text-rail-900 mt-0.5">{booking.from_code}</div>
              <div className="text-sm font-medium text-slate-700">{booking.from_name}</div>
              <div className="text-xs text-slate-500 mt-1">Departure: <strong>{booking.departure_time}</strong></div>
            </div>
            <div className="flex flex-col items-center justify-center text-center">
              <div className="font-display font-bold text-xs text-rail-700 px-3 py-1 rounded-full bg-rail-100 mb-2">{booking.train_number} • {booking.train_name}</div>
              <div className="text-xs font-semibold text-slate-600">{RC.formatDateDisplay(booking.journey_date)}</div>
              <div className="text-xs text-slate-500 mt-1">Class: <strong>{booking.class_code}</strong> • Quota: <strong>{booking.quota}</strong></div>
              <div className="mt-2"><RC.BookingStatusBadge status={booking.booking_status} /></div>
            </div>
            <div className="md:text-right">
              <div className="text-[11px] uppercase font-bold text-slate-400">Destination Station</div>
              <div className="font-display font-extrabold text-xl text-rail-900 mt-0.5">{booking.to_code}</div>
              <div className="text-sm font-medium text-slate-700">{booking.to_name}</div>
              <div className="text-xs text-slate-500 mt-1">Arrival: <strong>{booking.arrival_time}</strong></div>
            </div>
          </div>

          {/* Passengers */}
          <div>
            <h3 className="font-display font-bold text-sm uppercase tracking-wider text-rail-800 mb-3">Passenger Details</h3>
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-100 text-xs uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5">#</th>
                    <th className="px-4 py-2.5">Name</th>
                    <th className="px-4 py-2.5">Age / Gender</th>
                    <th className="px-4 py-2.5">Berth Preference</th>
                    <th className="px-4 py-2.5">Coach / Berth</th>
                    <th className="px-4 py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {booking.passengers.map((p, idx) => (
                    <tr key={p.passenger_id || idx}>
                      <td className="px-4 py-2.5 text-slate-500">{idx + 1}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{p.age} / {p.gender}</td>
                      <td className="px-4 py-2.5 text-slate-600">{p.berth_preference}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-rail-800">{p.assigned_coach || '-'} / {p.assigned_berth || '-'}</td>
                      <td className="px-4 py-2.5 font-bold text-emerald-700">{p.current_status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fare + Chart Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-100">
            <div className="text-xs text-slate-600 space-y-1.5">
              <div><strong>Chart Status:</strong> {booking.chart_status}</div>
              <div><strong>Payment Status:</strong> {booking.payment_status}</div>
              <div><strong>Booked On:</strong> {(booking.created_at || '').slice(0, 19).replace('T', ' ')}</div>
            </div>
            <div className="bg-rail-50/70 rounded-xl p-4 border border-rail-100 text-xs space-y-1.5">
              <div className="flex justify-between"><span>Base Fare</span><span>{RC.formatINR(booking.base_fare_total)}</span></div>
              <div className="flex justify-between"><span>Reservation + Superfast</span><span>{RC.formatINR(booking.reservation_charge_total + booking.superfast_charge_total)}</span></div>
              {booking.quota_charge_total > 0 && <div className="flex justify-between"><span>Quota Charges</span><span>{RC.formatINR(booking.quota_charge_total)}</span></div>}
              <div className="flex justify-between"><span>Taxes (GST)</span><span>{RC.formatINR(booking.tax_amount)}</span></div>
              {booking.discount_amount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>- {RC.formatINR(booking.discount_amount)}</span></div>}
              <div className="flex justify-between pt-2 border-t border-rail-200 font-display font-extrabold text-base text-rail-900">
                <span>Total Fare</span>
                <span>{RC.formatINR(booking.total_amount)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Payment Gateway Page (Razorpay Test Mode OR Realistic Simulated Gateway)
window.RC = window.RC || {};

const PAYMENT_METHODS = [
  { id: 'UPI', label: 'UPI (GPay / PhonePe / Paytm)', hint: 'Instant zero-fee simulated UPI checkout' },
  { id: 'Credit Card', label: 'Credit Card', hint: 'Visa, Mastercard, RuPay' },
  { id: 'Debit Card', label: 'Debit Card', hint: 'All major Indian banks' },
  { id: 'Net Banking', label: 'Net Banking', hint: 'SBI, HDFC, ICICI, Axis & more' },
  { id: 'Wallet', label: 'Mobile Wallets', hint: 'Paytm, Amazon Pay, Mobikwik' },
];

RC.PaymentPage = () => {
  const { bookingId } = ReactRouterDOM.useParams();
  const history = ReactRouterDOM.useHistory();
  const toast = RC.useToast();
  const { user } = RC.useAuth();

  const [booking, setBooking] = React.useState(null);
  const [order, setOrder] = React.useState(null);
  const [method, setMethod] = React.useState('UPI');
  const [upiId, setUpiId] = React.useState('traveller@okaxis');
  const [loading, setLoading] = React.useState(true);
  const [processing, setProcessing] = React.useState(false);
  const [errorMsg, setErrorMsg] = React.useState('');

  React.useEffect(() => {
    RC.api.createPaymentOrder({ booking_id: Number(bookingId), payment_method: 'UPI' })
      .then((res) => {
        setBooking(res.booking);
        setOrder(res.order);
      })
      .catch((err) => {
        if (err.response && err.response.data && err.response.data.already_paid) {
          history.replace(`/ticket/${bookingId}`);
          return;
        }
        setErrorMsg(RC.errMsg(err, 'Could not initialize payment order.'));
      })
      .finally(() => setLoading(false));
  }, [bookingId, history]);

  const loadRazorpayScript = () => new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

  const handlePaySuccess = async () => {
    if (!order) return;
    setProcessing(true);
    setErrorMsg('');

    // Live Razorpay test-mode flow if server returned razorpay gateway
    if (!order.is_simulated && order.key_id) {
      const ok = await loadRazorpayScript();
      if (!ok) {
        setProcessing(false);
        return setErrorMsg('Could not load Razorpay Checkout script.');
      }
      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount_paise,
        currency: order.currency,
        name: 'RailConnect India',
        description: `Demo Ticket PNR ${booking.pnr_number}`,
        order_id: order.order_id,
        prefill: { name: user?.full_name || '', email: user?.email || '', contact: user?.mobile || '' },
        handler: async (response) => {
          try {
            await RC.api.verifyPayment({
              order_id: response.razorpay_order_id,
              payment_id: response.razorpay_payment_id,
              signature: response.razorpay_signature,
              payment_method: method,
            });
            toast.success('Payment verified! Your e-ticket is confirmed.');
            history.push(`/ticket/${booking.booking_id}`);
          } catch (err) {
            setErrorMsg(RC.errMsg(err, 'Payment verification failed.'));
            setProcessing(false);
          }
        },
        modal: { ondismiss: () => setProcessing(false) },
        theme: { color: '#0b3b8c' },
      });
      rzp.open();
      return;
    }

    // Simulated Gateway flow
    try {
      await new Promise((r) => setTimeout(r, 900));
      const simPayId = 'sim_pay_' + Math.random().toString(36).slice(2, 12);
      const simSig = 'sim_sig_' + Math.random().toString(36).slice(2, 14);
      const res = await RC.api.verifyPayment({
        order_id: order.order_id,
        payment_id: simPayId,
        signature: simSig,
        payment_method: method,
      });
      toast.success(res.message || 'Payment confirmed!');
      history.push(`/ticket/${booking.booking_id}`);
    } catch (err) {
      setErrorMsg(RC.errMsg(err, 'Payment failed.'));
    } finally {
      setProcessing(false);
    }
  };

  const handleSimulateFailure = async () => {
    if (!order) return;
    setProcessing(true);
    try {
      const res = await RC.api.failPayment({
        order_id: order.order_id,
        reason: `Simulated ${method} decline (demo test).`,
      });
      setErrorMsg(res.message || 'Payment failed. No seats were deducted.');
      toast.error('Simulated payment failure recorded.');
      // Re-issue a fresh order so the user can retry cleanly
      const retry = await RC.api.createPaymentOrder({
        booking_id: Number(bookingId),
        idempotency_key: `retry_${bookingId}_${Date.now()}`,
        payment_method: method,
      });
      setOrder(retry.order);
    } catch (err) {
      toast.error(RC.errMsg(err));
    } finally {
      setProcessing(false);
    }
  };

  if (loading) return <div className="max-w-4xl mx-auto px-4 py-12"><RC.Spinner label="Preparing secure payment order..." /></div>;
  if (!booking) return <div className="max-w-4xl mx-auto px-4 py-12"><RC.EmptyState title="Unable to open checkout" desc={errorMsg} /></div>;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-up space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-rail-900">Complete Payment</h1>
          <p className="text-sm text-slate-500">Order ID: <code className="font-mono text-rail-700 font-semibold">{order?.order_id}</code></p>
        </div>
        <span className="px-3 py-1.5 rounded-full text-xs font-bold bg-saffron-50 text-saffron-700 border border-saffron-200">
          {order?.is_simulated ? 'Simulated Payment Gateway (Demo)' : 'Razorpay Test Mode'}
        </span>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium flex items-center gap-2">
          <RC.Icons.Alert className="w-5 h-5 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Methods Panel */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display font-bold text-base text-rail-900">Select Payment Method</h2>
          <div className="space-y-2.5">
            {PAYMENT_METHODS.map((m) => (
              <label
                key={m.id}
                className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition ${method === m.id ? 'border-rail-600 bg-rail-50/60 ring-1 ring-rail-500' : 'border-slate-200 hover:bg-slate-50'}`}
              >
                <input type="radio" name="paymethod" checked={method === m.id} onChange={() => setMethod(m.id)} className="mt-1 text-rail-700" />
                <div>
                  <div className="font-semibold text-sm text-slate-900">{m.label}</div>
                  <div className="text-xs text-slate-500">{m.hint}</div>
                </div>
              </label>
            ))}
          </div>

          {order?.is_simulated && method === 'UPI' && (
            <div className="pt-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Demo UPI ID</label>
              <input value={upiId} onChange={(e) => setUpiId(e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
            </div>
          )}

          {order?.is_simulated && (method === 'Credit Card' || method === 'Debit Card') && (
            <div className="pt-2 grid grid-cols-2 gap-3">
              <input placeholder="4242 •••• •••• 4242 (Demo)" className="col-span-2 border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
              <input placeholder="MM/YY (12/29)" className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
              <input placeholder="CVV (123)" className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
            </div>
          )}

          <div className="pt-3 flex flex-col sm:flex-row gap-3">
            <button
              onClick={handlePaySuccess}
              disabled={processing}
              className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-display font-bold text-sm shadow-md flex items-center justify-center gap-2 transition"
            >
              <RC.Icons.CreditCard className="w-4 h-4" />
              {processing ? 'Processing...' : `Pay ${RC.formatINR(booking.total_amount)}`}
            </button>
            {order?.is_simulated && (
              <button
                onClick={handleSimulateFailure}
                disabled={processing}
                className="px-4 py-3 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold transition"
              >
                Simulate Failure
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-400 text-center">No real money is charged. Server verifies signatures and updates seat availability atomically.</p>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
          <div className="bg-rail-800 px-5 py-4 text-white">
            <div className="text-[11px] uppercase tracking-wider text-blue-200 font-bold">Payment Summary</div>
            <div className="font-display font-extrabold text-2xl mt-1">{RC.formatINR(booking.total_amount)}</div>
          </div>
          <div className="p-5 text-sm space-y-2.5">
            <div className="flex justify-between"><span className="text-slate-500">Train</span><strong className="text-right">{booking.train_number} {booking.train_name}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Route</span><strong>{booking.from_code} → {booking.to_code}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Date</span><strong>{RC.formatDateDisplay(booking.journey_date)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Class / Quota</span><strong>{booking.class_code} / {booking.quota}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">Passengers</span><strong>{booking.num_passengers}</strong></div>
            <div className="flex justify-between border-t border-slate-100 pt-2"><span className="text-slate-500">Base + Charges</span><strong>{RC.formatINR(booking.base_fare_total + booking.reservation_charge_total + booking.superfast_charge_total + booking.quota_charge_total)}</strong></div>
            <div className="flex justify-between"><span className="text-slate-500">GST</span><strong>{RC.formatINR(booking.tax_amount)}</strong></div>
          </div>
        </aside>
      </div>
    </div>
  );
};

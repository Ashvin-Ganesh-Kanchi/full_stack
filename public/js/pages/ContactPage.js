// Contact Us, Support Inquiry Form & Interactive FAQs
window.RC = window.RC || {};

RC.ContactPage = () => {
  const toast = RC.useToast();
  const [faqs, setFaqs] = React.useState([]);
  const [openIdx, setOpenIdx] = React.useState(0);
  const [form, setForm] = React.useState({ name: '', email: '', mobile: '', subject: '', message: '' });
  const [sending, setSending] = React.useState(false);

  React.useEffect(() => {
    RC.api.faqs().then((r) => setFaqs(r.faqs || [])).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await RC.api.contact(form);
      toast.success(res.message);
      setForm({ name: '', email: '', mobile: '', subject: '', message: '' });
    } catch (err) {
      toast.error(RC.errMsg(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-10 animate-fade-up">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs font-bold uppercase tracking-widest text-saffron-600">Support Center</span>
        <h1 className="font-display font-extrabold text-3xl text-rail-900 mt-1">Contact RailConnect India</h1>
        <p className="text-sm text-slate-500 mt-2">Questions about demo bookings, Supabase configuration, or ticket refunds? Send us a message or browse the FAQs below.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-sm">
          <h2 className="font-display font-bold text-lg text-rail-900">Send a Support Message</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input required placeholder="Full Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
            <input type="email" required placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input placeholder="Mobile Number (optional)" value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
            <input required placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <textarea required rows={4} placeholder="Describe your query (min 10 characters)..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          <button type="submit" disabled={sending} className="px-6 py-2.5 rounded-xl bg-rail-700 hover:bg-rail-800 text-white font-display font-bold text-sm">
            {sending ? 'Submitting...' : 'Submit Message'}
          </button>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-rail-900 text-white rounded-2xl p-6 space-y-3">
            <h3 className="font-display font-bold text-lg">Demo Helpline</h3>
            <p className="text-sm text-blue-100 flex items-center gap-2"><RC.Icons.Phone className="w-4 h-4 text-saffron-400" /> 1800-000-0139 (Toll-free Demo)</p>
            <p className="text-sm text-blue-100 flex items-center gap-2"><RC.Icons.Mail className="w-4 h-4 text-saffron-400" /> support@railconnect.demo</p>
            <p className="text-xs text-blue-200/80 pt-2 border-t border-white/15">For official Indian Railways assistance in real life, dial <strong>139</strong> or visit IRCTC.</p>
          </div>
          <RC.DemoDisclaimer />
        </div>
      </div>

      {/* FAQs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm">
        <h2 className="font-display font-extrabold text-xl text-rail-900 mb-5">Frequently Asked Questions</h2>
        <div className="divide-y divide-slate-100">
          {faqs.map((f, idx) => (
            <div key={idx} className="py-3.5">
              <button onClick={() => setOpenIdx(openIdx === idx ? -1 : idx)} className="w-full text-left flex items-center justify-between gap-4 font-display font-bold text-sm text-slate-900 hover:text-rail-700">
                <span>{f.q}</span>
                <span className="text-saffron-600 text-lg shrink-0">{openIdx === idx ? '−' : '+'}</span>
              </button>
              {openIdx === idx && <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.a}</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// Authentication & Profile Pages: Login, Register, Forgot Password, Profile + Search History
window.RC = window.RC || {};

RC.LoginPage = () => {
  const { setSession } = RC.useAuth();
  const toast = RC.useToast();
  const history = ReactRouterDOM.useHistory();
  const location = ReactRouterDOM.useLocation();
  const next = RC.parseQuery(location.search).next || '/';

  const [identifier, setIdentifier] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [busy, setBusy] = React.useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await RC.api.login({ identifier, password });
      setSession(res.token, res.user);
      toast.success(`Welcome back, ${res.user.full_name}!`);
      history.replace(next);
    } catch (err) {
      toast.error(RC.errMsg(err, 'Login failed.'));
    } finally {
      setBusy(false);
    }
  };

  const quickFill = (em, pw) => { setIdentifier(em); setPassword(pw); };

  return (
    <div className="max-w-md mx-auto px-4 py-12 animate-fade-up">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="hero-bg px-7 py-6 text-white text-center border-b-4 border-saffron-500">
          <h1 className="font-display font-extrabold text-2xl">Sign In</h1>
          <p className="text-xs text-blue-100 mt-1">Access your bookings, PDF tickets & saved search history</p>
        </div>
        <form onSubmit={handleSubmit} className="p-7 space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">Email or Mobile Number</label>
            <input type="text" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="e.g. priya@railconnect.demo or 9876543210" className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-rail-500 focus:ring-2 focus:ring-rail-100 focus:outline-none" />
          </div>
          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Password</label>
              <ReactRouterDOM.Link to="/forgot-password" className="text-xs font-semibold text-rail-700 hover:underline">Forgot password?</ReactRouterDOM.Link>
            </div>
            <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter password" className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm focus:border-rail-500 focus:ring-2 focus:ring-rail-100 focus:outline-none" />
          </div>
          <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-rail-700 hover:bg-rail-800 disabled:opacity-60 text-white font-display font-bold text-sm shadow-md transition">
            {busy ? 'Signing in...' : 'Login to RailConnect'}
          </button>

          {/* Quick Demo Credentials */}
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 text-center">Demo Quick Fill</div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => quickFill('priya@railconnect.demo', 'User@123')} className="py-2 rounded-lg bg-rail-50 hover:bg-rail-100 text-rail-800 text-xs font-semibold">
                Demo Traveller
              </button>
              <button type="button" onClick={() => quickFill('admin@railconnect.demo', 'Admin@123')} className="py-2 rounded-lg bg-saffron-50 hover:bg-saffron-100 text-saffron-700 text-xs font-semibold">
                Demo Admin
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-slate-500 pt-2">
            New to RailConnect India? <ReactRouterDOM.Link to="/register" className="font-bold text-saffron-600 hover:underline">Create an account</ReactRouterDOM.Link>
          </p>
        </form>
      </div>
    </div>
  );
};

RC.RegisterPage = () => {
  const { setSession } = RC.useAuth();
  const toast = RC.useToast();
  const history = ReactRouterDOM.useHistory();
  const [form, setForm] = React.useState({
    full_name: '', email: '', mobile: '', dob: '', gender: 'Male', password: '', confirm_password: '',
  });
  const [busy, setBusy] = React.useState(false);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm_password) return toast.error('Passwords do not match.');
    if (!/^[6-9]\d{9}$/.test(form.mobile)) return toast.error('Enter a valid 10-digit Indian mobile number.');
    setBusy(true);
    try {
      const res = await RC.api.register(form);
      setSession(res.token, res.user);
      toast.success('Welcome to RailConnect India!');
      history.push('/');
    } catch (err) {
      toast.error(RC.errMsg(err, 'Registration failed.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-10 animate-fade-up">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
        <div className="hero-bg px-7 py-6 text-white text-center border-b-4 border-saffron-500">
          <h1 className="font-display font-extrabold text-2xl">Create Account</h1>
          <p className="text-xs text-blue-100 mt-1">Register once to book tickets faster across India</p>
        </div>
        <form onSubmit={handleSubmit} className="p-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Full Name *</label>
            <input required value={form.full_name} onChange={(e) => set('full_name', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Email Address *</label>
            <input type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Mobile Number *</label>
            <input required maxLength={10} value={form.mobile} onChange={(e) => set('mobile', e.target.value.replace(/\D/g, ''))} placeholder="10-digit mobile" className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Date of Birth</label>
            <input type="date" value={form.dob} onChange={(e) => set('dob', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Gender</label>
            <select value={form.gender} onChange={(e) => set('gender', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm bg-white">
              <option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Password *</label>
            <input type="password" required minLength={6} value={form.password} onChange={(e) => set('password', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500 mb-1">Confirm Password *</label>
            <input type="password" required minLength={6} value={form.confirm_password} onChange={(e) => set('confirm_password', e.target.value)} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
          </div>
          <div className="sm:col-span-2 pt-2">
            <button type="submit" disabled={busy} className="w-full py-3 rounded-xl bg-saffron-600 hover:bg-saffron-700 disabled:opacity-60 text-white font-display font-bold text-sm shadow-md">
              {busy ? 'Creating Account...' : 'Register'}
            </button>
          </div>
          <p className="sm:col-span-2 text-center text-xs text-slate-500">
            Already registered? <ReactRouterDOM.Link to="/login" className="font-bold text-rail-700 hover:underline">Sign In</ReactRouterDOM.Link>
          </p>
        </form>
      </div>
    </div>
  );
};

RC.ForgotPasswordPage = () => {
  const toast = RC.useToast();
  const history = ReactRouterDOM.useHistory();
  const [step, setStep] = React.useState(1);
  const [identifier, setIdentifier] = React.useState('');
  const [demoCode, setDemoCode] = React.useState('');
  const [code, setCode] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');

  const requestCode = async (e) => {
    e.preventDefault();
    try {
      const res = await RC.api.forgotPassword({ identifier });
      toast.info(res.message);
      if (res.demo_reset_code) setDemoCode(res.demo_reset_code);
      setStep(2);
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const submitReset = async (e) => {
    e.preventDefault();
    try {
      const res = await RC.api.resetPassword({ identifier, code, new_password: newPassword });
      toast.success(res.message);
      history.push('/login');
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-12">
      <div className="bg-white rounded-3xl border border-slate-200 shadow-xl p-7 space-y-4">
        <h1 className="font-display font-extrabold text-2xl text-rail-900">Reset Password</h1>
        {step === 1 ? (
          <form onSubmit={requestCode} className="space-y-4">
            <p className="text-xs text-slate-500">Enter your registered email or mobile number to generate a demo reset code.</p>
            <input required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="Email or mobile" className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
            <button type="submit" className="w-full py-3 rounded-xl bg-rail-700 text-white font-bold text-sm">Send Reset Code</button>
          </form>
        ) : (
          <form onSubmit={submitReset} className="space-y-4">
            {demoCode && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
                Demo Reset Code: <strong className="font-mono text-sm">{demoCode}</strong>
              </div>
            )}
            <input required value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter 6-character reset code" className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase" />
            <input type="password" required minLength={6} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (6+ chars)" className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" />
            <button type="submit" className="w-full py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm">Reset Password</button>
          </form>
        )}
      </div>
    </div>
  );
};

RC.ProfilePage = () => {
  const { user, refreshUser } = RC.useAuth();
  const toast = RC.useToast();
  const history = ReactRouterDOM.useHistory();
  const [form, setForm] = React.useState({
    full_name: user?.full_name || '', mobile: user?.mobile || '', dob: user?.dob || '', gender: user?.gender || 'Prefer not to say',
  });
  const [pw, setPw] = React.useState({ current_password: '', new_password: '' });
  const [searchHist, setSearchHist] = React.useState([]);

  React.useEffect(() => {
    RC.api.searchHistory().then((r) => setSearchHist(r.history || [])).catch(() => {});
  }, []);

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await RC.api.updateProfile(form);
      await refreshUser();
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  const changePw = async (e) => {
    e.preventDefault();
    try {
      const res = await RC.api.changePassword(pw);
      toast.success(res.message);
      setPw({ current_password: '', new_password: '' });
    } catch (err) {
      toast.error(RC.errMsg(err));
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-6 animate-fade-up">
      <div className="flex items-center gap-4">
        <div className="w-16 h-16 rounded-2xl bg-rail-700 text-white font-display font-extrabold text-2xl flex items-center justify-center shadow-md">
          {(user?.full_name || 'U')[0].toUpperCase()}
        </div>
        <div>
          <h1 className="font-display font-extrabold text-2xl text-rail-900">{user?.full_name}</h1>
          <p className="text-sm text-slate-500">{user?.email} • Role: <span className="uppercase font-bold text-saffron-600">{user?.role}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={saveProfile} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-rail-900">Edit Profile</h2>
          <div><label className="block text-xs font-bold text-slate-500 mb-1">Full Name</label><input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" /></div>
          <div><label className="block text-xs font-bold text-slate-500 mb-1">Mobile</label><input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-bold text-slate-500 mb-1">DOB</label><input type="date" value={form.dob || ''} onChange={(e) => setForm({ ...form, dob: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" /></div>
            <div><label className="block text-xs font-bold text-slate-500 mb-1">Gender</label><select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm bg-white"><option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option></select></div>
          </div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-rail-700 hover:bg-rail-800 text-white text-sm font-bold">Save Changes</button>
        </form>

        <form onSubmit={changePw} className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-rail-900">Change Password</h2>
          <div><label className="block text-xs font-bold text-slate-500 mb-1">Current Password</label><input type="password" required value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" /></div>
          <div><label className="block text-xs font-bold text-slate-500 mb-1">New Password</label><input type="password" required minLength={6} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} className="w-full border border-slate-200 rounded-xl px-3.5 py-2.5 text-sm" /></div>
          <button type="submit" className="px-5 py-2.5 rounded-xl bg-saffron-600 hover:bg-saffron-700 text-white text-sm font-bold">Update Password</button>
        </form>
      </div>

      {/* Recent Search History */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h2 className="font-display font-bold text-lg text-rail-900 mb-3">Recent Search History</h2>
        {searchHist.length === 0 ? (
          <p className="text-sm text-slate-500">No recent searches yet.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {searchHist.map((h) => (
              <button
                key={h.history_id}
                onClick={() => history.push(`/search?from=${h.from_code}&to=${h.to_code}&date=${h.journey_date}&class=${h.class_code}&quota=${h.quota}&passengers=${h.passengers}`)}
                className="text-left p-3.5 rounded-xl bg-slate-50 hover:bg-rail-50 border border-slate-200 transition"
              >
                <div className="font-display font-bold text-sm text-rail-900">{h.from_code} → {h.to_code}</div>
                <div className="text-xs text-slate-500 mt-0.5">{h.journey_date} • {h.class_code} • {h.quota}</div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

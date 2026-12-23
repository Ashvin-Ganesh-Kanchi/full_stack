// Application Shell: Responsive Navbar + Footer
window.RC = window.RC || {};

RC.Layout = ({ children }) => {
  const { user, logout, isAdmin } = RC.useAuth();
  const meta = RC.useMeta();
  const toast = RC.useToast();
  const location = ReactRouterDOM.useLocation();
  const history = ReactRouterDOM.useHistory();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [menuOpen, setMenuOpen] = React.useState(false);

  React.useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  const navItems = [
    { to: '/', label: 'Home' },
    { to: '/search', label: 'Search Trains' },
    { to: '/pnr', label: 'PNR Status' },
    { to: '/my-bookings', label: 'My Bookings' },
    { to: '/schedule', label: 'Train Schedule' },
    { to: '/contact', label: 'Contact Us' },
  ];

  const handleLogout = async () => {
    await logout();
    toast.info('You have been logged out.');
    history.push('/');
  };

  const isActive = (to) => (to === '/' ? location.pathname === '/' : location.pathname.startsWith(to));

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top subtle demo strip */}
      <div className="bg-rail-900 text-blue-100 text-[11px] py-1.5 px-4 text-center border-b border-rail-800 no-print">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="w-1.5 h-1.5 rounded-full bg-saffron-400" />
          Demonstration Platform — Simulated train schedules, fares & PNRs (Not official IRCTC).
          {meta && meta.database && (
            <span className="hidden md:inline-flex items-center ml-3 px-2 py-0.5 rounded-full bg-white/10 text-blue-100">
              DB: {meta.database.mode === 'supabase' ? 'Supabase PostgreSQL' : 'Local Demo SQLite'}
            </span>
          )}
        </span>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 bg-white/95 glass-nav border-b border-slate-200/80 shadow-sm no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <ReactRouterDOM.Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rail-700 to-rail-900 flex items-center justify-center shadow-md shadow-rail-700/20 relative overflow-hidden">
              <RC.Icons.Train className="w-5 h-5 text-white" />
              <span className="absolute bottom-0 left-0 right-0 h-1 bg-saffron-500" />
            </div>
            <div className="leading-tight">
              <div className="font-display font-extrabold text-lg text-rail-900 tracking-tight">
                Rail<span className="text-saffron-600">Connect</span>
              </div>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">India</div>
            </div>
          </ReactRouterDOM.Link>

          {/* Desktop Navigation */}
          <nav className="hidden xl:flex items-center gap-1">
            {navItems.map((item) => (
              <ReactRouterDOM.Link
                key={item.to}
                to={item.to}
                className={`px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                  isActive(item.to)
                    ? 'bg-rail-50 text-rail-700'
                    : 'text-slate-600 hover:text-rail-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </ReactRouterDOM.Link>
            ))}
            {isAdmin && (
              <ReactRouterDOM.Link
                to="/admin"
                className={`px-3.5 py-2 rounded-lg text-sm font-bold flex items-center gap-1.5 transition ${
                  isActive('/admin') ? 'bg-saffron-100 text-saffron-700' : 'text-saffron-600 hover:bg-saffron-50'
                }`}
              >
                <RC.Icons.Shield className="w-4 h-4" /> Admin
              </ReactRouterDOM.Link>
            )}
          </nav>

          {/* Auth Controls */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  className="flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full border border-slate-200 hover:border-rail-300 bg-white transition"
                >
                  <div className="w-7 h-7 rounded-full bg-rail-700 text-white text-xs font-bold flex items-center justify-center">
                    {(user.full_name || 'U')[0].toUpperCase()}
                  </div>
                  <span className="text-sm font-semibold text-slate-800 max-w-[120px] truncate">{user.full_name.split(' ')[0]}</span>
                  <RC.Icons.ChevronDown className="w-4 h-4 text-slate-400" />
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 z-50 animate-fade-up">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <div className="text-sm font-bold text-slate-900 truncate">{user.full_name}</div>
                      <div className="text-xs text-slate-500 truncate">{user.email}</div>
                    </div>
                    <ReactRouterDOM.Link to="/profile" className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-rail-50 hover:text-rail-700">
                      <RC.Icons.User className="w-4 h-4" /> My Profile
                    </ReactRouterDOM.Link>
                    <ReactRouterDOM.Link to="/my-bookings" className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-700 hover:bg-rail-50 hover:text-rail-700">
                      <RC.Icons.Ticket className="w-4 h-4" /> My Bookings
                    </ReactRouterDOM.Link>
                    {isAdmin && (
                      <ReactRouterDOM.Link to="/admin" className="flex items-center gap-2.5 px-4 py-2 text-sm text-saffron-600 font-semibold hover:bg-saffron-50">
                        <RC.Icons.Shield className="w-4 h-4" /> Admin Dashboard
                      </ReactRouterDOM.Link>
                    )}
                    <button onClick={handleLogout} className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 hover:bg-red-50 border-t border-slate-100 mt-1">
                      <RC.Icons.Logout className="w-4 h-4" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <ReactRouterDOM.Link to="/login" className="px-4 py-2 rounded-lg text-sm font-semibold text-rail-700 hover:bg-rail-50 transition">
                  Login
                </ReactRouterDOM.Link>
                <ReactRouterDOM.Link to="/register" className="px-4 py-2 rounded-lg text-sm font-bold text-white bg-rail-700 hover:bg-rail-800 shadow-sm transition">
                  Register
                </ReactRouterDOM.Link>
              </>
            )}
          </div>

          {/* Mobile Menu Button */}
          <button
            onClick={() => setMobileOpen((o) => !o)}
            className="xl:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100"
            aria-label="Toggle navigation"
          >
            {mobileOpen ? <RC.Icons.X className="w-6 h-6" /> : <RC.Icons.Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-slate-100 bg-white px-4 py-3 space-y-1 shadow-lg animate-fade-up">
            {navItems.map((item) => (
              <ReactRouterDOM.Link
                key={item.to}
                to={item.to}
                className={`block px-3.5 py-2.5 rounded-lg text-sm font-semibold ${isActive(item.to) ? 'bg-rail-50 text-rail-700' : 'text-slate-700 hover:bg-slate-50'}`}
              >
                {item.label}
              </ReactRouterDOM.Link>
            ))}
            {isAdmin && (
              <ReactRouterDOM.Link to="/admin" className="block px-3.5 py-2.5 rounded-lg text-sm font-bold text-saffron-600 hover:bg-saffron-50">
                Admin Dashboard
              </ReactRouterDOM.Link>
            )}
            <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
              {user ? (
                <>
                  <ReactRouterDOM.Link to="/profile" className="px-3.5 py-2 text-sm font-semibold text-slate-700">Profile ({user.full_name})</ReactRouterDOM.Link>
                  <button onClick={handleLogout} className="text-left px-3.5 py-2 text-sm font-semibold text-red-600">Sign Out</button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <ReactRouterDOM.Link to="/login" className="text-center py-2.5 rounded-lg border border-rail-200 text-rail-700 text-sm font-semibold">Login</ReactRouterDOM.Link>
                  <ReactRouterDOM.Link to="/register" className="text-center py-2.5 rounded-lg bg-rail-700 text-white text-sm font-bold">Register</ReactRouterDOM.Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="bg-rail-900 text-blue-100 mt-16 border-t-4 border-saffron-500 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8">
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center">
                <RC.Icons.Train className="w-5 h-5 text-saffron-400" />
              </div>
              <span className="font-display font-extrabold text-xl text-white">RailConnect <span className="text-saffron-400">India</span></span>
            </div>
            <p className="text-sm text-blue-200/80 leading-relaxed">
              Modern full-stack railway ticket booking platform built with React, Tailwind CSS, Python Flask & Supabase PostgreSQL.
            </p>
          </div>
          <div>
            <h4 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-3">Quick Links</h4>
            <ul className="space-y-2 text-sm text-blue-200/85">
              <li><ReactRouterDOM.Link to="/search" className="hover:text-white transition">Search Trains</ReactRouterDOM.Link></li>
              <li><ReactRouterDOM.Link to="/pnr" className="hover:text-white transition">PNR Status</ReactRouterDOM.Link></li>
              <li><ReactRouterDOM.Link to="/schedule" className="hover:text-white transition">Train Schedule</ReactRouterDOM.Link></li>
              <li><ReactRouterDOM.Link to="/my-bookings" className="hover:text-white transition">My Bookings</ReactRouterDOM.Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-3">Popular Routes</h4>
            <ul className="space-y-2 text-sm text-blue-200/85">
              <li><ReactRouterDOM.Link to={`/search?from=MAS&to=SBC&date=${RC.tomorrowISO()}`} className="hover:text-white transition">Chennai → Bengaluru</ReactRouterDOM.Link></li>
              <li><ReactRouterDOM.Link to={`/search?from=NDLS&to=MMCT&date=${RC.tomorrowISO()}`} className="hover:text-white transition">Delhi → Mumbai</ReactRouterDOM.Link></li>
              <li><ReactRouterDOM.Link to={`/search?from=CSMT&to=PUNE&date=${RC.tomorrowISO()}`} className="hover:text-white transition">Mumbai → Pune</ReactRouterDOM.Link></li>
              <li><ReactRouterDOM.Link to={`/search?from=NDLS&to=HWH&date=${RC.tomorrowISO()}`} className="hover:text-white transition">Delhi → Kolkata</ReactRouterDOM.Link></li>
            </ul>
          </div>
          <div>
            <h4 className="font-display font-bold text-white text-sm uppercase tracking-wider mb-3">Support & Notice</h4>
            <ul className="space-y-2 text-sm text-blue-200/85">
              <li><ReactRouterDOM.Link to="/contact" className="hover:text-white transition">Contact & FAQs</ReactRouterDOM.Link></li>
              <li className="text-blue-200/70">Helpline (Demo): 1800-000-0139</li>
              <li className="text-blue-200/70">support@railconnect.demo</li>
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 px-4 text-center text-xs text-blue-200/65">
          © {new Date().getFullYear()} RailConnect India • Demonstration Project — All schedules, fares & PNRs are simulated and not affiliated with Indian Railways / IRCTC.
        </div>
      </footer>
    </div>
  );
};

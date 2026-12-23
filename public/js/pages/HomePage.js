// Homepage: Hero, Search Form, Popular Routes, Popular Destinations, Featured Trains
window.RC = window.RC || {};

RC.HomePage = () => {
  const history = ReactRouterDOM.useHistory();
  const [routes, setRoutes] = React.useState([]);
  const [destinations, setDestinations] = React.useState([]);
  const [featured, setFeatured] = React.useState([]);
  const [loading, setLoading] = React.useState(true);
  const tomorrow = RC.tomorrowISO();

  React.useEffect(() => {
    Promise.all([RC.api.popularRoutes(), RC.api.featuredTrains(tomorrow)])
      .then(([pr, ft]) => {
        setRoutes(pr.routes || []);
        setDestinations(pr.destinations || []);
        setFeatured(ft.trains || []);
      })
      .finally(() => setLoading(false));
  }, [tomorrow]);

  const goRoute = (from, to) => {
    history.push(`/search?from=${from}&to=${to}&date=${tomorrow}&class=ALL&quota=General&passengers=1`);
  };

  return (
    <div>
      {/* Hero Section */}
      <section className="hero-bg relative overflow-hidden">
        <div className="hero-grid absolute inset-0 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-28 sm:pt-16 sm:pb-32 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 animate-fade-up">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-blue-100 mb-5">
                <RC.Icons.Sparkles className="w-3.5 h-3.5 text-saffron-400" />
                Trusted Demo Indian Railway Booking Experience
              </div>
              <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-[54px] text-white leading-[1.1] tracking-tight">
                Your Journey <span className="text-saffron-400">Begins Here!</span>
              </h1>
              <p className="mt-4 text-base sm:text-lg text-blue-100/90 max-w-2xl leading-relaxed">
                Search, Compare and Book Your Train Tickets Across India.
              </p>
              <div className="mt-6 flex flex-wrap gap-5 text-xs sm:text-sm text-blue-100/85">
                <span className="flex items-center gap-1.5"><RC.Icons.CheckCircle className="w-4 h-4 text-emerald-400" /> 8 Travel Classes</span>
                <span className="flex items-center gap-1.5"><RC.Icons.CheckCircle className="w-4 h-4 text-emerald-400" /> Instant PDF E-Ticket</span>
                <span className="flex items-center gap-1.5"><RC.Icons.CheckCircle className="w-4 h-4 text-emerald-400" /> Live-like PNR Status</span>
              </div>
            </div>
            <div className="lg:col-span-5 hidden sm:block animate-fade-up">
              <RC.TrainHeroIllustration className="w-full drop-shadow-2xl" />
            </div>
          </div>
        </div>
      </section>

      {/* Overlapping Search Card */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-20 relative z-20 animate-fade-up">
        <RC.TrainSearchForm />
      </section>

      {/* Quick Utility Cards */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { to: '/pnr', title: 'PNR Status', desc: 'Check simulated booking & chart status', icon: <RC.Icons.Ticket className="w-5 h-5" />, color: 'text-rail-700 bg-rail-50' },
          { to: '/schedule', title: 'Train Schedule', desc: 'Route timeline, halts & platforms', icon: <RC.Icons.Clock className="w-5 h-5" />, color: 'text-saffron-600 bg-saffron-50' },
          { to: '/my-bookings', title: 'My Bookings', desc: 'Download PDF, view & cancel tickets', icon: <RC.Icons.Download className="w-5 h-5" />, color: 'text-emerald-700 bg-emerald-50' },
          { to: '/contact', title: '24x7 Demo Help', desc: 'FAQs & support inquiry form', icon: <RC.Icons.Phone className="w-5 h-5" />, color: 'text-indigo-700 bg-indigo-50' },
        ].map((q) => (
          <ReactRouterDOM.Link key={q.to} to={q.to} className="bg-white rounded-2xl border border-slate-200 p-4 flex items-start gap-3 card-hover">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${q.color}`}>{q.icon}</div>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm text-slate-900">{q.title}</div>
              <div className="text-xs text-slate-500 mt-0.5 leading-snug">{q.desc}</div>
            </div>
          </ReactRouterDOM.Link>
        ))}
      </section>

      {/* Popular Railway Routes */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-saffron-600">Trending Corridors</span>
            <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-rail-900 mt-1">Popular Railway Routes</h2>
          </div>
          <ReactRouterDOM.Link to={`/search?from=MAS&to=SBC&date=${tomorrow}`} className="text-sm font-semibold text-rail-700 hover:text-saffron-600 inline-flex items-center gap-1">
            Explore all trains <RC.Icons.ArrowRight className="w-4 h-4" />
          </ReactRouterDOM.Link>
        </div>
        {loading ? <RC.Spinner /> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {routes.map((r) => (
              <button
                key={`${r.from}-${r.to}`}
                onClick={() => goRoute(r.from, r.to)}
                className="text-left bg-white rounded-2xl border border-slate-200 p-5 card-hover hover:border-rail-300 group"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-saffron-50 text-saffron-700 border border-saffron-200">
                    {r.tag}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">{r.duration}</span>
                </div>
                <div className="flex items-center gap-2 font-display font-bold text-slate-900 text-base">
                  <span>{r.from_city}</span>
                  <RC.Icons.ArrowRight className="w-4 h-4 text-saffron-500 group-hover:translate-x-1 transition" />
                  <span>{r.to_city}</span>
                </div>
                <div className="text-xs text-slate-500 mt-1">{r.from} → {r.to} • {r.trains} daily trains</div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500">Starts from</span>
                  <span className="font-display font-extrabold text-rail-700 text-lg">{RC.formatINR(r.min_fare)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Featured Trains */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="mb-6">
          <span className="text-xs font-bold uppercase tracking-widest text-saffron-600">Flagship Services</span>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-rail-900 mt-1">Featured Trains</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {featured.map((t) => (
            <div key={t.train_id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden card-hover flex flex-col">
              <div className="bg-gradient-to-r from-rail-800 to-rail-700 px-5 py-3.5 flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-white/15 text-blue-100">{t.train_number}</span>
                  <span className="ml-2 text-xs font-semibold text-saffron-300">{t.train_type}</span>
                </div>
                <span className="text-xs text-blue-100 font-medium">{RC.formatDuration(t.duration_minutes)}</span>
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <h3 className="font-display font-bold text-base text-slate-900">{t.train_name}</h3>
                <div className="mt-4 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-display font-extrabold text-lg text-rail-900">{t.departure_time}</div>
                    <div className="text-xs text-slate-500">{t.source_city} ({t.source_code})</div>
                  </div>
                  <div className="flex-1 px-3 flex flex-col items-center">
                    <span className="text-[10px] font-semibold text-slate-400">{t.distance_km} km</span>
                    <div className="w-full h-px bg-slate-200 my-1 relative">
                      <span className="absolute right-0 -top-1 w-2 h-2 rounded-full bg-saffron-500" />
                      <span className="absolute left-0 -top-1 w-2 h-2 rounded-full bg-rail-700" />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display font-extrabold text-lg text-rail-900">{t.arrival_time}</div>
                    <div className="text-xs text-slate-500">{t.dest_city} ({t.dest_code})</div>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {(t.class_codes || []).map((cc) => (
                    <span key={cc} className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">{cc}</span>
                  ))}
                </div>
                <div className="mt-auto pt-4 flex items-center justify-between border-t border-slate-100">
                  <div>
                    <span className="text-[11px] text-slate-500 block">From</span>
                    <span className="font-display font-extrabold text-rail-800">{RC.formatINR(t.min_fare)}</span>
                  </div>
                  <div className="flex gap-2">
                    <ReactRouterDOM.Link to={`/trains/${t.train_number}?date=${tomorrow}`} className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      Schedule
                    </ReactRouterDOM.Link>
                    <button
                      onClick={() => goRoute(t.source_code, t.dest_code)}
                      className="px-3.5 py-1.5 rounded-lg bg-rail-700 hover:bg-rail-800 text-white text-xs font-bold transition"
                    >
                      Book Now
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Popular Destinations */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-14">
        <div className="mb-6">
          <span className="text-xs font-bold uppercase tracking-widest text-saffron-600">Across India</span>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-rail-900 mt-1">Popular Destinations</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {destinations.map((d) => (
            <button
              key={d.code}
              onClick={() => goRoute(d.code === 'MAS' ? 'SBC' : 'MAS', d.code)}
              className={`text-left rounded-2xl p-6 text-white bg-gradient-to-br ${d.accent} relative overflow-hidden card-hover shadow-md`}
            >
              <div className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full bg-white/10" />
              <div className="text-[11px] font-bold uppercase tracking-widest text-white/80">{d.state} • {d.code}</div>
              <h3 className="font-display font-extrabold text-2xl mt-1">{d.city}</h3>
              <p className="text-sm text-white/85 mt-2 max-w-xs">{d.desc}</p>
              <span className="inline-flex items-center gap-1 mt-4 text-xs font-bold bg-white/15 hover:bg-white/25 px-3 py-1.5 rounded-full">
                Find Trains <RC.Icons.ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

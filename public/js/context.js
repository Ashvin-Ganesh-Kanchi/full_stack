// React Contexts: Auth, Toast Notifications, and App Metadata
window.RC = window.RC || {};

RC.AuthContext = React.createContext(null);
RC.ToastContext = React.createContext(null);
RC.MetaContext = React.createContext(null);

RC.AuthProvider = ({ children }) => {
  const [user, setUser] = React.useState(() => {
    try { return JSON.parse(localStorage.getItem('rc_user') || 'null'); } catch { return null; }
  });
  const [token, setToken] = React.useState(() => localStorage.getItem('rc_token'));
  const [loading, setLoading] = React.useState(!!localStorage.getItem('rc_token'));

  const clearSession = React.useCallback(() => {
    localStorage.removeItem('rc_token');
    localStorage.removeItem('rc_user');
    setToken(null);
    setUser(null);
  }, []);

  React.useEffect(() => {
    const onUnauth = () => clearSession();
    window.addEventListener('rc:unauthorized', onUnauth);
    return () => window.removeEventListener('rc:unauthorized', onUnauth);
  }, [clearSession]);

  React.useEffect(() => {
    if (!token) { setLoading(false); return; }
    RC.api.me()
      .then((res) => {
        setUser(res.user);
        localStorage.setItem('rc_user', JSON.stringify(res.user));
      })
      .catch(() => clearSession())
      .finally(() => setLoading(false));
  }, [token, clearSession]);

  const setSession = (tok, usr) => {
    localStorage.setItem('rc_token', tok);
    localStorage.setItem('rc_user', JSON.stringify(usr));
    setToken(tok);
    setUser(usr);
  };

  const logout = async () => {
    try { await RC.api.logout(); } catch {}
    clearSession();
  };

  const refreshUser = async () => {
    const res = await RC.api.me();
    setUser(res.user);
    localStorage.setItem('rc_user', JSON.stringify(res.user));
  };

  return (
    <RC.AuthContext.Provider value={{ user, token, loading, setSession, logout, refreshUser, isAdmin: user && user.role === 'admin' }}>
      {children}
    </RC.AuthContext.Provider>
  );
};

RC.ToastProvider = ({ children }) => {
  const [toasts, setToasts] = React.useState([]);

  const push = React.useCallback((message, type = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const toast = React.useMemo(() => ({
    success: (m) => push(m, 'success'),
    error: (m) => push(m, 'error'),
    info: (m) => push(m, 'info'),
    warning: (m) => push(m, 'warning'),
  }), [push]);

  const palette = {
    success: 'bg-emerald-700 text-white border-emerald-600',
    error: 'bg-red-700 text-white border-red-600',
    warning: 'bg-orange-600 text-white border-orange-500',
    info: 'bg-rail-800 text-white border-rail-700',
  };

  return (
    <RC.ToastContext.Provider value={toast}>
      {children}
      <div className="toast-root fixed bottom-5 right-5 z-[100] flex flex-col gap-2.5 max-w-sm w-full px-4 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto animate-slide-in rounded-xl border px-4 py-3 shadow-xl text-sm font-medium flex items-start justify-between gap-3 ${palette[t.type] || palette.info}`}>
            <span>{t.message}</span>
            <button onClick={() => setToasts((p) => p.filter((x) => x.id !== t.id))} className="opacity-80 hover:opacity-100">×</button>
          </div>
        ))}
      </div>
    </RC.ToastContext.Provider>
  );
};

RC.useAuth = () => React.useContext(RC.AuthContext);
RC.useToast = () => React.useContext(RC.ToastContext);
RC.useMeta = () => React.useContext(RC.MetaContext);

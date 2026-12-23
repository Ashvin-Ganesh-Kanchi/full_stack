// Root RailConnect India React 18 Application with React Router
window.RC = window.RC || {};

const { HashRouter, Switch, Route, Redirect } = ReactRouterDOM;

const ProtectedRoute = ({ component: Component, ...rest }) => {
  const { user, loading } = RC.useAuth();
  return (
    <Route
      {...rest}
      render={(props) => {
        if (loading) return <RC.Spinner label="Verifying session..." />;
        if (!user) return <Redirect to={`/login?next=${encodeURIComponent(props.location.pathname + props.location.search)}`} />;
        return <Component {...props} />;
      }}
    />
  );
};

const AdminRoute = ({ component: Component, ...rest }) => {
  const { user, loading, isAdmin } = RC.useAuth();
  return (
    <Route
      {...rest}
      render={(props) => {
        if (loading) return <RC.Spinner label="Checking permissions..." />;
        if (!user) return <Redirect to={`/login?next=${encodeURIComponent(props.location.pathname)}`} />;
        if (!isAdmin) return <div className="max-w-lg mx-auto py-16 px-4"><RC.EmptyState title="Admin Access Required" desc="You need an administrator account to access this dashboard." /></div>;
        return <Component {...props} />;
      }}
    />
  );
};

const ScrollToTop = () => {
  const { pathname } = ReactRouterDOM.useLocation();
  React.useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
};

const App = () => {
  const [meta, setMeta] = React.useState(null);

  React.useEffect(() => {
    RC.api.health().then(setMeta).catch(() => {});
  }, []);

  return (
    <RC.MetaContext.Provider value={meta}>
      <RC.ToastProvider>
        <RC.AuthProvider>
          <HashRouter>
            <ScrollToTop />
            <RC.Layout>
              <Switch>
                <Route exact path="/" component={RC.HomePage} />
                <Route path="/search" component={RC.SearchResultsPage} />
                <Route path="/trains/:id" component={RC.TrainDetailsPage} />
                <Route path="/schedule" component={RC.SchedulePage} />
                <Route path="/pnr" component={RC.PnrStatusPage} />
                <Route path="/contact" component={RC.ContactPage} />
                <Route path="/book" component={RC.BookingPage} />
                <Route path="/login" component={RC.LoginPage} />
                <Route path="/register" component={RC.RegisterPage} />
                <Route path="/forgot-password" component={RC.ForgotPasswordPage} />
                <ProtectedRoute path="/payment/:bookingId" component={RC.PaymentPage} />
                <ProtectedRoute path="/ticket/:bookingId" component={RC.TicketPage} />
                <ProtectedRoute path="/my-bookings" component={RC.MyBookingsPage} />
                <ProtectedRoute path="/profile" component={RC.ProfilePage} />
                <AdminRoute path="/admin" component={RC.AdminPage} />
                <Redirect to="/" />
              </Switch>
            </RC.Layout>
          </HashRouter>
        </RC.AuthProvider>
      </RC.ToastProvider>
    </RC.MetaContext.Provider>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(<App />);

// Centralized Axios REST API Client with JWT Auth Interceptor
window.RC = window.RC || {};

const http = axios.create({
  baseURL: '/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('rc_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response && err.response.status === 401) {
      const url = (err.config && err.config.url) || '';
      if (!url.includes('/auth/login') && !url.includes('/auth/register')) {
        localStorage.removeItem('rc_token');
        localStorage.removeItem('rc_user');
        window.dispatchEvent(new CustomEvent('rc:unauthorized'));
      }
    }
    return Promise.reject(err);
  }
);

RC.api = {
  http,
  health: () => http.get('/health').then((r) => r.data),

  // Auth
  login: (payload) => http.post('/auth/login', payload).then((r) => r.data),
  register: (payload) => http.post('/auth/register', payload).then((r) => r.data),
  logout: () => http.post('/auth/logout').then((r) => r.data),
  me: () => http.get('/auth/me').then((r) => r.data),
  updateProfile: (payload) => http.put('/auth/profile', payload).then((r) => r.data),
  changePassword: (payload) => http.post('/auth/change-password', payload).then((r) => r.data),
  forgotPassword: (payload) => http.post('/auth/forgot-password', payload).then((r) => r.data),
  resetPassword: (payload) => http.post('/auth/reset-password', payload).then((r) => r.data),

  // Trains & Stations
  stations: (q = '') => http.get('/stations', { params: { q } }).then((r) => r.data),
  popularRoutes: () => http.get('/popular-routes').then((r) => r.data),
  featuredTrains: (date) => http.get('/trains/featured', { params: { date } }).then((r) => r.data),
  listTrains: (q = '') => http.get('/trains/list', { params: { q } }).then((r) => r.data),
  searchTrains: (params) => http.get('/trains/search', { params }).then((r) => r.data),
  trainDetail: (idOrNo, date) => http.get(`/trains/${idOrNo}`, { params: { date } }).then((r) => r.data),
  trainAvailability: (idOrNo, date, cls) => http.get(`/trains/${idOrNo}/availability`, { params: { date, class: cls } }).then((r) => r.data),
  calculateFare: (payload) => http.post('/fare/calculate', payload).then((r) => r.data),

  // Bookings & PNR
  createBooking: (payload) => http.post('/bookings', payload).then((r) => r.data),
  myBookings: () => http.get('/bookings').then((r) => r.data),
  getBooking: (id) => http.get(`/bookings/${id}`).then((r) => r.data),
  cancelBooking: (id, reason) => http.post(`/bookings/${id}/cancel`, { reason }).then((r) => r.data),
  emailTicket: (id, email) => http.post(`/bookings/${id}/email`, { email }).then((r) => r.data),
  downloadTicketPdf: async (id, pnr) => {
    const res = await http.get(`/bookings/${id}/ticket.pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `RailConnect_Ticket_${pnr || id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  },
  pnrStatus: (pnr) => http.get(`/pnr/${pnr}`).then((r) => r.data),
  searchHistory: () => http.get('/search-history').then((r) => r.data),

  // Payments
  paymentConfig: () => http.get('/payments/config').then((r) => r.data),
  createPaymentOrder: (payload) => http.post('/payments/create-order', payload).then((r) => r.data),
  verifyPayment: (payload) => http.post('/payments/verify', payload).then((r) => r.data),
  failPayment: (payload) => http.post('/payments/fail', payload).then((r) => r.data),

  // Support
  faqs: () => http.get('/support/faqs').then((r) => r.data),
  contact: (payload) => http.post('/support/contact', payload).then((r) => r.data),

  // Admin
  adminAnalytics: () => http.get('/admin/analytics').then((r) => r.data),
  adminUsers: () => http.get('/admin/users').then((r) => r.data),
  adminTrains: () => http.get('/admin/trains').then((r) => r.data),
  adminCreateTrain: (p) => http.post('/admin/trains', p).then((r) => r.data),
  adminUpdateTrain: (id, p) => http.put(`/admin/trains/${id}`, p).then((r) => r.data),
  adminDeleteTrain: (id) => http.delete(`/admin/trains/${id}`).then((r) => r.data),
  adminCreateStation: (p) => http.post('/admin/stations', p).then((r) => r.data),
  adminUpdateStation: (id, p) => http.put(`/admin/stations/${id}`, p).then((r) => r.data),
  adminDeleteStation: (id) => http.delete(`/admin/stations/${id}`).then((r) => r.data),
  adminUpdateFare: (tid, cc, p) => http.put(`/admin/fares/${tid}/${cc}`, p).then((r) => r.data),
  adminBookings: (pnr = '') => http.get('/admin/bookings', { params: { pnr } }).then((r) => r.data),
  adminCancellations: () => http.get('/admin/cancellations').then((r) => r.data),
  adminUpdateCancellation: (id, p) => http.put(`/admin/cancellations/${id}`, p).then((r) => r.data),
};

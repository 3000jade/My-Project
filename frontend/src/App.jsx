import { Component, useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, useParams, Navigate } from 'react-router-dom';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import Home from './pages/public/Home';
import { Button } from './components/ui/button';
import { ReactLenis, useLenis } from 'lenis/react';
import { AuthProvider } from './context/AuthContext';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { Toaster } from './components/ui/sonner';

const CHUNK_RELOAD_KEY = 'hs_chunk_reload_at';

function isChunkLoadError(error) {
  const msg = String(error?.message || error || '').toLowerCase();
  return (
    msg.includes('failed to fetch dynamically imported module') ||
    msg.includes('importing a module script failed') ||
    msg.includes('loading chunk') ||
    error?.name === 'ChunkLoadError'
  );
}

function reloadOnceForStaleChunk() {
  if (typeof window === 'undefined') return false;
  try {
    const last = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || 0);
    if (Date.now() - last < 15000) return false;
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
    window.location.reload();
    return true;
  } catch {
    return false;
  }
}

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, isChunkError: false };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, isChunkError: isChunkLoadError(error) };
  }

  componentDidCatch(error) {
    if (isChunkLoadError(error)) {
      reloadOnceForStaleChunk();
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] text-[#1E293B] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E8F0] rounded-xl p-6 text-center shadow-xs space-y-4">
            <h1 className="text-xl font-bold">
              {this.state.isChunkError ? 'App updated' : 'Something went wrong'}
            </h1>
            <p className="text-sm text-[#64748B]">
              {this.state.isChunkError
                ? 'A newer version of Human Shelter is available. Reload the page to load it.'
                : 'This page ran into an unexpected error. Please reload to try again.'}
            </p>
            <Button
              type="button"
              onClick={() => window.location.reload()}
              className="h-11 px-6 bg-[#0F766E] hover:bg-[#115E59] text-white"
            >
              Reload Page
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ChatWidget = lazy(() => import('./modules/Chat/ChatWidget'));

const DevAgentation = import.meta.env.DEV
  ? lazy(() => import('agentation').then((m) => ({ default: m.Agentation })))
  : () => null;

// Leave empty when unset so GoogleAuthButton renders its fallback instead of loading Google with a fake ID
const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

// Code-split secondary client routes to shrink initial bundle size and boost startup speed
const PropertiesPage = lazy(() => import('./pages/public/PropertiesPage'));
const PropertyListingView = lazy(() => import('./pages/public/PropertyListingView'));
const AboutPage = lazy(() => import('./pages/public/AboutPage'));
const GuidesPage = lazy(() => import('./pages/public/GuidesPage'));
const ContactPage = lazy(() => import('./pages/public/ContactPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/public/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('./pages/public/TermsOfServicePage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const AgentRegisterPage = lazy(() => import('./pages/auth/AgentRegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage'));
const WelcomeCredentialsPage = lazy(() => import('./pages/auth/WelcomeCredentialsPage'));
const AppointmentApprovalPage = lazy(() => import('./pages/public/AppointmentApprovalPage'));
const UnauthorizedPage = lazy(() => import('./pages/public/UnauthorizedPage'));
const UnderDevelopmentPage = lazy(() => import('./pages/public/UnderDevelopmentPage'));

// Protected Route Guard
import ProtectedRoute from './components/auth/ProtectedRoute';
import { isAuthPathname } from './components/auth/smart-auth/smartAuthHelpers';

// Dashboard Layout (Code-split so public visitors don't download portal chrome)
const DashboardLayout = lazy(() => import('./components/dashboard/DashboardLayout'));

// Agent Portal Pages (Code-split)
const AgentDashboard = lazy(() => import('./pages/portals/agent/AgentDashboard'));
const AgentProperties = lazy(() => import('./pages/portals/agent/AgentProperties'));
const AgentInquiries = lazy(() => import('./pages/portals/agent/AgentInquiries'));
const PortalClientsPage = lazy(() => import('./pages/portals/PortalClientsPage'));
const PortalTransactionsPage = lazy(() => import('./pages/portals/PortalTransactionsPage'));

function InquiryMessagesRedirect({ basePath }) {
  const { id } = useParams();
  return <Navigate to={id ? `${basePath}/${id}` : basePath} replace />;
}
const AgentProfile = lazy(() => import('./pages/portals/agent/AgentProfile'));
const AgentAppointments = lazy(() => import('./pages/portals/agent/AgentAppointments'));

// Broker Portal Pages (Code-split)
const BrokerDashboard = lazy(() => import('./pages/portals/broker/BrokerDashboard'));
const BrokerProperties = lazy(() => import('./pages/portals/broker/BrokerProperties'));
const BrokerCreateListings = lazy(() => import('./pages/portals/broker/BrokerCreateListings'));
const BrokerInquiries = lazy(() => import('./pages/portals/broker/BrokerInquiries'));
const BrokerAgents = lazy(() => import('./pages/portals/broker/BrokerAgents'));
const BrokerAgentDetail = lazy(() => import('./pages/portals/broker/BrokerAgentDetail'));
const BrokerAgentEdit = lazy(() => import('./pages/portals/broker/BrokerAgentEdit'));
const BrokerSales = lazy(() => import('./pages/portals/broker/BrokerSales'));
const BrokerNotifications = lazy(() => import('./pages/portals/broker/BrokerNotifications'));
const BrokerProfile = lazy(() => import('./pages/portals/broker/BrokerProfile'));
const BrokerAppointments = lazy(() => import('./pages/portals/broker/BrokerAppointments'));
const BrokerFullViewMap = lazy(() => import('./pages/portals/broker/BrokerFullViewMap'));

// Client Portal Pages
const ClientProfile = lazy(() => import('./pages/portals/client/ClientProfile'));
const ClientSavedProperties = lazy(() => import('./pages/portals/client/ClientSavedProperties'));
const ClientInquiries = lazy(() => import('./pages/portals/client/ClientInquiries'));
const ClientAppointments = lazy(() => import('./pages/portals/client/ClientAppointments'));

// Super Admin Portal Pages
const AdminUsersPage = lazy(() => import('./pages/portals/super-admin/AdminUsersPage'));
const AdminBranchesPage = lazy(() => import('./pages/portals/super-admin/AdminBranchesPage'));
const AdminCmsPage = lazy(() => import('./pages/portals/super-admin/AdminCmsPage'));
const AdminDataManagementPage = lazy(() => import('./pages/portals/super-admin/AdminDataManagementPage'));
const AdminAuditPage = lazy(() => import('./pages/portals/super-admin/AdminAuditPage'));

// Sales Admin Portal Pages
const SalesAdminDashboard = lazy(() => import('./pages/portals/sales-admin/SalesAdminDashboard'));
const SalesAdminTransactions = lazy(() => import('./pages/portals/sales-admin/SalesAdminTransactions'));
const SalesAdminNotifications = lazy(() => import('./pages/portals/sales-admin/SalesAdminNotifications'));
const SalesAdminCommunication = lazy(() => import('./pages/portals/sales-admin/SalesAdminCommunication'));
const SalesAdminReports = lazy(() => import('./pages/portals/sales-admin/SalesAdminReports'));
const SalesAdminAnalytics = lazy(() => import('./pages/portals/sales-admin/SalesAdminAnalytics'));

// Session Inactivity Watcher
import SessionWatcher from './components/auth/SessionWatcher';

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const lenis = useLenis();

  useEffect(() => {
    // Prevent the browser from retaining scroll positions natively
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }

    // Wait for DOM to paint before forcing scroll
    requestAnimationFrame(() => {
      if (hash) {
        const id = hash.replace('#', '');
        const element = document.getElementById(id);
        if (element && lenis) {
          // Add a small delay for page load layouts to settle
          setTimeout(() => {
            lenis.scrollTo(element, { offset: -100, duration: 1.2 });
          }, 100);
        }
      } else {
        if (lenis) {
          lenis.scrollTo(0, { immediate: true });
        } else {
          window.scrollTo(0, 0);
        }
      }
    });
  }, [pathname, hash, lenis]);

  return null;
}

const ROUTE_TITLES = [
  ['/', 'Home'],
  ['/properties', 'Properties'],
  ['/about', 'About'],
  ['/guides', 'Guides'],
  ['/contact', 'Contact'],
  ['/privacy', 'Privacy Policy'],
  ['/terms', 'Terms of Service'],
  ['/login', 'Sign In'],
  ['/register/agent', 'Agent Registration'],
  ['/register', 'Register'],
  ['/registration-form', 'Register'],
  ['/forgot-password', 'Forgot Password'],
  ['/reset-password', 'Reset Password'],
  ['/verify-email', 'Verify Email'],
  ['/welcome-credentials', 'Portal Credentials'],
  ['/unauthorized', 'Unauthorized'],
  ['/under-development', 'Under Development'],
  ['/admin/users', 'Users'],
  ['/admin/branches', 'Branch Management'],
  ['/admin/cms', 'Website CMS'],
  ['/admin/data-management', 'Data Management'],
  ['/admin/audit', 'Audit Trail'],
  ['/sales-admin/dashboard', 'Overall Monitoring'],
  ['/sales-admin/transactions', 'Sales Transactions'],
  ['/sales-admin/notifications', 'Notifications'],
  ['/sales-admin/communication', 'Communication'],
  ['/sales-admin/reports', 'Reports'],
  ['/sales-admin/analytics', 'Analytical Scale'],
];

function getPageTitle(pathname) {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  const exact = ROUTE_TITLES.find(([path]) => path === clean);
  if (exact) return `${exact[1]} | Human Shelter`;
  if (/^\/(properties|listing)\/[^/]+$/.test(clean)) return 'Property Details | Human Shelter';
  if (/^\/guides\/[^/]+$/.test(clean)) return 'Guides | Human Shelter';
  if (/\/dashboard$/.test(clean)) return 'Dashboard | Human Shelter';
  if (/\/properties\/(create|new)$/.test(clean)) return 'Create Listing | Human Shelter';
  if (/\/properties\/[^/]+\/edit$/.test(clean)) return 'Edit Listing | Human Shelter';
  if (/\/properties\/(location-map|map)$/.test(clean)) return 'Location Map | Human Shelter';
  if (/\/properties\/[^/]+$/.test(clean)) return 'Property Details | Human Shelter';
  if (/\/properties$/.test(clean)) return 'Properties | Human Shelter';
  if (/\/inquiries\/[^/]+$/.test(clean)) return 'Inquiry Details | Human Shelter';
  if (/\/inquiries$/.test(clean)) return 'Inquiries | Human Shelter';
  if (/\/agents\/[^/]+/.test(clean)) return 'Agent Details | Human Shelter';
  if (/\/agents$/.test(clean)) return 'Agents | Human Shelter';
  if (/\/sales$/.test(clean)) return 'Sales | Human Shelter';
  if (/\/transactions$/.test(clean)) return 'Transactions | Human Shelter';
  if (/\/audit$/.test(clean)) return 'Audit | Human Shelter';
  if (/\/notifications$/.test(clean)) return 'Notifications | Human Shelter';
  if (/\/profile$/.test(clean)) return 'Profile | Human Shelter';
  if (/\/saved-properties$/.test(clean)) return 'Saved Properties | Human Shelter';
  return 'Human Shelter';
}

function AppRoutes() {
  const location = useLocation();
  const [chatReady, setChatReady] = useState(false);

  useEffect(() => {
    document.title = getPageTitle(location.pathname);
  }, [location.pathname]);

  // Defer ChatWidget chunk download until the browser is idle so it doesn't compete with initial paint
  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => setChatReady(true), { timeout: 2000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(() => setChatReady(true), 2000);
    return () => clearTimeout(timer);
  }, []);
  const pathnameLower = location.pathname.toLowerCase();
  const isDashboardRoute =
    pathnameLower.startsWith('/agent') ||
    pathnameLower.startsWith('/broker') ||
    pathnameLower.startsWith('/client') ||
    pathnameLower.startsWith('/sales-admin') ||
    pathnameLower.startsWith('/admin');

  // If on Agent, Broker, or Client portals, render dashboard layouts without Public Header/Footer/ChatWidget
  if (isDashboardRoute) {
    return (
      <Suspense fallback={<div className="min-h-screen bg-[#FBFBF9] flex items-center justify-center text-xs font-mono text-[#0D4446]">Loading Workspace...</div>}>
        <Routes>
          {/* Agent Routes (Protected for Agent & Admin) */}
          <Route
            path="/agent"
            element={
              <ProtectedRoute allowedRoles={['agent', 'admin']}>
                <DashboardLayout role="agent" title="Agent Workspace" />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/agent/dashboard" replace />} />
            <Route path="dashboard" element={<AgentDashboard />} />
            <Route path="properties" element={<AgentProperties />} />
            <Route path="properties/create" element={<BrokerCreateListings />} />
            <Route path="properties/new" element={<BrokerCreateListings />} />
            <Route path="properties/:id/edit" element={<BrokerCreateListings />} />
            <Route path="properties/:id" element={<Navigate to="edit" replace />} />
            <Route
              path="inquiries"
              element={
                <ProtectedRoute allowedRoles={['agent']} strictRole>
                  <AgentInquiries />
                </ProtectedRoute>
              }
            />
            <Route path="inquiries/messages" element={<Navigate to="/agent/inquiries" replace />} />
            <Route path="inquiries/messages/:id" element={<InquiryMessagesRedirect basePath="/agent/inquiries" />} />
            <Route
              path="inquiries/:id"
              element={
                <ProtectedRoute allowedRoles={['agent']} strictRole>
                  <AgentInquiries />
                </ProtectedRoute>
              }
            />
            <Route
              path="clients"
              element={
                <ProtectedRoute allowedRoles={['agent']} strictRole>
                  <PortalClientsPage role="agent" />
                </ProtectedRoute>
              }
            />
            <Route path="appointments" element={<AgentAppointments />} />
            <Route path="transactions" element={<PortalTransactionsPage role="agent" />} />
            <Route path="profile" element={<AgentProfile />} />
          </Route>

          {/* Broker / Admin Routes (Protected for Broker & Admin) */}
          <Route
            path="/broker"
            element={
              <ProtectedRoute allowedRoles={['broker', 'admin']}>
                <DashboardLayout role="broker" title="Dashboard" />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/broker/dashboard" replace />} />
            <Route path="dashboard" element={<BrokerDashboard />} />
            <Route path="properties" element={<BrokerProperties />} />
            <Route path="properties/select-type" element={<Navigate to="/broker/properties/create" replace />} />
            <Route path="properties/types" element={<Navigate to="/broker/properties/create" replace />} />
            <Route path="properties/create" element={<BrokerCreateListings />} />
            <Route path="properties/new" element={<BrokerCreateListings />} />
            <Route path="properties/:id/edit" element={<BrokerCreateListings />} />
            <Route path="properties/:id" element={<Navigate to="edit" replace />} />
            <Route
              path="inquiries"
              element={
                <ProtectedRoute allowedRoles={['broker']} strictRole>
                  <BrokerInquiries scope="overview" />
                </ProtectedRoute>
              }
            />
            <Route
              path="inquiries/my"
              element={
                <ProtectedRoute allowedRoles={['broker']} strictRole>
                  <BrokerInquiries scope="broker" />
                </ProtectedRoute>
              }
            />
            <Route
              path="inquiries/team"
              element={
                <ProtectedRoute allowedRoles={['broker']} strictRole>
                  <BrokerInquiries scope="team" />
                </ProtectedRoute>
              }
            />
            <Route path="inquiries/messages" element={<Navigate to="/broker/inquiries" replace />} />
            <Route path="inquiries/messages/:id" element={<InquiryMessagesRedirect basePath="/broker/inquiries" />} />
            <Route
              path="inquiries/:id"
              element={
                <ProtectedRoute allowedRoles={['broker']} strictRole>
                  <BrokerInquiries scope="broker" />
                </ProtectedRoute>
              }
            />
            <Route
              path="clients"
              element={
                <ProtectedRoute allowedRoles={['broker']} strictRole>
                  <PortalClientsPage role="broker" />
                </ProtectedRoute>
              }
            />
            <Route path="agents" element={<BrokerAgents />} />
            <Route path="agents/invite" element={<Navigate to="/broker/agents" replace />} />
            <Route path="agents/:id" element={<BrokerAgentDetail />} />
            <Route path="agents/:id/edit" element={<BrokerAgentEdit />} />
            <Route path="sales" element={<BrokerSales />} />
            <Route path="audit" element={<Navigate to="/admin/audit" replace />} />
            <Route path="notifications" element={<BrokerNotifications />} />
            <Route path="appointments" element={<BrokerAppointments />} />
            <Route path="transactions" element={<PortalTransactionsPage role="broker" />} />
            <Route path="profile" element={<BrokerProfile />} />
          </Route>
          {/* Fullscreen Location Pinpoint Map Studio (Protected for Broker & Admin) */}
          <Route
            path="/broker/properties/location-map"
            element={
              <ProtectedRoute allowedRoles={['broker', 'admin']}>
                <BrokerFullViewMap />
              </ProtectedRoute>
            }
          />
          <Route
            path="/broker/properties/map"
            element={
              <ProtectedRoute allowedRoles={['broker', 'admin']}>
                <BrokerFullViewMap />
              </ProtectedRoute>
            }
          />
          {/* Client Routes (Protected for Client, Broker & Admin) */}
          <Route
            path="/client"
            element={
              <ProtectedRoute allowedRoles={['client', 'broker', 'agent', 'admin']}>
                <DashboardLayout role="client" title="Client Portal" />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/client/inquiries" replace />} />
            <Route path="dashboard" element={<Navigate to="/client/inquiries" replace />} />
            <Route path="saved-properties" element={<ClientSavedProperties />} />
            <Route
              path="inquiries"
              element={
                <ProtectedRoute allowedRoles={['client']} strictRole>
                  <ClientInquiries />
                </ProtectedRoute>
              }
            />
            <Route
              path="inquiries/:id"
              element={
                <ProtectedRoute allowedRoles={['client']} strictRole>
                  <ClientInquiries />
                </ProtectedRoute>
              }
            />
            <Route path="appointments" element={<ClientAppointments />} />
            <Route path="transactions" element={<PortalTransactionsPage role="client" />} />
            <Route path="profile" element={<ClientProfile />} />
          </Route>

          {/* Super Admin Routes (Protected for Admin) */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <DashboardLayout role="admin" title="Admin Portal" />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/admin/users" replace />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="branches" element={<AdminBranchesPage />} />
            <Route path="cms" element={<AdminCmsPage />} />
            <Route path="data-management" element={<AdminDataManagementPage />} />
            <Route path="audit" element={<AdminAuditPage />} />
          </Route>

          {/* Sales Admin Routes (Protected for Sales Admin & Super Admin) */}
          <Route
            path="/sales-admin"
            element={
              <ProtectedRoute allowedRoles={['sales_admin', 'admin']}>
                <DashboardLayout role="sales_admin" title="Sales Admin" />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/sales-admin/dashboard" replace />} />
            <Route path="dashboard" element={<SalesAdminDashboard />} />
            <Route path="transactions" element={<SalesAdminTransactions />} />
            <Route path="notifications" element={<SalesAdminNotifications />} />
            <Route path="communication" element={<SalesAdminCommunication />} />
            <Route path="reports" element={<SalesAdminReports />} />
            <Route path="analytics" element={<SalesAdminAnalytics />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    );
  }

  const isAuthRoute = isAuthPathname(location.pathname);

  const hideFooter =
    isAuthRoute ||
    pathnameLower === '/properties' ||
    pathnameLower === '/properties/';

  const publicRoutes = (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/properties" element={<PropertiesPage />} />
        <Route path="/properties/:id" element={<PropertyListingView />} />
        <Route path="/listing/:id" element={<PropertyListingView />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/guides" element={<GuidesPage />} />
        <Route path="/guides/:slug" element={<GuidesPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
        <Route path="/terms" element={<TermsOfServicePage />} />
        <Route path="/terms-of-service" element={<Navigate to="/terms" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/register/agent" element={<AgentRegisterPage />} />
        <Route path="/registration-form" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route path="/welcome-credentials" element={<WelcomeCredentialsPage />} />
        <Route path="/appointments/approve/:token" element={<AppointmentApprovalPage />} />
        <Route path="/unauthorized" element={<UnauthorizedPage />} />
        <Route path="/under-development" element={<UnderDevelopmentPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );

  // Client Application Structure
  return (
    <div className="bg-[#FBFBF9] text-[#141717] min-h-screen">
      {!isAuthRoute && <Header />}
      <main>
        {/* Only load Google's GSI script on auth pages when a real Google client ID is configured */}
        {isAuthRoute && GOOGLE_CLIENT_ID ? (
          <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>{publicRoutes}</GoogleOAuthProvider>
        ) : (
          publicRoutes
        )}
      </main>
      {!isAuthRoute && chatReady && !new URLSearchParams(location.search).get('cms_preview') && (
        <Suspense fallback={null}>
          <ChatWidget />
        </Suspense>
      )}
      {!hideFooter && <Footer />}
    </div>
  );
}

export default function App() {
  // Permanently enforce light theme across documentElement and remove dark class
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    document.documentElement.setAttribute('data-theme', 'light');
    try {
      localStorage.removeItem('hs_theme');
      localStorage.setItem('hs_theme', 'light');
    } catch { }
  }, []);

  useEffect(() => {
    const onPreloadError = () => {
      reloadOnceForStaleChunk();
    };
    window.addEventListener('vite:preloadError', onPreloadError);
    return () => window.removeEventListener('vite:preloadError', onPreloadError);
  }, []);

  return (
    <ReactLenis root options={{ lerp: 0.08, smoothWheel: true }}>
      <Router>
        <ScrollToTop />
        <AuthProvider>
          <SessionWatcher />
          <RouteErrorBoundary>
            <AppRoutes />
          </RouteErrorBoundary>
          <Toaster />
        </AuthProvider>
        {import.meta.env.DEV && (
          <Suspense fallback={null}>
            <DevAgentation />
          </Suspense>
        )}
      </Router>
    </ReactLenis>
  );
}

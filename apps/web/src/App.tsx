import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import ScrollToTop from './components/ScrollToTop'
import { useLiveCatalog } from './hooks/useLiveCatalog'
import { useEffect as useAppEffect } from 'react'
import { useLocation } from 'react-router-dom'
import CookieConsent from './components/CookieConsent'
import { trackPage } from './lib/analytics'

/** One GA page view per route (only once the visitor accepted). */
function PageViews() {
  const { pathname } = useLocation()
  useAppEffect(() => { trackPage(pathname) }, [pathname])
  return null
}

/** Refreshes the public catalogue when a restaurant changes something (Realtime). */
function LiveCatalog() {
  useLiveCatalog()
  return null
}
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { NotificationProvider } from './context/NotificationContext'
import { ToastProvider } from './context/ToastContext'
import { ConfirmProvider } from './context/ConfirmContext'
import { MessageProvider } from './context/MessageContext'
import Layout         from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import AdminRoute     from './components/AdminRoute'
import ErrorBoundary  from './components/ErrorBoundary'
import CartDrawer       from './components/CartDrawer'
import CartSwitchDialog from './components/CartSwitchDialog'
import { pageChunks } from './lib/pageChunks'
import { PrefetchPages } from './lib/prefetch'
import { RouteSeo } from './components/RouteSeo'

// Eager-loaded pages (critical path)
import Home              from './pages/Home'
import Login             from './pages/Login'
import Register          from './pages/Register'
import Restaurants       from './pages/Restaurants'
import RestaurantDetail  from './pages/RestaurantDetail'

// Lazy-loaded pages (non-critical)
const Profile           = lazy(pageChunks.profile)
const VendorDashboard   = lazy(pageChunks.vendorDashboard)
const VendorOnboarding  = lazy(() => import('./pages/VendorOnboarding'))
const AdminDashboard    = lazy(pageChunks.adminDashboard)
const Checkout          = lazy(pageChunks.checkout)
const PaymentReturn     = lazy(() => import('./pages/PaymentReturn'))
const OrderTracking     = lazy(pageChunks.orderTracking)
const Messages          = lazy(pageChunks.messages)
const About             = lazy(() => import('./pages/About'))
const Confidentialite   = lazy(() => import('./pages/Confidentialite'))
const Legal             = lazy(() => import('./pages/Legal'))
const Contact           = lazy(() => import('./pages/Contact'))
const CuisinesPage      = lazy(() => import('./pages/Cuisines'))
const HomeChef          = lazy(() => import('./pages/HomeChef'))
const HowItWorks        = lazy(() => import('./pages/HowItWorks'))
const Presse            = lazy(() => import('./pages/Presse'))
const Carrieres         = lazy(() => import('./pages/Carrieres'))
const Aide              = lazy(() => import('./pages/Aide'))
const ForgotPassword    = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword     = lazy(() => import('./pages/ResetPassword'))
const DriverOnboarding  = lazy(() => import('./pages/DriverOnboarding'))
const DriverLogin       = lazy(() => import('./pages/DriverLogin'))
const DriverDashboard   = lazy(pageChunks.driverDashboard)
const NotFound          = lazy(() => import('./pages/NotFound'))

function PageLoader() {
  return (
    <div className="min-h-screen bg-cream flex items-center justify-center">
      <div className="w-10 h-10 rounded-full border-4 border-gold/30 border-t-gold animate-spin" />
    </div>
  )
}

function SuspenseLayout({ children }: { children: ReactNode }) {
  return (
    <Layout>
      <Suspense fallback={<PageLoader />}>
        {children}
      </Suspense>
    </Layout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <LiveCatalog />
      <PageViews />
      <CookieConsent />
      <AuthProvider>
        <CartProvider>
          <NotificationProvider>
          <MessageProvider>
          <ToastProvider>
          <ConfirmProvider>
            <ErrorBoundary>
              {/* Cart drawer + switch confirmation (always available) */}
              <CartDrawer />
              <CartSwitchDialog />
              {/* Code of the signed-in user's next pages, fetched while idle. */}
              <RouteSeo />
              <PrefetchPages />

              <Routes>
                {/* Public pages with shared Layout (Navbar + Footer) */}
                <Route path="/" element={<Layout><Home /></Layout>} />
                <Route path="/restaurants" element={<Layout><Restaurants /></Layout>} />
                <Route path="/restaurants/:id" element={<Layout><RestaurantDetail /></Layout>} />
                <Route path="/cuisines" element={<SuspenseLayout><CuisinesPage /></SuspenseLayout>} />
                <Route path="/home-chef" element={<SuspenseLayout><HomeChef /></SuspenseLayout>} />
                <Route path="/a-propos" element={<SuspenseLayout><About /></SuspenseLayout>} />
                <Route path="/contact" element={<SuspenseLayout><Contact /></SuspenseLayout>} />
                <Route path="/comment-ca-marche" element={<SuspenseLayout><HowItWorks /></SuspenseLayout>} />
                <Route path="/presse" element={<SuspenseLayout><Presse /></SuspenseLayout>} />
                <Route path="/carrieres" element={<SuspenseLayout><Carrieres /></SuspenseLayout>} />
                <Route path="/aide" element={<SuspenseLayout><Aide /></SuspenseLayout>} />
                <Route path="/confidentialite" element={<SuspenseLayout><Confidentialite /></SuspenseLayout>} />
                <Route path="/cgu" element={<SuspenseLayout><Legal doc="cgu" /></SuspenseLayout>} />
                <Route path="/cgv" element={<SuspenseLayout><Legal doc="cgv" /></SuspenseLayout>} />
                <Route path="/mentions-legales" element={<SuspenseLayout><Legal doc="mentions" /></SuspenseLayout>} />

                {/* Auth pages (no footer, own full-screen layout) */}
                <Route path="/connexion" element={<Login />} />
                <Route path="/inscription" element={<Register />} />
                <Route path="/mot-de-passe-oublie" element={
                  <Suspense fallback={<PageLoader />}><ForgotPassword /></Suspense>
                } />
                <Route path="/reinitialiser-mot-de-passe" element={
                  <Suspense fallback={<PageLoader />}><ResetPassword /></Suspense>
                } />

                {/* Protected: any logged-in user */}
                <Route path="/profil" element={
                  <ProtectedRoute>
                    <SuspenseLayout><Profile /></SuspenseLayout>
                  </ProtectedRoute>
                } />

                {/* Protected: checkout */}
                <Route path="/checkout" element={
                  <ProtectedRoute>
                    <SuspenseLayout><Checkout /></SuspenseLayout>
                  </ProtectedRoute>
                } />

                {/* Protected: card payment return (post-checkout / 3DS redirect) */}
                <Route path="/paiement/retour" element={
                  <ProtectedRoute>
                    <SuspenseLayout><PaymentReturn /></SuspenseLayout>
                  </ProtectedRoute>
                } />

                {/* Protected: order tracking */}
                <Route path="/mes-commandes" element={
                  <ProtectedRoute>
                    <SuspenseLayout><OrderTracking /></SuspenseLayout>
                  </ProtectedRoute>
                } />

                {/* Protected: messages */}
                <Route path="/messages" element={
                  <ProtectedRoute>
                    <SuspenseLayout><Messages /></SuspenseLayout>
                  </ProtectedRoute>
                } />

                {/* Driver auth + onboarding (public) */}
                <Route path="/connexion-livreur" element={
                  <Suspense fallback={<PageLoader />}><DriverLogin /></Suspense>
                } />
                <Route path="/devenir-livreur" element={<SuspenseLayout><DriverOnboarding /></SuspenseLayout>} />
                <Route path="/livreur" element={
                  <ProtectedRoute redirectTo="/connexion-livreur">
                    <Suspense fallback={<PageLoader />}><DriverDashboard /></Suspense>
                  </ProtectedRoute>
                } />

                {/* Protected: vendor onboarding (any user — sets up vendor profile) */}
                <Route path="/devenir-vendeur" element={
                  <Layout><ProtectedRoute>
                    <Suspense fallback={<PageLoader />}><VendorOnboarding /></Suspense>
                  </ProtectedRoute></Layout>
                } />

                {/* Protected: vendor dashboard (pas de navbar/footer) */}
                <Route path="/tableau-de-bord" element={
                  <ProtectedRoute requireVendor>
                    <Suspense fallback={<PageLoader />}><VendorDashboard /></Suspense>
                  </ProtectedRoute>
                } />

                {/* Protected: admin dashboard (pas de navbar/footer) */}
                <Route path="/admin" element={
                  <AdminRoute>
                    <Suspense fallback={<PageLoader />}><AdminDashboard /></Suspense>
                  </AdminRoute>
                } />

                {/* 404 */}
                <Route path="*" element={
                  <Suspense fallback={<PageLoader />}><NotFound /></Suspense>
                } />
              </Routes>
            </ErrorBoundary>
          </ConfirmProvider>
          </ToastProvider>
          </MessageProvider>
          </NotificationProvider>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

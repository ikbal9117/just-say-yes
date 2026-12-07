import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { Wrench } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { DEFAULT_WEBSITE_SETTINGS, getWebsiteSettings } from './lib/platformService';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { CreatePage } from './pages/CreatePage';
import { DashboardPage } from './pages/DashboardPage';
import { InvitationViewPage } from './pages/InvitationViewPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { SupportStatusPage } from './pages/SupportStatusPage';
import { WebsiteSettingsDoc } from './types/invitation';

function AppShell() {
  const location = useLocation();
  const [settings, setSettings] = useState<WebsiteSettingsDoc>(DEFAULT_WEBSITE_SETTINGS);

  useEffect(() => {
    let active = true;
    void getWebsiteSettings().then((loaded) => {
      if (active) setSettings(loaded);
    });
    return () => {
      active = false;
    };
  }, [location.pathname]);

  const isReceiverRoute = location.pathname.startsWith('/q/');
  const isAdminRoute = location.pathname.startsWith('/admin');

  if (settings.maintenanceMode && !isAdminRoute) {
    return (
      <div className="min-h-dvh bg-[#FDFBF9] text-[#1B1418] flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="max-w-md w-full bg-white border border-[#EFE6E2] rounded-3xl p-8">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-5">
            <Wrench className="w-6 h-6" />
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1B1418]">
            {settings.siteName} is upgrading
          </h1>
          <p className="mt-3 text-sm text-[#65565E] leading-relaxed">
            {settings.maintenanceMessage}
          </p>
          <div className="mt-8 pt-5 border-t border-[#F4ECE8]">
            <Link
              to="/admin/login"
              className="text-xs text-[#9A8A92] hover:text-[#1B1418] transition-colors"
            >
              Admin Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-[#FDFBF9] text-[#1B1418]">
      {!isReceiverRoute && !isAdminRoute && <Navbar />}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<LoginPage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/q/:id" element={<InvitationViewPage />} />
        <Route path="/membership/status" element={<SupportStatusPage />} />
        <Route path="/support/status" element={<SupportStatusPage />} />
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route
          path="*"
          element={
            <div className="max-w-md mx-auto px-6 py-24 text-center">
              <h1 className="font-display text-3xl font-bold text-[#1B1418] mb-3">
                Page not found
              </h1>
              <p className="text-sm text-[#65565E] mb-6">
                That page doesn’t exist, but your next great Yes/No question can.
              </p>
              <Link
                to="/"
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors"
              >
                Go Home
              </Link>
            </div>
          }
        />
      </Routes>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}

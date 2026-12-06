import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { AuthProvider } from './context/AuthContext';
import { CreatePage } from './pages/CreatePage';
import { DashboardPage } from './pages/DashboardPage';
import { InvitationViewPage } from './pages/InvitationViewPage';
import { LandingPage } from './pages/LandingPage';

function AppShell() {
  const location = useLocation();
  const isReceiverRoute = location.pathname.startsWith('/q/');

  return (
    <div className="min-h-dvh bg-[#FDFBF9] text-[#1B1418]">
      {!isReceiverRoute && <Navbar />}
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/create" element={<CreatePage />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/q/:id" element={<InvitationViewPage />} />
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

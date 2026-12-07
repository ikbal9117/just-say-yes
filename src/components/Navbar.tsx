import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const location = useLocation();
  const { user, authError, clearAuthError, signOutUser } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isCreate = location.pathname === '/create';
  const isDashboard = location.pathname === '/dashboard';
  const isAuthPage =
    location.pathname === '/login' || location.pathname === '/signup';

  return (
    <header className="sticky top-0 z-40 bg-[#FDFBF9]/90 backdrop-blur-md border-b border-[#EFE6E2]">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <Link
          to="/"
          className="font-display text-xl font-bold tracking-tight text-[#1B1418] whitespace-nowrap shrink-0 hover:text-rose-700 transition-colors"
        >
          Just Say Yes!
        </Link>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#65565E]"
        >
          <a
            href="/#how-it-works"
            className="hover:text-[#1B1418] transition-colors whitespace-nowrap shrink-0"
          >
            How It Works
          </a>
          <a
            href="/#templates"
            className="hover:text-[#1B1418] transition-colors whitespace-nowrap shrink-0"
          >
            Templates
          </a>
          <Link
            to="/create"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              isCreate
                ? 'text-rose-700 underline underline-offset-4'
                : 'hover:text-[#1B1418]'
            }`}
          >
            Create
          </Link>
          <Link
            to="/dashboard"
            className={`transition-colors whitespace-nowrap shrink-0 ${
              isDashboard
                ? 'text-rose-700 underline underline-offset-4'
                : 'hover:text-[#1B1418]'
            }`}
          >
            Dashboard
          </Link>
        </nav>

        {/* Zone 3: Auth & Primary action */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {user ? (
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-xl bg-[#1B1418] text-white text-sm font-semibold hover:bg-[#34262E] transition-colors whitespace-nowrap shrink-0"
            >
              {user.displayName?.split(' ')[0] || 'My Account'}
            </Link>
          ) : (
            <>
              {!isAuthPage && (
                <Link
                  to="/login"
                  className="text-sm font-semibold text-[#65565E] hover:text-[#1B1418] transition-colors whitespace-nowrap shrink-0"
                >
                  Log In
                </Link>
              )}
              <Link
                to={isAuthPage ? '/create' : '/signup'}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
              >
                {isAuthPage ? 'Create Invitation' : 'Sign Up'}
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu trigger */}
        <button
          type="button"
          aria-label="Toggle menu"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="md:hidden p-2 rounded-lg text-[#1B1418] hover:bg-rose-50 transition-colors cursor-pointer"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Global auth error banner (never fail silently when sign-in hits popup/domain issues) */}
      {authError && !isAuthPage && !isCreate && !isDashboard && (
        <div
          role="alert"
          className="border-t border-rose-200 bg-rose-50 px-5 py-2.5 text-xs text-rose-900"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss sign-in error"
              className="p-1 rounded hover:bg-rose-100 cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#EFE6E2] bg-[#FDFBF9] px-5 py-4 space-y-3">
          <div className="flex flex-col gap-2.5 text-sm font-medium text-[#65565E]">
            <a
              href="/#how-it-works"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#1B1418]"
            >
              How It Works
            </a>
            <a
              href="/#templates"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#1B1418]"
            >
              Templates
            </a>
            <Link
              to="/create"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#1B1418]"
            >
              Create
            </Link>
            <Link
              to="/dashboard"
              onClick={() => setMobileMenuOpen(false)}
              className="py-1.5 hover:text-[#1B1418]"
            >
              Dashboard
            </Link>
          </div>
          <div className="pt-3 border-t border-[#EFE6E2] flex flex-col gap-2">
            {user ? (
              <>
                <Link
                  to="/dashboard"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center px-4 py-2.5 rounded-xl bg-[#1B1418] text-white text-sm font-semibold"
                >
                  {user.displayName?.split(' ')[0] || 'My Account'}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void signOutUser();
                  }}
                  className="block w-full text-center px-4 py-2.5 rounded-xl border border-[#E6D7D1] bg-white text-[#65565E] text-sm font-semibold cursor-pointer"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center px-4 py-2.5 rounded-xl border border-[#E6D7D1] bg-white text-[#1B1418] text-sm font-semibold"
                >
                  Log In
                </Link>
                <Link
                  to="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block w-full text-center px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

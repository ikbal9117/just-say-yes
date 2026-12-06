import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const location = useLocation();
  const { user, signInWithGoogle, signingIn } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isCreate = location.pathname === '/create';
  const isDashboard = location.pathname === '/dashboard';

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

        {/* Zone 2: 4 clean single-line text navigation links */}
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

        {/* Zone 3: Single primary action */}
        <div className="hidden md:flex items-center shrink-0">
          {isCreate || isDashboard ? (
            user ? (
              <Link
                to="/dashboard"
                className="px-4 py-2 rounded-xl bg-[#1B1418] text-white text-sm font-semibold hover:bg-[#34262E] transition-colors whitespace-nowrap shrink-0"
              >
                {user.displayName?.split(' ')[0] || 'My Links'}
              </Link>
            ) : (
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void signInWithGoogle()}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                {signingIn ? 'Signing In...' : 'Sign In'}
              </button>
            )
          ) : (
            <Link
              to="/create"
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
            >
              Create Invitation
            </Link>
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
          <div className="pt-2 border-t border-[#EFE6E2]">
            <Link
              to="/create"
              onClick={() => setMobileMenuOpen(false)}
              className="block w-full text-center px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold"
            >
              Create Invitation
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}

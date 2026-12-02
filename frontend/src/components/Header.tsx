import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, User, Heart, Settings, LogOut, Bell, ChevronDown } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { BulletinBanner } from './BulletinBanner';
import toast from 'react-hot-toast';

export function Header() {
  const { user, isAuthenticated, logout, isLoading } = useAuth();
  const { favorites, isLoading: favLoading } = useFavorites();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Disconnesso');
    } catch {
      toast.error('Errore durante il logout');
    }
    setUserMenuOpen(false);
  };

  const isHome = location.pathname === '/';

  return (
    <header className="sticky top-0 z-40 bg-white/80 dark:bg-gray-900/80 backdrop-blur-md border-b border-gray-200 dark:border-gray-700">
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8" aria-label="Main navigation">
        <div className="flex h-16 items-center justify-between">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <Link to="/" className="flex items-center gap-2" aria-label="ATM Orario Milano - Home">
              <svg className="h-8 w-8 text-atm-blue-600 dark:text-atm-blue-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 2v20M17 5H7" />
                <circle cx="12" cy="12" r="10" />
              </svg>
              <span className="text-xl font-bold text-gray-900 dark:text-white hidden sm:block">
                ATM Orario
              </span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <div className="hidden md:flex md:items-center md:gap-6">
            <Link
              to="/"
              className={`text-sm font-medium transition-colors ${
                isHome
                  ? 'text-atm-blue-600 dark:text-atm-blue-400'
                  : 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white'
              }`}
            >
              Cerca fermata
            </Link>

            {isAuthenticated && (
              <>
                <Link
                  to="/favorites"
                  className="relative text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                >
                  <Heart className="h-5 w-5 inline-block align-middle mr-1" aria-hidden="true" />
                  Preferiti
                  {favorites.length > 0 && !favLoading && (
                    <span className="absolute -top-1 -right-2 h-5 w-5 text-xs font-bold leading-5 text-white bg-atm-orange-500 rounded-full">
                      {favorites.length > 99 ? '99+' : favorites.length}
                    </span>
                  )}
                </Link>

                <Link
                  to="/settings"
                  className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white"
                >
                  <Settings className="h-5 w-5 inline-block align-middle mr-1" aria-hidden="true" />
                  Impostazioni
                </Link>
              </>
            )}
          </div>

          {/* Right side actions */}
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                  aria-expanded={userMenuOpen}
                  aria-haspopup="true"
                  aria-label="Menu utente"
                >
                  <div className="h-8 w-8 rounded-full bg-atm-blue-100 dark:bg-atm-blue-900/30 flex items-center justify-center">
                    {user?.name ? (
                      <span className="text-sm font-medium text-atm-blue-700 dark:text-atm-blue-300">
                        {user.name.charAt(0).toUpperCase()}
                      </span>
                    ) : (
                      <User className="h-5 w-5 text-atm-blue-600 dark:text-atm-blue-400" aria-hidden="true" />
                    )}
                  </div>
                  <ChevronDown className="h-4 w-4 text-gray-500 hidden sm:block" aria-hidden="true" />
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setUserMenuOpen(false)} aria-hidden="true" />
                    <div className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl bg-white dark:bg-gray-800 shadow-lg ring-1 ring-gray-900/10 dark:ring-white/10 focus:outline-none animate-slide-in z-50">
                      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{user?.name || 'Utente'}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{user?.email}</p>
                      </div>
                      <Link
                        to="/favorites"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <Heart className="h-5 w-5" aria-hidden="true" />
                        I miei preferiti
                      </Link>
                      <Link
                        to="/settings"
                        className="flex items-center gap-3 px-4 py-2.5 text-sm text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <Settings className="h-5 w-5" aria-hidden="true" />
                        Impostazioni
                      </Link>
                      <hr className="my-1 border-gray-200 dark:border-gray-700" />
                      <button
                        onClick={handleLogout}
                        className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20"
                      >
                        <LogOut className="h-5 w-5" aria-hidden="true" />
                        Esci
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="hidden sm:flex sm:items-center sm:gap-2">
                <Link
                  to="/login"
                  className="btn-ghost text-sm px-3 py-1.5"
                >
                  Accedi
                </Link>
                <Link
                  to="/register"
                  className="btn-primary text-sm px-4 py-1.5"
                >
                  Registrati
                </Link>
              </div>
            )}

            {/* Mobile menu button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label={mobileMenuOpen ? 'Chiudi menu' : 'Apri menu'}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation */}
        {mobileMenuOpen && (
          <div id="mobile-menu" className="md:hidden py-4 border-t border-gray-200 dark:border-gray-700 animate-slide-in">
            <div className="flex flex-col gap-2">
              <Link
                to="/"
                className={`px-3 py-2 rounded-lg text-base font-medium ${
                  isHome
                    ? 'bg-atm-blue-50 text-atm-blue-700 dark:bg-atm-blue-900/30 dark:text-atm-blue-300'
                    : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800'
                }`}
                onClick={() => setMobileMenuOpen(false)}
              >
                Cerca fermata
              </Link>

              {isAuthenticated ? (
                <>
                  <Link
                    to="/favorites"
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-base font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Heart className="h-5 w-5" aria-hidden="true" />
                    Preferiti {favorites.length > 0 && !favLoading && (
                      <span className="h-5 w-5 text-xs font-bold leading-5 text-white bg-atm-orange-500 rounded-full">
                        {favorites.length}
                      </span>
                    )}
                  </Link>

                  <Link
                    to="/settings"
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-base font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Settings className="h-5 w-5" aria-hidden="true" />
                    Impostazioni
                  </Link>

                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg text-base font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 w-full text-left"
                  >
                    <LogOut className="h-5 w-5" aria-hidden="true" />
                    Esci
                  </button>
                </>
              ) : (
                <div className="flex flex-col gap-2 pt-2">
                  <Link
                    to="/login"
                    className="btn-outline w-full justify-center"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Accedi
                  </Link>
                  <Link
                    to="/register"
                    className="btn-primary w-full justify-center"
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    Registrati
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </nav>
    </header>
  );
}
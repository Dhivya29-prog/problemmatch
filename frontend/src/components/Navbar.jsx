import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import BrandLogo from './BrandLogo'

export default function Navbar() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [loggingOut, setLoggingOut] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('pm-theme') === 'dark'
  )
  const menuRef = useRef(null)

  useEffect(() => {
    let active = true
    if (!user) {
      return () => {
        active = false
      }
    }
    supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (active) setIsAdmin(!error && data?.role === 'admin')
      })
    return () => {
      active = false
    }
  }, [user])

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const toggleDarkMode = () => {
    const next = !darkMode
    setDarkMode(next)
    localStorage.setItem('pm-theme', next ? 'dark' : 'light')
    window.dispatchEvent(new CustomEvent('pm-theme-change', { detail: next }))
  }

  const showAdmin = Boolean(user && isAdmin)
  const displayName =
    user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'Student'
  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')

  const handleLogout = async () => {
    setLoggingOut(true)
    setMenuOpen(false)
    setMobileOpen(false)
    try {
      await signOut()
      navigate('/login', { replace: true })
    } finally {
      setLoggingOut(false)
    }
  }

  const navLinks = [
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/problems', label: 'Problems' },
    { to: '/recommendations', label: 'Recommendations' },
    { to: '/bookmarks', label: 'Bookmarks' },
  ]
  if (showAdmin) {
    navLinks.push({ to: '/admin', label: 'Admin' })
  }

  const isActive = (path) =>
    location.pathname === path ||
    (path === '/problems' && location.pathname.startsWith('/problems/'))

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur transition-colors ${
        darkMode
          ? 'border-slate-800 bg-slate-900/95 text-slate-100'
          : 'border-slate-200 bg-white/95 text-slate-900'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          to={user ? '/dashboard' : '/login'}
          className="flex items-center gap-2.5 text-lg font-bold tracking-tight"
        >
          <BrandLogo size="md" />
          <span className="bg-gradient-to-r from-[#5145E5] to-purple-600 bg-clip-text text-transparent">
            SolveBridge
          </span>
        </Link>

        {user ? (
          <>
            {/* Desktop Nav */}
            <nav className="hidden items-center gap-1 md:flex">
              {navLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    isActive(link.to)
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : darkMode
                        ? 'text-slate-300 hover:bg-slate-800'
                        : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Right controls: Dark mode + Avatar Menu + Mobile Hamburger */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleDarkMode}
                aria-label="Toggle dark mode"
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                className={`rounded-lg border p-2 text-xs font-medium transition ${
                  darkMode
                    ? 'border-slate-700 bg-slate-800 text-amber-300 hover:bg-slate-700'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {darkMode ? (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m12.728 0l-.707-.707M6.343 6.343l-.707-.707M12 8a4 4 0 100 8 4 4 0 000-8z" />
                  </svg>
                ) : (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>

              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-label="Open account menu"
                  className="flex items-center gap-2 rounded-full border border-transparent p-0.5 transition hover:border-indigo-400"
                >
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                    {initials || 'S'}
                  </span>
                </button>

                {menuOpen && (
                  <div
                    className={`absolute right-0 mt-2 w-48 rounded-xl border p-1.5 shadow-lg ${
                      darkMode
                        ? 'border-slate-700 bg-slate-900 text-slate-100'
                        : 'border-slate-200 bg-white text-slate-900'
                    }`}
                  >
                    <div
                      className={`border-b px-3 py-2 text-xs ${
                        darkMode ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-500'
                      }`}
                    >
                      Signed in as <span className="font-semibold text-indigo-500">{displayName}</span>
                    </div>
                    <Link
                      to="/profile"
                      onClick={() => setMenuOpen(false)}
                      className={`mt-1 block rounded-lg px-3 py-2 text-sm font-medium transition ${
                        darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                      }`}
                    >
                      Student Profile
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      disabled={loggingOut}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-red-500 transition disabled:opacity-60 ${
                        darkMode ? 'hover:bg-slate-800' : 'hover:bg-red-50'
                      }`}
                    >
                      {loggingOut ? 'Logging out...' : 'Logout'}
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                className={`rounded-lg border p-2 md:hidden ${
                  darkMode
                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
            </div>
          </>
        ) : (
          <nav className="flex items-center gap-2">
            <Link
              to="/login"
              className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Login
            </Link>
            <Link
              to="/register"
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white transition hover:bg-indigo-700"
            >
              Register
            </Link>
          </nav>
        )}
      </div>

      {/* Mobile Nav Drawer */}
      {user && mobileOpen && (
        <nav
          className={`border-t px-4 py-3 md:hidden ${
            darkMode ? 'border-slate-800 bg-slate-900' : 'border-slate-200 bg-white'
          }`}
        >
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-2 text-sm font-medium ${
                  isActive(link.to)
                    ? 'bg-indigo-600 text-white'
                    : darkMode
                      ? 'text-slate-300 hover:bg-slate-800'
                      : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        </nav>
      )}
    </header>
  )
}

import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import BrandLogo from '../components/BrandLogo'
import { useAuth } from '../context/AuthContext'

const AUTH_BG_STYLE = {
  backgroundImage:
    'radial-gradient(circle at 12% 18%, rgba(167, 139, 250, 0.38), transparent 46%), radial-gradient(circle at 88% 82%, rgba(99, 102, 241, 0.30), transparent 46%), linear-gradient(135deg, #EDE9FE 0%, #DDD6FE 48%, #C7D2FE 100%)',
}

export default function RegisterPage() {
  const { user, loading, profileComplete, profileLoading, signUp } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (loading || (user && (profileLoading || profileComplete === null))) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-sm font-medium text-slate-600">
          Checking session...
        </div>
      </div>
    )
  }

  if (user) {
    return (
      <Navigate
        to={profileComplete === false ? '/profile' : '/dashboard'}
        replace
      />
    )
  }

  const validate = () => {
    if (!fullName.trim()) {
      return 'Please enter your full name.'
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Please enter a valid email address.'
    }
    if (password.length < 6) {
      return 'Password must be at least 6 characters long.'
    }
    return ''
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    setSubmitting(true)
    try {
      const data = await signUp({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
      })

      if (data.session) {
        navigate('/profile', { replace: true })
      } else {
        setSuccess(
          'Registration successful! Please check your email to confirm your account, then log in.'
        )
        setFullName('')
        setEmail('')
        setPassword('')
      }
    } catch (err) {
      setError(err?.message || 'Registration failed. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      style={AUTH_BG_STYLE}
      className="flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 sm:px-6"
    >
      <div className="w-full max-w-[440px]">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center justify-center gap-3">
            <BrandLogo size="lg" />
            <h1 className="text-3xl font-extrabold tracking-tight text-[#0F1733]">
              SolveBridge
            </h1>
          </div>
          <p className="mt-2.5 text-sm font-medium text-[#3F4668]">
            Connecting real-world challenges with student talent.
          </p>
        </div>

        <div className="rounded-3xl border border-white/80 bg-white/95 p-7 shadow-[0_20px_60px_-15px_rgba(67,56,202,0.22)] backdrop-blur-sm sm:p-9">
          <div className="mb-7">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F1733]">
              Create your account
            </h2>
            <p className="mt-1.5 text-sm text-[#565E7E]">
              Discover real-world problem statements tailored to your skills.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {success && (
            <div
              role="status"
              className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700"
            >
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label
                htmlFor="fullName"
                className="block text-sm font-semibold text-[#0F1733]"
              >
                Full name
              </label>
              <input
                id="fullName"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ada Lovelace"
                className="mt-1.5 w-full rounded-xl border border-[#D4D8EC] bg-[#F6F7FD] px-4 py-3 text-sm text-[#0F1733] placeholder-[#8A92B2] outline-none transition hover:border-[#A5ADF0] focus:border-[#5145E5] focus:bg-white focus:ring-4 focus:ring-[#5145E5]/15"
              />
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-semibold text-[#0F1733]"
              >
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.edu"
                className="mt-1.5 w-full rounded-xl border border-[#D4D8EC] bg-[#F6F7FD] px-4 py-3 text-sm text-[#0F1733] placeholder-[#8A92B2] outline-none transition hover:border-[#A5ADF0] focus:border-[#5145E5] focus:bg-white focus:ring-4 focus:ring-[#5145E5]/15"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-semibold text-[#0F1733]"
              >
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1.5 w-full rounded-xl border border-[#D4D8EC] bg-[#F6F7FD] px-4 py-3 text-sm text-[#0F1733] placeholder-[#8A92B2] outline-none transition hover:border-[#A5ADF0] focus:border-[#5145E5] focus:bg-white focus:ring-4 focus:ring-[#5145E5]/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-xl bg-gradient-to-r from-[#5145E5] to-[#6D28D9] px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-[#5145E5]/25 transition duration-150 hover:-translate-y-0.5 hover:from-[#4338CA] hover:to-[#5B21B6] hover:shadow-xl hover:shadow-[#5145E5]/30 focus:outline-none focus:ring-4 focus:ring-[#5145E5]/25 active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Creating account...' : 'Create account'}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-[#565E7E]">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#5145E5] transition hover:text-[#3730A3] hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}

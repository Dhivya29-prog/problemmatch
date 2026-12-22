import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import {
  addBookmark,
  fetchUserBookmarkIds,
  removeBookmark,
} from '../lib/bookmarks'
import { getCached, setCached } from '../lib/cache'
import { supabase } from '../lib/supabaseClient'

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000'

const MATCH_THRESHOLD = 10
const DONUT_COLORS = [
  '#4f46e5',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
]

function buildTopCounts(items, getKey, limit = 6) {
  const counts = new Map()
  items.forEach((item) => {
    const key = getKey(item)
    if (!key) return
    counts.set(key, (counts.get(key) || 0) + 1)
  })
  return Array.from(counts.entries())
    .map(([label, count]) => ({ label, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
}

function useCountUp(target, duration = 450) {
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (target <= 0) return
    let frameId
    const start = performance.now()
    const step = (now) => {
      const progress = Math.min((now - start) / duration, 1)
      setValue(Math.round(progress * target))
      if (progress < 1) {
        frameId = requestAnimationFrame(step)
      }
    }
    frameId = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frameId)
  }, [target, duration])

  return target <= 0 ? 0 : value
}

export default function DashboardPage() {
  const { user, session } = useAuth()
  const navigate = useNavigate()

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem('pm-theme') === 'dark'
  )
  const [hoveredDomain, setHoveredDomain] = useState(null)
  const [hoveredOrg, setHoveredOrg] = useState(null)

  const [problems, setProblems] = useState([])
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set())
  const [profile, setProfile] = useState(null)
  const [skillsCount, setSkillsCount] = useState(0)

  const [recommendations, setRecommendations] = useState([])
  const [profileComplete, setProfileComplete] = useState(true)
  const [recError, setRecError] = useState('')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [togglingId, setTogglingId] = useState(null)

  useEffect(() => {
    const onThemeChange = (e) => setDarkMode(Boolean(e.detail))
    window.addEventListener('pm-theme-change', onThemeChange)
    return () => window.removeEventListener('pm-theme-change', onThemeChange)
  }, [])

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      if (!user) return
      setLoading(true)
      setError('')
      setRecError('')

      try {
        const [problemsRes, bookmarksSet, profileRes, profileSkillsRes] =
          await Promise.all([
            supabase
              .from('problems')
              .select('id, title, organization, status, dataset_badge, created_at, domains(name)')
              .order('created_at', { ascending: false }),
            fetchUserBookmarkIds(user.id),
            supabase
              .from('profiles')
              .select('full_name, institution, education, bio, domains_of_interest')
              .eq('id', user.id)
              .maybeSingle(),
            supabase
              .from('profile_skills')
              .select('id', { count: 'exact', head: true })
              .eq('profile_id', user.id),
          ])

        if (!active) return
        if (problemsRes.error) throw problemsRes.error
        if (profileRes.error) throw profileRes.error

        setProblems(problemsRes.data || [])
        setBookmarkedIds(bookmarksSet)
        setProfile(profileRes.data)
        setSkillsCount(profileSkillsRes.count || 0)

        if (session?.access_token) {
          const recCacheKey = `sb_recs_${user.id}`
          const cachedRecs = getCached(recCacheKey)
          if (cachedRecs) {
            setProfileComplete(cachedRecs.profile_complete !== false)
            setRecommendations(cachedRecs.recommendations || [])
          } else {
            try {
              const res = await fetch(`${API_BASE_URL}/api/recommendations`, {
                headers: {
                  Authorization: `Bearer ${session.access_token}`,
                },
              })
              const payload = await res.json().catch(() => ({}))
              if (!active) return
              if (!res.ok) {
                setRecError(payload.detail || 'Could not load recommendations.')
              } else {
                setCached(recCacheKey, payload)
                setProfileComplete(payload.profile_complete !== false)
                setRecommendations(payload.recommendations || [])
              }
            } catch {
              if (active) {
                setRecError(
                  'Recommendation service is offline. Start FastAPI on port 8000 to view personalized matches.'
                )
              }
            }
          }
        }
      } catch (err) {
        if (active) {
          setError(err?.message || 'Failed to load dashboard data.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDashboard()
    return () => {
      active = false
    }
  }, [user, session])

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Student'

  const completion = useMemo(() => {
    const checks = [
      Boolean(profile?.full_name?.trim()),
      Boolean(profile?.institution?.trim()),
      Boolean(profile?.education?.trim()),
      Boolean(profile?.bio?.trim()),
      skillsCount > 0,
      (profile?.domains_of_interest || []).length > 0,
    ]
    const done = checks.filter(Boolean).length
    return {
      done,
      total: checks.length,
      percent: Math.round((done / checks.length) * 100),
    }
  }, [profile, skillsCount])

  const [sevenDaysAgo] = useState(
    () => Date.now() - 7 * 24 * 60 * 60 * 1000
  )

  const newlyAddedCount = useMemo(() => {
    return problems.filter((p) => {
      const ts = new Date(p.created_at).getTime()
      return !Number.isNaN(ts) && ts >= sevenDaysAgo
    }).length
  }, [problems, sevenDaysAgo])

  const qualifiedRecommendations = useMemo(
    () => recommendations.filter((r) => r.match_percentage >= MATCH_THRESHOLD),
    [recommendations]
  )

  const topRecommendations = useMemo(
    () => qualifiedRecommendations.slice(0, 5),
    [qualifiedRecommendations]
  )

  const domainChart = useMemo(
    () => buildTopCounts(problems, (p) => p.domains?.name, 6),
    [problems]
  )

  const domainSegments = useMemo(() => {
    const total = domainChart.reduce((acc, d) => acc + d.count, 0)
    if (!total) return []
    const circumference = 2 * Math.PI * 52
    let offset = 0
    return domainChart.map((item, idx) => {
      const fraction = item.count / total
      const dash = fraction * circumference
      const seg = {
        ...item,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        dash,
        gap: circumference - dash,
        offset,
        percent: Math.round(fraction * 100),
      }
      offset += dash
      return seg
    })
  }, [domainChart])

  const orgChart = useMemo(
    () => buildTopCounts(problems, (p) => p.organization, 6),
    [problems]
  )

  const animatedTotal = useCountUp(loading ? 0 : problems.length)
  const animatedRecommended = useCountUp(loading ? 0 : qualifiedRecommendations.length)
  const animatedBookmarked = useCountUp(loading ? 0 : bookmarkedIds.size)
  const animatedNew = useCountUp(loading ? 0 : newlyAddedCount)

  const handleToggleBookmark = async (problemId) => {
    if (!user) return
    setTogglingId(problemId)
    const isBookmarked = bookmarkedIds.has(problemId)
    try {
      if (isBookmarked) {
        await removeBookmark(user.id, problemId)
        setBookmarkedIds((prev) => {
          const next = new Set(prev)
          next.delete(problemId)
          return next
        })
      } else {
        await addBookmark(user.id, problemId)
        setBookmarkedIds((prev) => new Set(prev).add(problemId))
      }
    } catch (err) {
      setError(err?.message || 'Failed to update bookmark.')
    } finally {
      setTogglingId(null)
    }
  }

  const surface = darkMode
    ? 'border-slate-800 bg-slate-900 text-slate-100'
    : 'border-slate-200 bg-white text-slate-900'
  const mutedText = darkMode ? 'text-slate-400' : 'text-slate-600'
  const trackBg = darkMode ? 'bg-slate-800' : 'bg-slate-200'
  const subtleCard = darkMode
    ? 'border-slate-800 bg-slate-950/60'
    : 'border-slate-200 bg-slate-50'

  return (
    <div
      className={`min-h-[calc(100vh-4rem)] transition-colors ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
      }`}
    >
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Compact Welcome Banner (no email) */}
        <div
          className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border px-6 py-5 shadow-sm ${
            darkMode
              ? 'border-indigo-900/60 bg-gradient-to-r from-slate-900 via-indigo-950/60 to-purple-950/40 text-slate-100'
              : 'border-indigo-100 bg-gradient-to-r from-indigo-50/90 via-white to-purple-50/70 text-slate-900'
          }`}
        >
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              Welcome back, {displayName}
            </h1>
            <p className={`mt-1 text-xs sm:text-sm ${mutedText}`}>
              Connecting real-world challenges with student talent.
            </p>
          </div>
          <Link
            to="/problems"
            className="rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm shadow-indigo-500/20 transition hover:from-indigo-700 hover:to-purple-700"
          >
            Browse Explorer
          </Link>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className={`h-24 animate-pulse rounded-2xl border p-5 ${surface}`}
              />
            ))}
          </div>
        ) : (
          <>
            {/* Profile Completion Card — hidden at 100% */}
            {completion.percent < 100 && (
              <div className={`rounded-2xl border p-5 shadow-sm ${surface}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold">
                      Complete Your Profile ({completion.percent}%)
                    </h2>
                    <p className={`text-xs ${mutedText}`}>
                      {completion.done} of {completion.total} profile sections filled — add skills and domains for sharper recommendations.
                    </p>
                  </div>
                  <Link
                    to="/profile"
                    className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700"
                  >
                    Update Profile
                  </Link>
                </div>
                <div className={`mt-3 h-2.5 w-full overflow-hidden rounded-full ${trackBg}`}>
                  <div
                    className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                    style={{ width: `${completion.percent}%` }}
                  />
                </div>
              </div>
            )}

            {/* 4 Clickable Stat Cards with Icons & Count-Up */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                to="/problems"
                className={`flex items-center justify-between rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md ${surface}`}
              >
                <div>
                  <p className={`text-xs font-medium ${mutedText}`}>
                    Total Problems
                  </p>
                  <p className="mt-1.5 text-3xl font-bold">{animatedTotal}</p>
                </div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                  </svg>
                </span>
              </Link>

              <Link
                to="/recommendations"
                className={`flex items-center justify-between rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md ${surface}`}
              >
                <div>
                  <p className={`text-xs font-medium ${mutedText}`}>
                    Recommended ({MATCH_THRESHOLD}%+)
                  </p>
                  <p className="mt-1.5 text-3xl font-bold text-indigo-500">
                    {animatedRecommended}
                  </p>
                </div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                  </svg>
                </span>
              </Link>

              <Link
                to="/bookmarks"
                className={`flex items-center justify-between rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md ${surface}`}
              >
                <div>
                  <p className={`text-xs font-medium ${mutedText}`}>
                    Bookmarked
                  </p>
                  <p className="mt-1.5 text-3xl font-bold text-emerald-500">
                    {animatedBookmarked}
                  </p>
                </div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                  </svg>
                </span>
              </Link>

              <Link
                to="/problems"
                className={`flex items-center justify-between rounded-2xl border p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-400 hover:shadow-md ${surface}`}
              >
                <div>
                  <p className={`text-xs font-medium ${mutedText}`}>
                    Newly Added (7d)
                  </p>
                  <p className="mt-1.5 text-3xl font-bold">{animatedNew}</p>
                </div>
                <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </span>
              </Link>
            </div>

            {/* Top 5 Recommendations — near the top */}
            <section className={`rounded-2xl border p-5 shadow-sm ${surface}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">
                    Top 5 Recommendations
                  </h2>
                  <p className={`text-xs ${mutedText}`}>
                    Matches scoring {MATCH_THRESHOLD}%+ based on your skills and domains of interest.
                  </p>
                </div>
                <Link
                  to="/recommendations"
                  className="text-xs font-semibold text-indigo-500 hover:text-indigo-400"
                >
                  View All Matches →
                </Link>
              </div>

              {recError ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                  {recError}
                </div>
              ) : !profileComplete ? (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-5 text-center">
                  <p className="text-sm font-medium text-amber-900">
                    Complete your profile with skills and domains of interest to unlock personalized matches.
                  </p>
                  <Link
                    to="/profile"
                    className="mt-3 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Complete Profile
                  </Link>
                </div>
              ) : topRecommendations.length === 0 ? (
                <p className={`mt-4 text-sm ${mutedText}`}>
                  No problems currently score {MATCH_THRESHOLD}% or higher for your profile. Try adding more skills or domains.
                </p>
              ) : (
                <div className="mt-4 space-y-3">
                  {topRecommendations.map((item) => {
                    const isBookmarked = bookmarkedIds.has(item.id)
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl border p-4 transition duration-200 hover:border-indigo-400 hover:shadow-sm ${subtleCard}`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-semibold text-indigo-500">
                                {item.organization}
                              </span>
                              <span className={`text-xs ${mutedText}`}>•</span>
                              <span className={`text-xs ${mutedText}`}>
                                {item.domain}
                              </span>
                              {item.status && item.status !== 'Closed' && (
                                <>
                                  <span className={`text-xs ${mutedText}`}>•</span>
                                  <span className="rounded bg-slate-200/80 px-2 py-0.5 text-xs font-medium text-slate-700">
                                    {item.status_label || item.status}
                                  </span>
                                </>
                              )}
                            </div>
                            <h3 className="text-sm font-semibold">
                              <Link
                                to={`/problems/${item.id}`}
                                className="hover:text-indigo-500"
                              >
                                {item.title}
                              </Link>
                            </h3>
                            {item.reason && (
                              <p className="text-xs text-indigo-500">
                                {item.reason}
                              </p>
                            )}
                          </div>

                          <div className="flex shrink-0 flex-wrap items-center gap-2">
                            <span className="rounded-full bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white">
                              {item.match_percentage}% Match
                            </span>
                            <DatasetBadge badge={item.dataset_badge} />
                            <button
                              type="button"
                              disabled={togglingId === item.id}
                              onClick={() => handleToggleBookmark(item.id)}
                              className={`rounded-lg border px-3 py-1 text-xs font-medium transition disabled:opacity-60 ${
                                isBookmarked
                                  ? 'border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                                  : darkMode
                                    ? 'border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700'
                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </section>

            {/* Charts: Donut for Domains & Horizontal Bars for Organizations */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Donut Chart — Domains */}
              <section className={`rounded-2xl border p-5 shadow-sm ${surface}`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">
                    Problems by Domain
                  </h2>
                  <span className={`text-xs ${mutedText}`}>
                    Click to filter Explorer
                  </span>
                </div>

                {domainSegments.length === 0 ? (
                  <p className={`mt-4 text-sm ${mutedText}`}>
                    No problem domains available yet.
                  </p>
                ) : (
                  <div className="mt-5 flex flex-col items-center gap-6 sm:flex-row">
                    <div className="relative flex shrink-0 items-center justify-center">
                      <svg
                        width="148"
                        height="148"
                        viewBox="0 0 140 140"
                        className="-rotate-90"
                      >
                        {domainSegments.map((seg) => (
                          <circle
                            key={seg.label}
                            cx="70"
                            cy="70"
                            r="52"
                            fill="transparent"
                            stroke={seg.color}
                            strokeWidth="22"
                            strokeDasharray={`${seg.dash} ${seg.gap}`}
                            strokeDashoffset={-seg.offset}
                            onMouseEnter={() => setHoveredDomain(seg)}
                            onMouseLeave={() => setHoveredDomain(null)}
                            onClick={() =>
                              navigate(
                                `/problems?domain=${encodeURIComponent(seg.label)}`
                              )
                            }
                            className="cursor-pointer transition-opacity hover:opacity-80"
                          >
                            <title>{`${seg.label}: ${seg.count} (${seg.percent}%)`}</title>
                          </circle>
                        ))}
                      </svg>
                      <div className="pointer-events-none absolute text-center">
                        <p className="text-xs font-bold">
                          {hoveredDomain ? hoveredDomain.count : problems.length}
                        </p>
                        <p className={`max-w-[76px] truncate text-[10px] ${mutedText}`}>
                          {hoveredDomain ? hoveredDomain.label : 'Total'}
                        </p>
                      </div>
                    </div>

                    <div className="w-full space-y-1.5">
                      {domainSegments.map((seg) => (
                        <button
                          key={seg.label}
                          type="button"
                          onMouseEnter={() => setHoveredDomain(seg)}
                          onMouseLeave={() => setHoveredDomain(null)}
                          onClick={() =>
                            navigate(
                              `/problems?domain=${encodeURIComponent(seg.label)}`
                            )
                          }
                          title={`Filter Explorer by ${seg.label} (${seg.count})`}
                          className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition ${
                            darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2 truncate pr-2 font-medium">
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: seg.color }}
                            />
                            <span className="truncate">{seg.label}</span>
                          </span>
                          <span className={`shrink-0 ${mutedText}`}>
                            {seg.count} ({seg.percent}%)
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>

              {/* Horizontal Bars — Organizations */}
              <section className={`rounded-2xl border p-5 shadow-sm ${surface}`}>
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold">
                    Top Organizations
                  </h2>
                  <span className={`text-xs ${mutedText}`}>
                    Click a bar to filter
                  </span>
                </div>

                {orgChart.length === 0 ? (
                  <p className={`mt-4 text-sm ${mutedText}`}>
                    No organizations available yet.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {orgChart.map((item) => {
                      const max = orgChart[0].count || 1
                      const widthPct = Math.max(
                        8,
                        Math.round((item.count / max) * 100)
                      )
                      const isHovered = hoveredOrg === item.label
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onMouseEnter={() => setHoveredOrg(item.label)}
                          onMouseLeave={() => setHoveredOrg(null)}
                          onClick={() =>
                            navigate(
                              `/problems?organization=${encodeURIComponent(item.label)}`
                            )
                          }
                          title={`${item.label}: ${item.count} problem(s)`}
                          className={`group relative block w-full rounded-lg p-1.5 text-left transition ${
                            darkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-medium">
                            <span className="truncate pr-2 group-hover:text-emerald-500">
                              {item.label}
                            </span>
                            <span>
                              {item.count}
                              {isHovered ? ' problems' : ''}
                            </span>
                          </div>
                          <div className={`mt-1.5 h-2.5 w-full overflow-hidden rounded-full ${trackBg}`}>
                            <div
                              className="h-full rounded-full bg-emerald-600 transition-all duration-300 group-hover:bg-emerald-500"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

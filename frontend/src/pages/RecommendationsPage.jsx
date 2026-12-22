import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import { getCached, setCached } from '../lib/cache'

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function RecommendationsPage() {
  const { session, user } = useAuth()
  const cacheKey = user ? `sb_recs_${user.id}` : null
  const cached = cacheKey ? getCached(cacheKey) : null

  const [recommendations, setRecommendations] = useState(
    () => cached?.recommendations || []
  )
  const [profileComplete, setProfileComplete] = useState(
    () => cached?.profile_complete !== false
  )
  const [infoMessage, setInfoMessage] = useState(() => cached?.message || '')
  const [loading, setLoading] = useState(() => !cached)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadRecommendations() {
      if (!session?.access_token) return
      const existing = cacheKey ? getCached(cacheKey) : null
      if (existing) {
        setProfileComplete(existing.profile_complete !== false)
        setInfoMessage(existing.message || '')
        setRecommendations(existing.recommendations || [])
        setLoading(false)
        return
      }

      setLoading(true)
      setError('')

      try {
        const res = await fetch(`${API_BASE_URL}/api/recommendations`, {
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        })

        const payload = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(
            payload.detail || 'Failed to fetch recommendations.'
          )
        }

        if (!active) return
        if (cacheKey) {
          setCached(cacheKey, payload)
        }
        setProfileComplete(payload.profile_complete !== false)
        setInfoMessage(payload.message || '')
        setRecommendations(payload.recommendations || [])
      } catch (err) {
        if (active) {
          setError(
            err?.message ||
              'Could not load recommendations. Ensure the FastAPI backend is running.'
          )
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadRecommendations()
    return () => {
      active = false
    }
  }, [session, cacheKey])

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200/70" />
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-36 animate-pulse rounded-2xl bg-slate-200/70" />
        ))}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Personalized Recommendations
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Problems ranked by TF-IDF similarity against your skills and domains of interest.
          </p>
        </div>
        <Link
          to="/profile"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600"
        >
          Update Profile
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          {error}
        </div>
      )}

      {!error && !profileComplete && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-8 text-center shadow-sm">
          <h2 className="text-base font-semibold text-amber-900">
            Complete Your Student Profile
          </h2>
          <p className="mt-1.5 text-sm text-amber-800">
            {infoMessage ||
              'Add your skills and domains of interest so SolveBridge can recommend relevant problems.'}
          </p>
          <Link
            to="/profile"
            className="mt-4 inline-flex rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-purple-700"
          >
            Go to Profile
          </Link>
        </div>
      )}

      {!error && profileComplete && recommendations.length === 0 && (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-slate-600">
            {infoMessage || 'No problem recommendations are available yet.'}
          </p>
          <Link
            to="/problems"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:text-purple-600"
          >
            Browse Problem Explorer →
          </Link>
        </div>
      )}

      {recommendations.length > 0 && (
        <div className="grid gap-4">
          {recommendations.map((item) => (
            <article
              key={item.id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {item.organization}
                    </span>
                    <span className="text-xs text-slate-300">•</span>
                    <span className="rounded-md bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
                      {item.domain}
                    </span>
                    {item.status && item.status !== 'Closed' && (
                      <>
                        <span className="text-xs text-slate-300">•</span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {item.status_label || item.status}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-lg font-semibold leading-snug text-slate-900">
                    <Link
                      to={`/problems/${item.id}`}
                      className="transition hover:text-indigo-600"
                    >
                      {item.title}
                    </Link>
                  </h2>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gradient-to-r from-indigo-600 to-purple-600 px-3 py-1 text-xs font-semibold text-white shadow-sm">
                    {item.match_percentage}% Match
                  </span>
                  <DatasetBadge badge={item.dataset_badge} />
                </div>
              </div>

              {item.reason && (
                <p className="mt-2.5 rounded-lg bg-indigo-50/70 px-3 py-1.5 text-xs font-medium text-indigo-700">
                  Why it matches: {item.reason}
                </p>
              )}

              <p className="mt-2.5 line-clamp-2 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>

              <div className="mt-4 grid gap-3 border-t border-slate-100 pt-3.5 sm:grid-cols-2">
                <div>
                  <span className="text-xs font-semibold text-emerald-700">
                    Matched Skills
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {item.matched_skills.length > 0 ? (
                      item.matched_skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">None yet</span>
                    )}
                  </div>
                </div>

                <div>
                  <span className="text-xs font-semibold text-slate-700">
                    Missing Skills
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {item.missing_skills.length > 0 ? (
                      item.missing_skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs text-slate-600"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-medium text-emerald-700">
                        All required skills matched
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

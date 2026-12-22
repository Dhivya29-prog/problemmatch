import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000'

export default function RecommendationsPage() {
  const { session } = useAuth()

  const [recommendations, setRecommendations] = useState([])
  const [profileComplete, setProfileComplete] = useState(true)
  const [infoMessage, setInfoMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadRecommendations() {
      if (!session?.access_token) return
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
  }, [session])

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm font-medium text-slate-600">
          Calculating personalized recommendations...
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Personalized Recommendations
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Problems ranked by TF-IDF similarity against your skills and domains of interest.
          </p>
        </div>
        <Link
          to="/profile"
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Update Profile
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {!error && !profileComplete && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center">
          <h2 className="text-base font-semibold text-amber-900">
            Complete Your Student Profile
          </h2>
          <p className="mt-1 text-sm text-amber-800">
            {infoMessage ||
              'Add your skills and domains of interest so ProblemMatch can recommend relevant problems.'}
          </p>
          <Link
            to="/profile"
            className="mt-4 inline-flex rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            Go to Profile
          </Link>
        </div>
      )}

      {!error && profileComplete && recommendations.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            {infoMessage || 'No problem recommendations are available yet.'}
          </p>
          <Link
            to="/problems"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-700"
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
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {item.organization}
                    </span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-600">{item.domain}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                      {item.status_label || item.status}
                    </span>
                  </div>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">
                    <Link
                      to={`/problems/${item.id}`}
                      className="hover:text-indigo-600"
                    >
                      {item.title}
                    </Link>
                  </h2>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <span className="rounded-full bg-indigo-600 px-3 py-1 text-xs font-semibold text-white">
                    {item.match_percentage}% Match
                  </span>
                  <DatasetBadge badge={item.dataset_badge} />
                </div>
              </div>

              {item.reason && (
                <p className="mt-2 text-xs font-medium text-indigo-700">
                  Why it matches: {item.reason}
                </p>
              )}

              <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                {item.description}
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-xs font-semibold text-emerald-700">
                    Matched Skills
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {item.matched_skills.length > 0 ? (
                      item.matched_skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">None yet</span>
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
                          className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-emerald-700">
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

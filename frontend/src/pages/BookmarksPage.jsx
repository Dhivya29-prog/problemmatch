import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import { removeBookmark } from '../lib/bookmarks'
import { clearCached, getCached, setCached } from '../lib/cache'
import { displayValue } from '../lib/formatters'
import { supabase } from '../lib/supabaseClient'

export default function BookmarksPage() {
  const { user } = useAuth()
  const cacheKey = user ? `sb_bookmarks_${user.id}` : null
  const cached = cacheKey ? getCached(cacheKey) : null

  const [bookmarks, setBookmarks] = useState(() => cached || [])
  const [loading, setLoading] = useState(() => !cached)
  const [error, setError] = useState('')
  const [removingId, setRemovingId] = useState(null)

  useEffect(() => {
    let active = true

    async function loadBookmarks() {
      if (!user) return
      const existing = cacheKey ? getCached(cacheKey) : null
      if (!existing) {
        setLoading(true)
      }
      setError('')

      try {
        const { data, error: fetchError } = await supabase
          .from('bookmarks')
          .select(
            'id, problem_id, created_at, problems(id, title, organization, status, dataset_badge, domains(id, name))'
          )
          .eq('profile_id', user.id)
          .order('created_at', { ascending: false })

        if (!active) return
        if (fetchError) throw fetchError

        const filtered = (data || []).filter((row) => row.problems)
        if (cacheKey) setCached(cacheKey, filtered)
        setBookmarks(filtered)
      } catch (err) {
        if (active) {
          setError(err?.message || 'Failed to load bookmarks.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadBookmarks()
    return () => {
      active = false
    }
  }, [user, cacheKey])

  const handleRemove = async (problemId) => {
    if (!user) return
    setRemovingId(problemId)
    setError('')

    try {
      await removeBookmark(user.id, problemId)
      setBookmarks((prev) => {
        const next = prev.filter((item) => item.problem_id !== problemId)
        if (cacheKey) setCached(cacheKey, next)
        return next
      })
      clearCached(`sb_recs_${user.id}`)
    } catch (err) {
      setError(err?.message || 'Failed to remove bookmark.')
    } finally {
      setRemovingId(null)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 px-4 py-8 sm:px-6">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200/70" />
        {[1, 2].map((n) => (
          <div key={n} className="h-24 animate-pulse rounded-2xl bg-slate-200/70" />
        ))}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Bookmarked Problems
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Problems you have saved for quick review and follow-up.
          </p>
        </div>
        <Link
          to="/problems"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600"
        >
          Browse Problems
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

      {bookmarks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-slate-600">
            You have not bookmarked any problem statements yet.
          </p>
          <Link
            to="/problems"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:text-purple-600"
          >
            Explore Problems →
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {bookmarks.map(({ id, problem_id, problems: problem }) => (
            <article
              key={id}
              className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {displayValue(problem.organization)}
                    </span>
                    <span className="text-xs text-slate-300">•</span>
                    <span className="rounded-md bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
                      {displayValue(problem.domains?.name)}
                    </span>
                    {problem.status && problem.status !== 'Closed' && (
                      <>
                        <span className="text-xs text-slate-300">•</span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {displayValue(problem.status)}
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-lg font-semibold leading-snug text-slate-900">
                    <Link
                      to={`/problems/${problem_id}`}
                      className="transition hover:text-indigo-600"
                    >
                      {problem.title}
                    </Link>
                  </h2>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <DatasetBadge badge={problem.dataset_badge} />
                  <button
                    type="button"
                    disabled={removingId === problem_id}
                    onClick={() => handleRemove(problem_id)}
                    className="rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-60"
                  >
                    {removingId === problem_id ? 'Removing...' : 'Remove'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

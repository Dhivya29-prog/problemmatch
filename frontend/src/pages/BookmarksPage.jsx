import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import { removeBookmark } from '../lib/bookmarks'
import { displayValue } from '../lib/formatters'
import { supabase } from '../lib/supabaseClient'

export default function BookmarksPage() {
  const { user } = useAuth()

  const [bookmarks, setBookmarks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [removingId, setRemovingId] = useState(null)

  useEffect(() => {
    let active = true

    async function loadBookmarks() {
      if (!user) return
      setLoading(true)
      setError('')

      try {
        const { data, error: fetchError } = await supabase
          .from('bookmarks')
          .select('id, problem_id, created_at, problems(*, domains(id, name))')
          .eq('profile_id', user.id)
          .order('created_at', { ascending: false })

        if (!active) return
        if (fetchError) throw fetchError

        setBookmarks((data || []).filter((row) => row.problems))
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
  }, [user])

  const handleRemove = async (problemId) => {
    if (!user) return
    setRemovingId(problemId)
    setError('')

    try {
      await removeBookmark(user.id, problemId)
      setBookmarks((prev) =>
        prev.filter((item) => item.problem_id !== problemId)
      )
    } catch (err) {
      setError(err?.message || 'Failed to remove bookmark.')
    } finally {
      setRemovingId(null)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm font-medium text-slate-600">
          Loading saved bookmarks...
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Bookmarked Problems
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Problems you have saved for review.
          </p>
        </div>
        <Link
          to="/problems"
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Browse Problems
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

      {bookmarks.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            You have not bookmarked any problem statements yet.
          </p>
          <Link
            to="/problems"
            className="mt-3 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Explore Problems →
          </Link>
        </div>
      ) : (
        <div className="grid gap-4">
          {bookmarks.map(({ id, problem_id, problems: problem }) => (
            <article
              key={id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <span className="text-xs font-semibold text-indigo-600">
                    {displayValue(problem.organization)}
                  </span>
                  <h2 className="mt-1 text-lg font-semibold text-slate-900">
                    <Link
                      to={`/problems/${problem_id}`}
                      className="hover:text-indigo-600"
                    >
                      {problem.title}
                    </Link>
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">
                    Domain: {displayValue(problem.domains?.name)} • Status:{' '}
                    {displayValue(problem.status)}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <DatasetBadge badge={problem.dataset_badge} />
                  <button
                    type="button"
                    disabled={removingId === problem_id}
                    onClick={() => handleRemove(problem_id)}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 transition hover:bg-red-100 disabled:opacity-60"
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

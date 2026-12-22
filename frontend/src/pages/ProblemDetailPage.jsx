import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import {
  addBookmark,
  fetchUserBookmarkIds,
  removeBookmark,
} from '../lib/bookmarks'
import { displayValue, isValidHttpUrl } from '../lib/formatters'
import { supabase } from '../lib/supabaseClient'

export default function ProblemDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()

  const [problem, setProblem] = useState(null)
  const [isBookmarked, setIsBookmarked] = useState(false)
  const [loading, setLoading] = useState(true)
  const [toggling, setToggling] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadDetail() {
      if (!user || !id) return
      setLoading(true)
      setError('')

      try {
        const [problemRes, bookmarksSet] = await Promise.all([
          supabase
            .from('problems')
            .select('*, domains(id, name)')
            .eq('id', id)
            .maybeSingle(),
          fetchUserBookmarkIds(user.id),
        ])

        if (!active) return
        if (problemRes.error) throw problemRes.error

        setProblem(problemRes.data)
        setIsBookmarked(bookmarksSet.has(id))
      } catch (err) {
        if (active) {
          setError(err?.message || 'Failed to load problem details.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadDetail()
    return () => {
      active = false
    }
  }, [user, id])

  const handleToggleBookmark = async () => {
    if (!user || !problem) return
    setToggling(true)
    setError('')

    try {
      if (isBookmarked) {
        await removeBookmark(user.id, problem.id)
        setIsBookmarked(false)
      } else {
        await addBookmark(user.id, problem.id)
        setIsBookmarked(true)
      }
    } catch (err) {
      setError(err?.message || 'Failed to update bookmark.')
    } finally {
      setToggling(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm font-medium text-slate-600">
          Loading problem details...
        </p>
      </div>
    )
  }

  if (!problem) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            {error || 'Problem statement not found.'}
          </p>
          <Link
            to="/problems"
            className="mt-4 inline-block text-sm font-semibold text-indigo-600 hover:text-indigo-700"
          >
            ← Back to Problem Explorer
          </Link>
        </div>
      </div>
    )
  }

  const sourceLinkValid = isValidHttpUrl(problem.source_link)
  const datasetLinkValid = isValidHttpUrl(problem.dataset_link)

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link
        to="/problems"
        className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
      >
        ← Back to Problem Explorer
      </Link>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-indigo-600">
              {displayValue(problem.organization)}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {problem.title}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <DatasetBadge badge={problem.dataset_badge} />
            <button
              type="button"
              disabled={toggling}
              onClick={handleToggleBookmark}
              className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                isBookmarked
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isBookmarked ? 'Remove Bookmark' : 'Bookmark'}
            </button>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Description</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
              {displayValue(problem.description)}
            </p>
          </div>

          <dl className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-slate-500">Domain</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {displayValue(problem.domains?.name)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Status</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {displayValue(problem.status)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Publication Date
              </dt>
              <dd className="mt-1 text-sm text-slate-900">
                {displayValue(problem.publication_date)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Deadline</dt>
              <dd className="mt-1 text-sm text-slate-900">
                {displayValue(problem.deadline)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Source Link</dt>
              <dd className="mt-1 text-sm">
                {sourceLinkValid ? (
                  <a
                    href={problem.source_link}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-indigo-600 underline hover:text-indigo-700"
                  >
                    Open Source
                  </a>
                ) : (
                  <span className="text-slate-700">Not available</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Dataset Name & Link
              </dt>
              <dd className="mt-1 text-sm text-slate-900">
                <span>{displayValue(problem.dataset_name)}</span>
                {' — '}
                {datasetLinkValid ? (
                  <a
                    href={problem.dataset_link}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-indigo-600 underline hover:text-indigo-700"
                  >
                    Open Dataset
                  </a>
                ) : (
                  <span className="text-slate-600">Not available</span>
                )}
              </dd>
            </div>
          </dl>

          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Required Skills
            </h2>
            {(problem.required_skills || []).length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {problem.required_skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1 text-sm text-slate-600">Not available</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

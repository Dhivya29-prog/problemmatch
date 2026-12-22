import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import {
  addBookmark,
  fetchUserBookmarkIds,
  removeBookmark,
} from '../lib/bookmarks'
import { displayValue } from '../lib/formatters'
import { supabase } from '../lib/supabaseClient'

export default function ProblemsPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()

  const [problems, setProblems] = useState([])
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set())
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [togglingId, setTogglingId] = useState(null)

  const [search, setSearch] = useState('')
  const [domainFilter, setDomainFilter] = useState(
    () => searchParams.get('domain') || ''
  )
  const [skillFilter, setSkillFilter] = useState('')
  const [orgFilter, setOrgFilter] = useState(
    () => searchParams.get('organization') || ''
  )
  const [statusFilter, setStatusFilter] = useState('')
  const [datasetFilter, setDatasetFilter] = useState('')

  useEffect(() => {
    let active = true

    async function loadData() {
      if (!user) return
      setLoading(true)
      setError('')

      try {
        const [problemsRes, bookmarksSet] = await Promise.all([
          supabase
            .from('problems')
            .select('*, domains(id, name)')
            .order('created_at', { ascending: false }),
          fetchUserBookmarkIds(user.id),
        ])

        if (!active) return
        if (problemsRes.error) throw problemsRes.error

        setProblems(problemsRes.data || [])
        setBookmarkedIds(bookmarksSet)
      } catch (err) {
        if (active) {
          setError(err?.message || 'Failed to load problem statements.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadData()
    return () => {
      active = false
    }
  }, [user])

  const domainOptions = useMemo(() => {
    const names = new Set()
    problems.forEach((p) => {
      if (p.domains?.name) names.add(p.domains.name)
    })
    return Array.from(names).sort()
  }, [problems])

  const skillOptions = useMemo(() => {
    const skills = new Set()
    problems.forEach((p) => {
      ;(p.required_skills || []).forEach((s) => {
        if (s && s.trim()) skills.add(s.trim())
      })
    })
    return Array.from(skills).sort()
  }, [problems])

  const orgOptions = useMemo(() => {
    const orgs = new Set()
    problems.forEach((p) => {
      if (p.organization && p.organization.trim()) {
        orgs.add(p.organization.trim())
      }
    })
    return Array.from(orgs).sort()
  }, [problems])

  const statusOptions = useMemo(() => {
    const statuses = new Set()
    problems.forEach((p) => {
      if (p.status) statuses.add(p.status)
    })
    return Array.from(statuses).sort()
  }, [problems])

  const newlyAdded = useMemo(() => problems.slice(0, 3), [problems])

  const filteredProblems = useMemo(() => {
    const q = search.trim().toLowerCase()
    return problems.filter((p) => {
      if (q) {
        const haystack = [
          p.title,
          p.description,
          p.organization,
          p.domains?.name,
          ...(p.required_skills || []),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
        if (!haystack.includes(q)) return false
      }
      if (domainFilter && p.domains?.name !== domainFilter) return false
      if (
        skillFilter &&
        !(p.required_skills || []).includes(skillFilter)
      ) {
        return false
      }
      if (orgFilter && p.organization !== orgFilter) return false
      if (statusFilter && p.status !== statusFilter) return false
      if (datasetFilter && p.dataset_badge !== datasetFilter) return false
      return true
    })
  }, [
    problems,
    search,
    domainFilter,
    skillFilter,
    orgFilter,
    statusFilter,
    datasetFilter,
  ])

  const handleToggleBookmark = async (problemId) => {
    if (!user) return
    setTogglingId(problemId)
    setError('')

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

  const clearFilters = () => {
    setSearch('')
    setDomainFilter('')
    setSkillFilter('')
    setOrgFilter('')
    setStatusFilter('')
    setDatasetFilter('')
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm font-medium text-slate-600">
          Loading problem statements...
        </p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Problem Explorer</h1>
          <p className="mt-1 text-sm text-slate-600">
            Discover real-world problem statements and filter by domain, skills, organization, or dataset.
          </p>
        </div>
        <Link
          to="/bookmarks"
          className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Saved Bookmarks ({bookmarkedIds.size})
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

      {newlyAdded.length > 0 && (
        <section className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-5">
          <h2 className="text-base font-semibold text-slate-900">
            Newly Added Problems
          </h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {newlyAdded.map((p) => (
              <Link
                key={p.id}
                to={`/problems/${p.id}`}
                className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-indigo-300"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-indigo-600">
                    {displayValue(p.organization)}
                  </span>
                  <DatasetBadge badge={p.dataset_badge} />
                </div>
                <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900">
                  {p.title}
                </h3>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="sm:col-span-2 lg:col-span-3">
            <label htmlFor="problem-search" className="sr-only">
              Search problems
            </label>
            <input
              id="problem-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by title, keyword, organization, or skill..."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <select
            aria-label="Filter by domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Domains</option>
            {domainOptions.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by required skill"
            value={skillFilter}
            onChange={(e) => setSkillFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Required Skills</option>
            {skillOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by organization"
            value={orgFilter}
            onChange={(e) => setOrgFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Organizations</option>
            {orgOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Statuses</option>
            {statusOptions.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by dataset badge"
            value={datasetFilter}
            onChange={(e) => setDatasetFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700"
          >
            <option value="">All Datasets</option>
            <option value="Official">Official</option>
            <option value="Suggested">Suggested</option>
            <option value="None">None</option>
          </select>

          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Clear Filters
          </button>
        </div>
      </section>

      {filteredProblems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">
            {problems.length === 0
              ? 'No problem statements found in the database yet.'
              : 'No problem statements match your current search or filters.'}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredProblems.map((problem) => {
            const isBookmarked = bookmarkedIds.has(problem.id)
            return (
              <article
                key={problem.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-indigo-600">
                        {displayValue(problem.organization)}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs text-slate-600">
                        {displayValue(problem.domains?.name)}
                      </span>
                      <span className="text-xs text-slate-400">•</span>
                      <span className="text-xs font-medium text-slate-700">
                        Status: {displayValue(problem.status)}
                      </span>
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900">
                      <Link
                        to={`/problems/${problem.id}`}
                        className="hover:text-indigo-600"
                      >
                        {problem.title}
                      </Link>
                    </h2>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <DatasetBadge badge={problem.dataset_badge} />
                    <button
                      type="button"
                      disabled={togglingId === problem.id}
                      onClick={() => handleToggleBookmark(problem.id)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                        isBookmarked
                          ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                    </button>
                  </div>
                </div>

                <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                  {displayValue(problem.description)}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-1.5">
                    {(problem.required_skills || []).length > 0 ? (
                      problem.required_skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-slate-700"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">
                        Skills: Not available
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/problems/${problem.id}`}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    View Details →
                  </Link>
                </div>
              </article>
            )
          })}
        </div>
      )}
    </div>
  )
}

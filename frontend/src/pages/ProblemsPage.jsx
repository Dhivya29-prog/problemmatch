import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import {
  addBookmark,
  fetchUserBookmarkIds,
  removeBookmark,
} from '../lib/bookmarks'
import { clearCached, getCached, setCached } from '../lib/cache'
import { displayValue } from '../lib/formatters'
import { supabase } from '../lib/supabaseClient'

const PROBLEMS_CACHE_KEY = 'sb_problems_explorer'

export default function ProblemsPage() {
  const { user } = useAuth()
  const [searchParams] = useSearchParams()

  const cachedProblems = getCached(PROBLEMS_CACHE_KEY)
  const [problems, setProblems] = useState(() => cachedProblems || [])
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set())
  const [loading, setLoading] = useState(() => !cachedProblems)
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
      if (!getCached(PROBLEMS_CACHE_KEY)) {
        setLoading(true)
      }
      setError('')

      try {
        const cached = getCached(PROBLEMS_CACHE_KEY)
        const problemsPromise = cached
          ? Promise.resolve({ data: cached, error: null })
          : supabase
              .from('problems')
              .select(
                'id, title, organization, description, required_skills, status, dataset_badge, created_at, domains(id, name)'
              )
              .order('created_at', { ascending: false })

        const [problemsRes, bookmarksSet] = await Promise.all([
          problemsPromise,
          fetchUserBookmarkIds(user.id),
        ])

        if (!active) return
        if (problemsRes.error) throw problemsRes.error

        const rows = problemsRes.data || []
        if (!cached) {
          setCached(PROBLEMS_CACHE_KEY, rows)
        }
        setProblems(rows)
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
      clearCached(`sb_bookmarks_${user.id}`)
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

  const hasActiveFilters = Boolean(
    search || domainFilter || skillFilter || orgFilter || statusFilter || datasetFilter
  )

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-8 sm:px-6">
        <div className="h-16 animate-pulse rounded-2xl bg-slate-200/70" />
        <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-32 animate-pulse rounded-2xl bg-slate-200/70" />
        ))}
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Problem Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse verified challenges and filter by domain, skill, organization, status, or dataset.
          </p>
        </div>
        <Link
          to="/bookmarks"
          className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600"
        >
          Saved Bookmarks ({bookmarkedIds.size})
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

      {newlyAdded.length > 0 && (
        <section className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-indigo-50/70 via-white to-purple-50/60 p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight text-slate-900">
              Newly Added Problems
            </h2>
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-medium text-indigo-700">
              Latest {newlyAdded.length}
            </span>
          </div>
          <div className="mt-3.5 grid gap-3.5 sm:grid-cols-3">
            {newlyAdded.map((p) => (
              <Link
                key={p.id}
                to={`/problems/${p.id}`}
                className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-indigo-600">
                    {displayValue(p.organization)}
                  </span>
                  <DatasetBadge badge={p.dataset_badge} />
                </div>
                <h3 className="mt-2.5 line-clamp-2 text-sm font-semibold text-slate-900 transition group-hover:text-indigo-600">
                  {p.title}
                </h3>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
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
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
            />
          </div>

          <select
            aria-label="Filter by domain"
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white"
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
            className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white"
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
            className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white"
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
            className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white"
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
            className="rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-700 outline-none transition focus:border-indigo-500 focus:bg-white"
          >
            <option value="">All Datasets</option>
            <option value="Official">Official</option>
            <option value="Suggested">Suggested</option>
            <option value="None">None</option>
          </select>

          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Clear Filters
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing <span className="font-semibold text-slate-700">{filteredProblems.length}</span> of{' '}
            <span className="font-semibold text-slate-700">{problems.length}</span> problems
          </span>
          {hasActiveFilters && (
            <span className="font-medium text-indigo-600">Filters active</span>
          )}
        </div>
      </section>

      {filteredProblems.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-10 text-center shadow-sm">
          <p className="text-sm text-slate-600">
            {problems.length === 0
              ? 'No problem statements found in the database yet.'
              : 'No problem statements match your current search or filters.'}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-3 text-sm font-semibold text-indigo-600 hover:text-purple-600"
            >
              Reset all filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredProblems.map((problem) => {
            const isBookmarked = bookmarkedIds.has(problem.id)
            return (
              <article
                key={problem.id}
                className="group rounded-2xl border border-slate-200/90 border-l-4 border-l-[#5145E5]/75 bg-white p-6 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-indigo-300 hover:border-l-[#5145E5] hover:shadow-md"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold tracking-tight text-[#5145E5]">
                        {displayValue(problem.organization)}
                      </span>
                      <span className="text-xs text-slate-300">•</span>
                      <span className="rounded-md border border-purple-100 bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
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
                    <h2 className="text-lg font-semibold leading-snug tracking-tight text-[#0F1733]">
                      <Link
                        to={`/problems/${problem.id}`}
                        className="transition group-hover:text-[#5145E5]"
                      >
                        {problem.title}
                      </Link>
                    </h2>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <DatasetBadge badge={problem.dataset_badge} />
                    <button
                      type="button"
                      disabled={togglingId === problem.id}
                      onClick={() => handleToggleBookmark(problem.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-60 ${
                        isBookmarked
                          ? 'border-indigo-200 bg-indigo-50 text-[#5145E5] hover:bg-indigo-100'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-[#5145E5]/40 hover:text-[#5145E5]'
                      }`}
                    >
                      {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                    </button>
                  </div>
                </div>

                <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
                  {displayValue(problem.description)}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    {(problem.required_skills || []).length > 0 ? (
                      problem.required_skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-lg border border-slate-200/80 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">
                        Skills: Not available
                      </span>
                    )}
                  </div>

                  <Link
                    to={`/problems/${problem.id}`}
                    className="text-xs font-semibold text-indigo-600 transition hover:text-purple-600"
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

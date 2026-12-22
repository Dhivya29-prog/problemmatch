import { useEffect, useState } from 'react'
import DatasetBadge from '../components/DatasetBadge'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'

const API_BASE_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:8000'

const EMPTY_FORM = {
  title: '',
  organization: '',
  description: '',
  domain_id: '',
  required_skills_text: '',
  source_name: '',
  source_link: '',
  publication_date: '',
  deadline: '',
  status: 'Open',
  dataset_badge: 'None',
  dataset_name: '',
  dataset_link: '',
}

export default function AdminPage() {
  const { session } = useAuth()

  const [problems, setProblems] = useState([])
  const [domains, setDomains] = useState([])
  const [form, setForm] = useState(EMPTY_FORM)
  const [editingId, setEditingId] = useState(null)

  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadAdminData = async () => {
    setLoading(true)
    setError('')
    try {
      const [problemsRes, domainsRes] = await Promise.all([
        supabase
          .from('problems')
          .select('*, domains(id, name)')
          .order('created_at', { ascending: false }),
        supabase.from('domains').select('id, name').order('name'),
      ])
      if (problemsRes.error) throw problemsRes.error
      if (domainsRes.error) throw domainsRes.error

      setProblems(problemsRes.data || [])
      setDomains(domainsRes.data || [])
    } catch (err) {
      setError(err?.message || 'Failed to load admin data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    async function init() {
      try {
        const [problemsRes, domainsRes] = await Promise.all([
          supabase
            .from('problems')
            .select('*, domains(id, name)')
            .order('created_at', { ascending: false }),
          supabase.from('domains').select('id, name').order('name'),
        ])
        if (!active) return
        if (problemsRes.error) throw problemsRes.error
        if (domainsRes.error) throw domainsRes.error

        setProblems(problemsRes.data || [])
        setDomains(domainsRes.data || [])
      } catch (err) {
        if (active) setError(err?.message || 'Failed to load admin data.')
      } finally {
        if (active) setLoading(false)
      }
    }
    init()
    return () => {
      active = false
    }
  }, [])

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const startEdit = (problem) => {
    setEditingId(problem.id)
    setError('')
    setSuccess('')
    setForm({
      title: problem.title || '',
      organization: problem.organization || '',
      description: problem.description || '',
      domain_id: problem.domain_id || '',
      required_skills_text: (problem.required_skills || []).join(', '),
      source_name:
        problem.source_name === 'Not available' ? '' : problem.source_name || '',
      source_link:
        problem.source_link === 'Not available' ? '' : problem.source_link || '',
      publication_date:
        problem.publication_date === 'Not available'
          ? ''
          : problem.publication_date || '',
      deadline:
        problem.deadline === 'Not available' ? '' : problem.deadline || '',
      status: problem.status || 'Open',
      dataset_badge: problem.dataset_badge || 'None',
      dataset_name:
        problem.dataset_name === 'Not available'
          ? ''
          : problem.dataset_name || '',
      dataset_link:
        problem.dataset_link === 'Not available'
          ? ''
          : problem.dataset_link || '',
    })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!form.title.trim() || !form.organization.trim() || !form.description.trim()) {
      setError('Title, organization, and description are required.')
      return
    }

    if (!session?.access_token) {
      setError('Missing authentication session.')
      return
    }

    setSubmitting(true)
    const payload = {
      title: form.title.trim(),
      organization: form.organization.trim(),
      description: form.description.trim(),
      domain_id: form.domain_id || null,
      required_skills: form.required_skills_text
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      source_name: form.source_name.trim() || 'Not available',
      source_link: form.source_link.trim() || 'Not available',
      publication_date: form.publication_date.trim() || 'Not available',
      deadline: form.deadline.trim() || 'Not available',
      status: form.status,
      dataset_badge: form.dataset_badge,
      dataset_name: form.dataset_name.trim() || 'Not available',
      dataset_link: form.dataset_link.trim() || 'Not available',
    }

    try {
      const url = editingId
        ? `${API_BASE_URL}/api/admin/problems/${editingId}`
        : `${API_BASE_URL}/api/admin/problems`
      const method = editingId ? 'PUT' : 'POST'

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      })

      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body.detail || 'Failed to save problem statement.')
      }

      setSuccess(
        editingId
          ? 'Problem statement updated successfully.'
          : 'Problem statement added successfully.'
      )
      setEditingId(null)
      setForm(EMPTY_FORM)
      await loadAdminData()
    } catch (err) {
      setError(err?.message || 'Admin operation failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDelete = async (problem) => {
    if (
      !window.confirm(
        `Delete "${problem.title}"? This action cannot be undone.`
      )
    ) {
      return
    }

    setError('')
    setSuccess('')
    try {
      const res = await fetch(
        `${API_BASE_URL}/api/admin/problems/${problem.id}`,
        {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${session?.access_token}`,
          },
        }
      )
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(body.detail || 'Failed to delete problem statement.')
      }
      setSuccess('Problem statement deleted.')
      if (editingId === problem.id) {
        cancelEdit()
      }
      await loadAdminData()
    } catch (err) {
      setError(err?.message || 'Failed to delete problem statement.')
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
        <p className="mt-1 text-sm text-slate-600">
          Add, edit, and remove verified problem statements. All changes are protected by backend authorization and Supabase RLS.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
        >
          {success}
        </div>
      )}

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Problem Statement' : 'Add Problem Statement'}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={cancelEdit}
              className="text-sm font-medium text-slate-600 hover:text-slate-900"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Title *
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => handleChange('title', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Organization *
              </label>
              <input
                type="text"
                value={form.organization}
                onChange={(e) => handleChange('organization', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">
              Description *
            </label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => handleChange('description', e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Domain
              </label>
              <select
                value={form.domain_id}
                onChange={(e) => handleChange('domain_id', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select domain</option>
                {domains.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Required Skills (comma-separated)
              </label>
              <input
                type="text"
                value={form.required_skills_text}
                onChange={(e) =>
                  handleChange('required_skills_text', e.target.value)
                }
                placeholder="Python, Machine Learning, SQL"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Source Link
              </label>
              <input
                type="url"
                value={form.source_link}
                onChange={(e) => handleChange('source_link', e.target.value)}
                placeholder="https://... or leave blank"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Publication Date
              </label>
              <input
                type="text"
                value={form.publication_date}
                onChange={(e) =>
                  handleChange('publication_date', e.target.value)
                }
                placeholder="YYYY-MM-DD or Not available"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Deadline
              </label>
              <input
                type="text"
                value={form.deadline}
                onChange={(e) => handleChange('deadline', e.target.value)}
                placeholder="YYYY-MM-DD or Not available"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => handleChange('status', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Open">Open</option>
                <option value="Closed">Closed</option>
                <option value="Upcoming">Upcoming</option>
                <option value="Not available">Not available</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Dataset Badge
              </label>
              <select
                value={form.dataset_badge}
                onChange={(e) => handleChange('dataset_badge', e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="Official">Official</option>
                <option value="Suggested">Suggested</option>
                <option value="None">None</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Dataset Name
              </label>
              <input
                type="text"
                value={form.dataset_name}
                onChange={(e) => handleChange('dataset_name', e.target.value)}
                placeholder="Leave blank if none"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700">
                Dataset Link
              </label>
              <input
                type="url"
                value={form.dataset_link}
                onChange={(e) => handleChange('dataset_link', e.target.value)}
                placeholder="https://... or leave blank"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
          >
            {submitting
              ? 'Saving...'
              : editingId
                ? 'Update Problem'
                : 'Add Problem'}
          </button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-900">
          Existing Problems ({problems.length})
        </h2>

        {loading ? (
          <p className="text-sm text-slate-600">Loading problems...</p>
        ) : problems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
            No problem statements in the database yet.
          </div>
        ) : (
          <div className="grid gap-3">
            {problems.map((problem) => (
              <div
                key={problem.id}
                className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-indigo-600">
                      {problem.organization}
                    </span>
                    <DatasetBadge badge={problem.dataset_badge} />
                    <span className="text-xs text-slate-500">
                      {problem.status}
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900">
                    {problem.title}
                  </h3>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(problem)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(problem)}
                    className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

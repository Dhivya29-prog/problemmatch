import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'

const YEAR_OPTIONS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
  'Postgraduate',
  'Other',
]

function parseEducation(educationValue) {
  if (!educationValue) return { degree: '', yearOfStudy: '' }
  const parts = educationValue.split(' | ')
  if (parts.length >= 2) {
    return {
      degree: parts[0].trim(),
      yearOfStudy: parts.slice(1).join(' | ').trim(),
    }
  }
  return { degree: educationValue.trim(), yearOfStudy: '' }
}

function formatEducation(degree, yearOfStudy) {
  const cleanDegree = degree.trim()
  const cleanYear = yearOfStudy.trim()
  if (cleanDegree && cleanYear) return `${cleanDegree} | ${cleanYear}`
  return cleanDegree || cleanYear || null
}

export default function ProfilePage() {
  const { user, profileComplete, refreshProfileStatus } = useAuth()
  const navigate = useNavigate()

  const [fullName, setFullName] = useState('')
  const [institution, setInstitution] = useState('')
  const [degree, setDegree] = useState('')
  const [yearOfStudy, setYearOfStudy] = useState('')
  const [bio, setBio] = useState('')
  const [selectedSkillIds, setSelectedSkillIds] = useState([])
  const [selectedDomains, setSelectedDomains] = useState([])

  const [availableSkills, setAvailableSkills] = useState([])
  const [availableDomains, setAvailableDomains] = useState([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  useEffect(() => {
    let active = true

    async function loadProfileData() {
      if (!user) return
      setLoading(true)
      setError('')

      try {
        const [skillsRes, domainsRes, profileRes, profileSkillsRes] =
          await Promise.all([
            supabase.from('skills').select('id, name').order('name'),
            supabase.from('domains').select('id, name').order('name'),
            supabase
              .from('profiles')
              .select('full_name, institution, education, bio, domains_of_interest')
              .eq('id', user.id)
              .maybeSingle(),
            supabase
              .from('profile_skills')
              .select('skill_id')
              .eq('profile_id', user.id),
          ])

        if (!active) return

        if (skillsRes.error) throw skillsRes.error
        if (domainsRes.error) throw domainsRes.error
        if (profileRes.error) throw profileRes.error
        if (profileSkillsRes.error) throw profileSkillsRes.error

        setAvailableSkills(skillsRes.data || [])
        setAvailableDomains(domainsRes.data || [])

        const profile = profileRes.data
        if (profile) {
          setFullName(profile.full_name || '')
          setInstitution(profile.institution || '')
          const parsed = parseEducation(profile.education)
          setDegree(parsed.degree)
          setYearOfStudy(parsed.yearOfStudy)
          setBio(profile.bio || '')
          setSelectedDomains(profile.domains_of_interest || [])
        } else {
          setFullName(user.user_metadata?.full_name || '')
        }

        setSelectedSkillIds(
          (profileSkillsRes.data || []).map((row) => row.skill_id)
        )
      } catch (err) {
        if (active) {
          setError(err?.message || 'Failed to load profile data.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadProfileData()
    return () => {
      active = false
    }
  }, [user])

  const toggleSkill = (skillId) => {
    setSelectedSkillIds((prev) =>
      prev.includes(skillId)
        ? prev.filter((id) => id !== skillId)
        : [...prev, skillId]
    )
  }

  const toggleDomain = (domainName) => {
    setSelectedDomains((prev) =>
      prev.includes(domainName)
        ? prev.filter((name) => name !== domainName)
        : [...prev, domainName]
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSuccess('')

    if (!fullName.trim()) {
      setError('Full name is required.')
      return
    }
    if (!degree.trim()) {
      setError('Degree / Program is required.')
      return
    }
    if (!yearOfStudy.trim()) {
      setError('Year of Study is required.')
      return
    }
    if (!bio.trim()) {
      setError('Short bio is required.')
      return
    }
    if (selectedSkillIds.length === 0) {
      setError('Please select at least one skill.')
      return
    }
    if (selectedDomains.length === 0) {
      setError('Please select at least one domain of interest.')
      return
    }

    const wasIncomplete = profileComplete === false
    setSaving(true)
    try {
      const { error: upsertError } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          email: user.email,
          full_name: fullName.trim(),
          institution: institution.trim() || null,
          education: formatEducation(degree, yearOfStudy),
          bio: bio.trim() || null,
          domains_of_interest: selectedDomains,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      )
      if (upsertError) throw upsertError

      const { error: deleteSkillsError } = await supabase
        .from('profile_skills')
        .delete()
        .eq('profile_id', user.id)
      if (deleteSkillsError) throw deleteSkillsError

      if (selectedSkillIds.length > 0) {
        const rows = selectedSkillIds.map((skillId) => ({
          profile_id: user.id,
          skill_id: skillId,
        }))
        const { error: insertSkillsError } = await supabase
          .from('profile_skills')
          .insert(rows)
        if (insertSkillsError) throw insertSkillsError
      }

      const isNowComplete = await refreshProfileStatus()
      if (wasIncomplete && isNowComplete) {
        navigate('/dashboard', { replace: true })
        return
      }
      setSuccess('Profile saved successfully.')
    } catch (err) {
      setError(err?.message || 'Failed to save profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <p className="text-sm font-medium text-slate-600">Loading profile...</p>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Student Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          Keep your education, skills, and domains of interest up to date for better problem matches.
        </p>

        {profileComplete === false && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-3 text-sm font-medium text-indigo-800"
          >
            Welcome to SolveBridge! Please complete your required profile details (education, bio, skills, and domains of interest) to continue to your Dashboard.
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"
          >
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-full-name"
                className="block text-sm font-medium text-slate-700"
              >
                Full Name *
              </label>
              <input
                id="profile-full-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-institution"
                className="block text-sm font-medium text-slate-700"
              >
                College Name
              </label>
              <input
                id="profile-institution"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g. Anna University"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="profile-degree"
                className="block text-sm font-medium text-slate-700"
              >
                Degree / Program *
              </label>
              <input
                id="profile-degree"
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="e.g. B.Tech Computer Science"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="profile-year"
                className="block text-sm font-medium text-slate-700"
              >
                Year of Study *
              </label>
              <select
                id="profile-year"
                value={yearOfStudy}
                onChange={(e) => setYearOfStudy(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Select year</option>
                {YEAR_OPTIONS.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="profile-bio"
              className="block text-sm font-medium text-slate-700"
            >
              Short Bio *
            </label>
            <textarea
              id="profile-bio"
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell us briefly about your background and project interests..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700">
              Skills *
            </span>
            {availableSkills.length === 0 ? (
              <p className="mt-1.5 text-xs text-slate-500">
                No skills found in the database yet.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {availableSkills.map((skill) => {
                  const selected = selectedSkillIds.includes(skill.id)
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => toggleSkill(skill.id)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        selected
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {skill.name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700">
              Domains of Interest *
            </span>
            {availableDomains.length === 0 ? (
              <p className="mt-1.5 text-xs text-slate-500">
                No domains found in the database yet.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {availableDomains.map((domain) => {
                  const selected = selectedDomains.includes(domain.name)
                  return (
                    <button
                      key={domain.id}
                      type="button"
                      onClick={() => toggleDomain(domain.name)}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                        selected
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {domain.name}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

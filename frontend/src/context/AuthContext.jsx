import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

const AuthContext = createContext(null)

async function ensureStudentProfile(user) {
  if (!user) return
  const fullName =
    user.user_metadata?.full_name ||
    user.email?.split('@')[0] ||
    'Student'

  await supabase.from('profiles').upsert(
    {
      id: user.id,
      full_name: fullName,
      email: user.email,
    },
    { onConflict: 'id' }
  )
}

async function checkProfileComplete(userId) {
  if (!userId) return false
  try {
    const [profileRes, skillsRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('full_name, education, bio, domains_of_interest')
        .eq('id', userId)
        .maybeSingle(),
      supabase
        .from('profile_skills')
        .select('skill_id', { count: 'exact', head: true })
        .eq('profile_id', userId),
    ])

    if (profileRes.error || skillsRes.error || !profileRes.data) {
      return false
    }

    const profile = profileRes.data
    const hasName = Boolean(profile.full_name?.trim())
    const hasEducation = Boolean(profile.education?.trim())
    const hasBio = Boolean(profile.bio?.trim())
    const hasDomains =
      Array.isArray(profile.domains_of_interest) &&
      profile.domains_of_interest.length > 0
    const hasSkills = (skillsRes.count ?? 0) > 0

    return hasName && hasEducation && hasBio && hasDomains && hasSkills
  } catch {
    return false
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [profileComplete, setProfileComplete] = useState(null)
  const [profileLoading, setProfileLoading] = useState(false)

  const refreshProfileStatus = async (targetUserId) => {
    const uid = targetUserId || user?.id
    if (!uid) {
      setProfileComplete(null)
      setProfileLoading(false)
      return false
    }
    setProfileLoading(true)
    const complete = await checkProfileComplete(uid)
    setProfileComplete(complete)
    setProfileLoading(false)
    return complete
  }

  useEffect(() => {
    let mounted = true

    const syncUserProfileStatus = async (nextUser) => {
      if (!nextUser) {
        if (mounted) {
          setProfileComplete(null)
          setProfileLoading(false)
        }
        return
      }
      if (mounted) setProfileLoading(true)
      const complete = await checkProfileComplete(nextUser.id)
      if (mounted) {
        setProfileComplete(complete)
        setProfileLoading(false)
      }
    }

    supabase.auth.getSession().then(async ({ data, error }) => {
      if (!mounted) return
      if (!error) {
        const nextUser = data.session?.user ?? null
        setSession(data.session)
        setUser(nextUser)
        await syncUserProfileStatus(nextUser)
      }
      if (mounted) setLoading(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      const nextUser = nextSession?.user ?? null
      setSession(nextSession)
      setUser(nextUser)
      setLoading(false)
      if (nextUser) {
        ensureStudentProfile(nextUser).catch(() => {})
      }
      syncUserProfileStatus(nextUser)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signUp = async ({ fullName, email, password }) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName,
        },
      },
    })
    if (error) throw error

    if (data.session?.user) {
      await ensureStudentProfile(data.session.user).catch(() => {})
      await refreshProfileStatus(data.session.user.id)
    }
    return data
  }

  const signIn = async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })
    if (error) throw error

    let isComplete = false
    if (data.user) {
      await ensureStudentProfile(data.user).catch(() => {})
      isComplete = await refreshProfileStatus(data.user.id)
    }
    return { ...data, profileComplete: isComplete }
  }

  const signOut = async () => {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setProfileComplete(null)
    setProfileLoading(false)
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        profileComplete,
        profileLoading,
        refreshProfileStatus,
        signUp,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}

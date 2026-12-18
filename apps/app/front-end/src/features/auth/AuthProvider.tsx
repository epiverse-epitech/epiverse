import { useCallback, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { AuthContext } from './auth-context'
import type { AuthContextValue, Credentials, Profile, SessionStatus } from './auth-context'

const defaultProfile: Profile = {
  firstName: '',
  lastName: '',
  school: 'Epitech Lyon',
  year: 'Master 1',
  role: 'Étudiant',
  interests: [],
  notifications: [true, true, true],
}

/**
 * Holds the demo session and the current profile in memory. State resets on
 * reload, as documented in the front-end README. The `register` / `login`
 * actions are stubs shaped like their future API-backed versions.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<SessionStatus | null>(null)
  const [profile, setProfile] = useState<Profile>(defaultProfile)
  const [savedJobs, setSavedJobs] = useState<number[]>([])

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setProfile(current => ({ ...current, ...patch }))
  }, [])

  const toggleInterest = useCallback((interest: string) => {
    setProfile(current => ({
      ...current,
      interests: current.interests.includes(interest)
        ? current.interests.filter(value => value !== interest)
        : [...current.interests, interest],
    }))
  }, [])

  const toggleNotification = useCallback((index: number) => {
    setProfile(current => ({
      ...current,
      notifications: current.notifications.map((value, i) => (i === index ? !value : value)),
    }))
  }, [])

  const toggleSavedJob = useCallback((id: number) => {
    setSavedJobs(current => (current.includes(id) ? current.filter(item => item !== id) : [...current, id]))
  }, [])

  const register = useCallback(async (credentials: Credentials) => {
    // Demo: accept any input. The real endpoint will create the account from `credentials`.
    void credentials
    setSession('authenticated')
  }, [])

  const login = useCallback(async (credentials: Credentials) => {
    // Demo: accept any input. The real endpoint will authenticate `credentials`.
    void credentials
    setSession('authenticated')
  }, [])

  const enterAsGuest = useCallback(() => setSession('guest'), [])
  const completeOnboarding = useCallback(() => setSession('authenticated'), [])
  const logout = useCallback(() => setSession(null), [])

  const displayName = profile.firstName.trim() || 'Sarah'
  const initials = `${displayName[0]}${profile.lastName[0] || 'M'}`.toUpperCase()
  const isPendingRole = profile.role !== 'Étudiant'

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      profile,
      updateProfile,
      toggleInterest,
      toggleNotification,
      savedJobs,
      toggleSavedJob,
      displayName,
      initials,
      isPendingRole,
      register,
      login,
      enterAsGuest,
      completeOnboarding,
      logout,
    }),
    [
      session, profile, savedJobs, displayName, initials, isPendingRole,
      updateProfile, toggleInterest, toggleNotification, toggleSavedJob,
      register, login, enterAsGuest, completeOnboarding, logout,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

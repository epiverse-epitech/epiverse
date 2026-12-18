import { createContext } from 'react'

export type Role = 'Étudiant' | 'Mentor' | 'Association'

/** The current user's profile, shared between onboarding and the dashboard. */
export interface Profile {
  firstName: string
  lastName: string
  school: string
  year: string
  role: Role
  interests: string[]
  notifications: boolean[]
}

export interface Credentials {
  email: string
  password: string
}

/** `guest` explores without an account; `authenticated` has gone through onboarding/login. */
export type SessionStatus = 'guest' | 'authenticated'

export interface AuthContextValue {
  /** `null` until someone enters the app (finishes onboarding, logs in, or explores as guest). */
  session: SessionStatus | null
  profile: Profile
  updateProfile: (patch: Partial<Profile>) => void
  toggleInterest: (interest: string) => void
  toggleNotification: (index: number) => void
  savedJobs: number[]
  toggleSavedJob: (id: number) => void

  /* Derived helpers used across the UI. */
  displayName: string
  initials: string
  isPendingRole: boolean

  /* Session actions. The demo bodies will be replaced by API calls once the
     register/login endpoints exist, without touching the call sites. */
  register: (credentials: Credentials) => Promise<void>
  login: (credentials: Credentials) => Promise<void>
  enterAsGuest: () => void
  completeOnboarding: () => void
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

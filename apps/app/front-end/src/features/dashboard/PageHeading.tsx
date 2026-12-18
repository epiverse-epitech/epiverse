import type { ReactNode } from 'react'
import { useAuth } from '../auth/useAuth'

/** The eyebrow + title + subtitle block shared by every dashboard page. */
export function PageHeading({ eyebrow, title, subtitle }: { eyebrow: string; title: ReactNode; subtitle: string }) {
  const { profile } = useAuth()
  return (
    <div className="page-heading">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      <span className="campus-location">📍 {profile.school}</span>
    </div>
  )
}

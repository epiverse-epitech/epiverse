import { useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import { useModal } from '../../../shared/ui/useModal'
import { mentors } from '../../../data/fixtures'
import { PageHeading } from '../PageHeading'
import { SearchBox } from '../SearchBox'

export default function MentorsPage() {
  const { openDetail } = useModal()
  const [query, setQuery] = useState('')

  const shownMentors = mentors.filter(mentor =>
    `${mentor.initials} ${mentor.fullName} ${mentor.specialty} ${mentor.color}`.toLowerCase().includes(query.toLowerCase()),
  )

  return (
    <>
      <PageHeading eyebrow="TON ESPACE EPIVERSE" title="Avance bien entouré." subtitle="Des personnes pour t’aider à trouver ta voie." />
      <SearchBox value={query} onChange={setQuery} placeholder="Rechercher un mentor, une spécialité…" />

      <div className="jobs-grid">
        {shownMentors.map(mentor => (
          <article className="job-card mentor-card" key={mentor.fullName}>
            <div className={`mentor-avatar ${mentor.color}`}>{mentor.initials}</div>
            <span className="mentor-status">✦ Profil de démonstration</span>
            <h2>{mentor.fullName}</h2>
            <p>{mentor.specialty}</p>
            <button className="secondary" onClick={() => openDetail({ title: mentor.fullName, description: `${mentor.specialty}. Ce profil est fictif. La prise de contact et la mise en relation seront disponibles après connexion à l’API.` })}>Découvrir le profil<Icon name="arrow" size={16} /></button>
          </article>
        ))}
        {!shownMentors.length && <p className="empty-state">Aucun mentor trouvé.</p>}
      </div>
    </>
  )
}

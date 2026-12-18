import { useState } from 'react'
import { Icon } from '../../../shared/ui/Icon'
import { useModal } from '../../../shared/ui/useModal'
import { useAuth } from '../../auth/useAuth'
import { jobs } from '../../../data/fixtures'
import { PageHeading } from '../PageHeading'
import { SearchBox } from '../SearchBox'

const filters = ['Tous', 'Tech', 'Design', 'Business', 'Enregistrés']

export default function InternshipsPage() {
  const { openDetail } = useModal()
  const { savedJobs, toggleSavedJob } = useAuth()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('Tous')

  const shownJobs = jobs.filter(job =>
    (filter === 'Tous' || (filter === 'Enregistrés' ? savedJobs.includes(job.id) : job.category === filter)) &&
    `${job.title} ${job.company} ${job.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()),
  )

  return (
    <>
      <PageHeading eyebrow="TON ESPACE EPIVERSE" title="Ta prochaine aventure." subtitle="Découvre les opportunités qui te ressemblent." />
      <SearchBox value={query} onChange={setQuery} placeholder="Rechercher un événement, un stage, une opportunité…" />

      <div className="filter-row" aria-label="Filtrer les stages">
        {filters.map(item => (
          <button className={`interest-pill ${filter === item ? 'active' : ''}`} aria-pressed={filter === item} key={item} onClick={() => setFilter(item)}>
            {item}{item === 'Enregistrés' ? ` (${savedJobs.length})` : ''}
          </button>
        ))}
      </div>
      <div className="jobs-grid">
        {shownJobs.map(job => (
          <article className="job-card" key={job.id}>
            <div className="job-top">
              <span className={`company-avatar ${job.color}`}>{job.initials}</span>
              <button className={`icon-button ${savedJobs.includes(job.id) ? 'is-saved' : ''}`} aria-label={`${savedJobs.includes(job.id) ? 'Retirer' : 'Enregistrer'} ${job.title}`} aria-pressed={savedJobs.includes(job.id)} onClick={() => toggleSavedJob(job.id)}>
                <Icon name="bookmark" />
              </button>
            </div>
            <p className="eyebrow">{job.company} · {job.category}</p>
            <h2>{job.title}</h2>
            <p>{job.meta}</p>
            <div className="job-tags">{job.tags.map(tag => <span key={tag}>{tag}</span>)}</div>
            <button className="secondary" onClick={() => openDetail(job)}>Voir l’opportunité<Icon name="arrow" size={16} /></button>
          </article>
        ))}
      </div>
      {!shownJobs.length && <p className="empty-state">Aucune opportunité trouvée. Essaie une autre recherche ou enregistre un stage.</p>}
    </>
  )
}

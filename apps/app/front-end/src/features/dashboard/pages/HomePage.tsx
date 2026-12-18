import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../../shared/ui/Icon'
import { useModal } from '../../../shared/ui/useModal'
import { useAuth } from '../../auth/useAuth'
import { events, jobs } from '../../../data/fixtures'
import { PageHeading } from '../PageHeading'
import { SearchBox } from '../SearchBox'

const resources: [string, string, string, string, string][] = [
  ['💼', 'Ton prochain stage', 'Des pistes pour construire ton avenir.', 'Explorer les stages', '/app/stages'],
  ['🤝', 'Un coup de pouce', 'Des mentors pour te guider.', 'Découvrir les mentors', '/app/mentors'],
  ['📚', 'Les bonnes ressources', 'Cours, aides et outils au même endroit.', 'Explorer les ressources', 'resources'],
]

export default function HomePage() {
  const navigate = useNavigate()
  const { openDetail } = useModal()
  const { displayName, savedJobs, toggleSavedJob } = useAuth()
  const [query, setQuery] = useState('')

  const shownEvents = events.filter(event => `${event.title} ${event.type}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <>
      <PageHeading
        eyebrow="BIENVENUE DANS TON UNIVERS ✦"
        title={<>Bonjour, {displayName}<span className="hello-star">✦</span></>}
        subtitle="De nouvelles rencontres. De belles opportunités. À toi de jouer."
      />
      <SearchBox value={query} onChange={setQuery} placeholder="Rechercher un événement, un stage, une opportunité…" />

      <div className="featured-grid">
        <article className="featured-job">
          <div className="card-top"><span className="tiny-label">✦ MATCHÉ POUR TOI · DÉMO</span><span className="match-score">React & TypeScript</span></div>
          <div className="featured-orb" />
          <span className="feature-category">TA PROCHAINE ÉTAPE</span>
          <h2>Frontend Engineer<br />Intern</h2>
          <p>Lyon · 6 mois · Jusqu’au 15 mai</p>
          <div className="card-actions">
            <button className="small-button cyan" onClick={() => openDetail(jobs[0])}>Voir l’opportunité <Icon name="arrow" size={16} /></button>
            <button className={`save-button ${savedJobs.includes(1) ? 'saved' : ''}`} aria-pressed={savedJobs.includes(1)} onClick={() => toggleSavedJob(1)}>
              <Icon name="bookmark" size={16} />{savedJobs.includes(1) ? 'Enregistré' : 'Sauver'}
            </button>
          </div>
        </article>
        <article className="featured-event">
          <span className="tiny-label">✦ DÉCOUVRE EPIVERSE</span>
          <div className="event-art" aria-hidden="true"><span>✦</span><div /><span>✧</span></div>
          <div>
            <span className="feature-category">CONNECTE-TOI À TON CAMPUS</span>
            <h2>Des idées. Une équipe.<br />Un hackathon.</h2>
            <p>Rejoins 200+ étudiants à Lyon.</p>
            <button className="small-button light-button" onClick={() => openDetail({ title: events[0].title, description: events[0].description })}>Découvrir l’événement <Icon name="arrow" size={16} /></button>
          </div>
        </article>
      </div>

      <div className="dashboard-columns">
        <section className="events-section">
          <div className="section-heading">
            <div><p className="eyebrow">À NOTER DANS TON AGENDA</p><h2>Événements près de toi</h2></div>
            <button className="text-button" onClick={() => openDetail({ title: 'Agenda du campus', description: events.map(event => `${event.date} : ${event.title} — ${event.place}`).join('\n\n') })}>Tout voir <Icon name="arrow" size={16} /></button>
          </div>
          <div className="event-list">
            {shownEvents.map(event => (
              <button className="event-card" key={event.title} onClick={() => openDetail(event)}>
                <div className={`date-block ${event.color}`}><small>{event.month}</small><strong>{event.day}</strong></div>
                <div className="event-copy">
                  <span className={`event-badge ${event.color}`}>{event.date}</span>
                  <h3>{event.title}</h3>
                  <p>{event.place}</p>
                </div>
                <span className="event-arrow"><Icon name="arrow" size={18} /></span>
              </button>
            ))}
            {!shownEvents.length && <p className="empty-state">Aucun événement ne correspond à ta recherche.</p>}
          </div>
        </section>
        <aside className="explore-panel">
          <span className="tiny-label">UN PEU PLUS LOIN</span>
          <h2>Et si tu explorais<br />un nouvel horizon ?</h2>
          <p>Un mentor, une association, un projet.<br />Il suffit parfois d’une rencontre.</p>
          <button className="small-button" onClick={() => navigate('/app/mentors')}>Rencontrer un mentor <Icon name="arrow" size={16} /></button>
          <div className="explore-decoration" aria-hidden="true">✦</div>
        </aside>
      </div>

      <section className="resources-section">
        <div className="section-heading"><div><p className="eyebrow">TOUT POUR AVANCER</p><h2>Ton univers en un clin d’œil</h2></div></div>
        <div className="resource-grid">
          {resources.map(([emoji, title, copy, action, target]) => (
            <article className="resource-card" key={title}>
              <span className="resource-emoji">{emoji}</span>
              <h3>{title}</h3>
              <p>{copy}</p>
              <button className="text-button" onClick={() => target === 'resources' ? openDetail({ title: 'Le hub de ressources', description: 'Le hub réunira les cours, les aides financières et les outils utiles aux étudiants. Cette section est prévue pour une prochaine étape du projet.' }) : navigate(target)}>{action}<Icon name="arrow" size={16} /></button>
            </article>
          ))}
        </div>
      </section>
    </>
  )
}

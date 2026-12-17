import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import './App.css'
import { CommunityScreens } from './CommunityScreens'

type Role = 'Étudiant' | 'Mentor' | 'Association'
type Page = 'Accueil' | 'Stages' | 'Mentors' | 'Profil' | 'Ressources' | 'Associations' | 'Sessions' | 'Notifications' | 'Recherche'
type IconName = 'home' | 'briefcase' | 'people' | 'user' | 'search' | 'arrow' | 'bell' | 'check' | 'mail' | 'bookmark' | 'close'
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, string> = {
    home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    briefcase: 'M8 7V4h8v3M3 7h18v14H3ZM3 12c6 4 12 4 18 0M10 13h4',
    people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M16 3a4 4 0 0 1 0 8M22 21v-2a4 4 0 0 0-3-3.87M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    user: 'M20 21v-2a7 7 0 0 0-14 0v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    search: 'm21 21-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    arrow: 'M5 12h14m-6-6 6 6-6 6', bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
    check: 'm5 12 4 4L19 6', mail: 'M3 5h18v14H3Zm0 0 9 8 9-8', bookmark: 'M6 3h12v18l-6-4-6 4Z', close: 'm6 6 12 12M6 18 18 6',
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
}
function Planet({ small = false }: { small?: boolean }) {
  return <div className={`planet-scene ${small ? 'small' : ''}`} aria-hidden="true"><span className="star star-one">✦</span><span className="star star-two">✧</span><div className="planet"><div className="planet-ring" /></div><span className="star star-three">✦</span></div>
}
const interests = ['💻 Tech', '📈 Business', '🎨 Design', '🌍 International', '🚀 Startup', '🔬 Recherche', '📣 Culture', '⚽ Sport', '🌱 Engagement', '🎮 Gaming', '🎵 Musique', '🍃 Écologie']
const jobs = [
  { id: 1, title: 'Frontend Engineer Intern', company: 'Lyon', category: 'Tech', initials: 'L', color: 'blue', meta: '6 mois · À partir de juin', tags: ['React', 'TypeScript', 'Stage'], description: 'Participe à la création d’interfaces web accessibles et intuitives au sein d’une équipe produit. Une belle occasion de développer tes compétences React et TypeScript.' },
  { id: 2, title: 'Product Design Intern', company: 'Paris', category: 'Design', initials: 'P', color: 'peach', meta: '4 à 6 mois · Hybride', tags: ['Figma', 'UX / UI', 'Stage'], description: 'Imagine des expériences utiles pour les utilisateurs, de la recherche aux premiers prototypes. Travaille avec les équipes design et développement.' },
  { id: 3, title: 'Business Development Intern', company: 'Bordeaux', category: 'Business', initials: 'B', color: 'mint', meta: '6 mois · Septembre', tags: ['Business', 'Stratégie', 'Stage'], description: 'Accompagne une équipe dans le développement de ses partenariats et la découverte de nouvelles opportunités.' },
]
const events = [
  { title: 'Hackathon EpiTech', date: 'DEMAIN', day: '12', month: 'JUIN', place: '📍 Lyon · 18h00', type: 'Tech', color: 'peach', description: 'Une soirée pour imaginer, coder et construire ensemble. Rencontre les étudiants de ton campus autour de nouveaux projets.' },
  { title: 'Tech Career Fair', date: 'SAM 14', day: '14', month: 'JUIN', place: '🌐 En ligne · 14h00', type: 'Carrière', color: 'blue', description: 'Échange avec des professionnels, découvre leurs métiers et prépare ta prochaine étape.' },
  { title: 'Rencontre des associations', date: 'MAR 17', day: '17', month: 'JUIN', place: '📍 Campus Lyon · 12h00', type: 'Campus', color: 'mint', description: 'Découvre les associations du campus et trouve une initiative qui te ressemble.' },
]

export default function App() {
  const [step, setStep] = useState(0)
  const [login, setLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [school, setSchool] = useState('Epitech Lyon')
  const [year, setYear] = useState('Master 1')
  const [role, setRole] = useState<Role>('Étudiant')
  const [selectedInterests, setSelectedInterests] = useState<string[]>([])
  const [notifications, setNotifications] = useState([true, true, true])
  const [page, setPage] = useState<Page>('Accueil')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('Tous')
  const [saved, setSaved] = useState<number[]>([])
  const [detail, setDetail] = useState<{ title: string; description: string } | null>(null)
  const [notice, setNotice] = useState('')
  const modalRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!detail) return
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    modalRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [detail])
  const dashboard = step === 8
  const name = firstName.trim() || 'Sarah'
  const initials = `${name[0]}${lastName[0] || 'M'}`.toUpperCase()
  const pending = role !== 'Étudiant'
  const shownJobs = jobs.filter(job => (filter === 'Tous' || (filter === 'Enregistrés' ? saved.includes(job.id) : job.category === filter)) && `${job.title} ${job.company} ${job.tags.join(' ')}`.toLowerCase().includes(query.toLowerCase()))
  const shownEvents = events.filter(event => `${event.title} ${event.type}`.toLowerCase().includes(query.toLowerCase()))
  function submit(event: FormEvent<HTMLFormElement>) { event.preventDefault(); setNotice(''); if (step === 1) setPassword(''); setStep(login ? 8 : step + 1) }
  function toggleSaved(id: number) { setSaved(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id]) }
  function navigate(next: Page) { setPage(next); setQuery(''); setFilter('Tous'); setNotice('') }
  function finish() { setStep(pending ? 7 : 8) }
  const titles = ['', login ? 'Heureux de te revoir.' : 'Crée ton compte', 'Vérifie ton email', 'Tu es ?', 'Ton profil', 'Tes centres d’intérêt', 'Tes notifications', 'Demande envoyée !']
  const subtitles = ['', login ? 'Retrouve ton univers étudiant.' : 'Rejoins l’univers étudiant ✦', 'Une dernière étape avant de découvrir ton univers.', 'Choisis ton profil sur Epiverse', 'Pour personnaliser ton expérience', 'Choisis-en au moins 3', 'Tu peux les modifier à tout moment dans tes paramètres', 'Ton aventure Epiverse commence ici.']
  const progress = ['Compte', 'Profil', 'Intérêts', 'Préférences']

  return <>
    {!dashboard ? <div className="auth-layout">
      <aside className="universe-panel">
        <a className="logo light" href="#" onClick={event => { event.preventDefault(); setStep(0) }}><span className="logo-symbol">✦</span> Epiverse</a>
        <div className="universe-content"><div className="tiny-label">TON UNIVERS ÉTUDIANT</div><Planet /><h1>Un univers.<br />Mille possibilités.</h1><p>Les bonnes rencontres, les bons événements,<br className="desktop-break" /> la prochaine opportunité. Tout commence ici.</p><div className="community"><div className="avatar-stack"><span>SM</span><span>JL</span><span>AK</span><span>+</span></div><span>Connecte-toi à la vie de ton campus</span></div></div>
        <div className="universe-footer"><span>Événements · Stages · Mentorat</span><span>✦</span></div>
      </aside>
      <main className="auth-main">
        <div className="auth-top"><span>LA VIE ÉTUDIANTE, CONNECTÉE.</span><span className="demo-label">Démo front-end</span></div>
        {step > 0 && step < 7 && <div className="onboarding-progress" aria-label={`Étape ${step} sur 6`}>{progress.map((label, index) => <div className={index <= (step < 3 ? 0 : step < 5 ? 1 : step - 3) ? 'done' : ''} key={label}><span /><small>{label}</small></div>)}</div>}
        <div className={`auth-card ${step === 0 ? 'welcome' : ''}`}>
          {step === 0 ? <><div className="welcome-symbol">✦</div><p className="eyebrow">BIENVENUE SUR EPIVERSE</p><h2>Ta prochaine opportunité<br />est juste ici.</h2><p className="muted">Un espace pour explorer, rencontrer et avancer.<br />Pensé pour toi, connecté à ton campus.</p><button className="primary cyan" onClick={() => { setLogin(false); setStep(1) }}>Créer un compte <Icon name="arrow" /></button><button className="secondary" onClick={() => { setLogin(true); setStep(1) }}>J’ai déjà un compte</button><button className="text-button demo-link" onClick={() => setStep(8)}>Explorer la démo sans compte <span>↗</span></button><div className="welcome-benefits"><span>✦ À ton rythme</span><span>✦ Au même endroit</span><span>✦ Pour ton avenir</span></div></> : <>
          {step < 7 && <button className="back-button" aria-label="Revenir à l’étape précédente" onClick={() => { setStep(step - 1); setNotice('') }}>←</button>}
          {step === 2 && <div className="mail-illustration"><Icon name="mail" size={42} /><span>✦</span></div>}
          {step === 7 && <div className="success-orbit"><Planet small /></div>}
          <h2>{titles[step]}</h2><p className="auth-subtitle">{subtitles[step]}</p>
          {step === 1 && <form onSubmit={submit}><label>Email<input type="email" autoComplete="email" placeholder="toi@epitech.eu" value={email} onChange={e => setEmail(e.target.value)} required /></label><label>Mot de passe<input type="password" autoComplete={login ? 'current-password' : 'new-password'} placeholder="Ton mot de passe" value={password} onChange={e => setPassword(e.target.value)} minLength={8} pattern={login ? undefined : '(?=.*[A-Z])(?=.*[0-9]).{8,}'} required /></label>{!login && <p className="field-help">Min. 8 caractères, 1 majuscule, 1 chiffre.</p>}<div className="demo-info">Cette démo ne crée pas de compte et ne transmet pas tes informations. Utilise des données fictives.</div><button className="primary" type="submit">{login ? 'Ouvrir la démo' : 'Continuer'}<Icon name="arrow" /></button></form>}
          {step === 2 && <><p className="center-copy">Dans le parcours final, un lien sera envoyé à<br /><strong>{email}</strong>.</p><div className="info-box"><span>📬</span><div><strong>Pas reçu ?</strong><p>Vérifie tes spams ou demande un nouveau lien.</p></div></div><p className="field-help">Mode démo : aucun email n’est envoyé.</p><button className="secondary" onClick={() => setNotice('Simulation : le lien de vérification serait renvoyé par l’API.')}>Renvoyer le lien</button><button className="primary" onClick={() => { setStep(3); setNotice('') }}>Simuler la vérification<Icon name="arrow" /></button></>}
          {step === 3 && <><div className="role-list">{(['Étudiant', 'Mentor', 'Association'] as Role[]).map((item, index) => <button className={`role-option ${role === item ? 'selected' : ''}`} key={item} aria-pressed={role === item} onClick={() => setRole(item)}><span className={`role-emoji role-${index}`}>{['🎓', '💡', '🏛️'][index]}</span><span><strong>{item}</strong><small>{['Découvre événements, stages et mentors', 'Accompagne des étudiants', 'Organise et promeus des événements'][index]}</small></span>{index > 0 && <span className="validation-tag">VALIDATION</span>}{role === item && <span className="selected-check"><Icon name="check" size={12} /></span>}</button>)}</div><button className="primary" onClick={() => setStep(4)}>Continuer<Icon name="arrow" /></button></>}
          {step === 4 && <form onSubmit={submit}><div className="profile-avatar">{firstName ? initials : 'SM'}<span><Icon name="user" size={13} /></span></div><div className="form-row"><label>Prénom<input autoComplete="given-name" placeholder="Soumia" value={firstName} onChange={e => setFirstName(e.target.value)} required /></label><label>Nom<input autoComplete="family-name" placeholder="Michel" value={lastName} onChange={e => setLastName(e.target.value)} required /></label></div><label>École<select value={school} onChange={e => setSchool(e.target.value)}><option>Epitech Lyon</option><option>Epitech Paris</option><option>Epitech Bordeaux</option><option>Autre campus</option></select></label><label>Année<select value={year} onChange={e => setYear(e.target.value)}>{['Bachelor 1', 'Bachelor 2', 'Bachelor 3', 'Master 1', 'Master 2'].map(item => <option key={item}>{item}</option>)}</select></label><button className="primary">Continuer<Icon name="arrow" /></button></form>}
          {step === 5 && <><div className="interest-grid">{interests.map(item => <button className={`interest-pill ${selectedInterests.includes(item) ? 'active' : ''}`} aria-pressed={selectedInterests.includes(item)} key={item} onClick={() => setSelectedInterests(current => current.includes(item) ? current.filter(value => value !== item) : [...current, item])}>{item}</button>)}</div><p className="field-help">{selectedInterests.length} centre{selectedInterests.length > 1 ? 's' : ''} d’intérêt sélectionné{selectedInterests.length > 1 ? 's' : ''}</p><button className="primary" disabled={selectedInterests.length < 3} onClick={() => setStep(6)}>Continuer<Icon name="arrow" /></button></>}
          {step === 6 && <><div className="notification-list">{[['🚀', 'Nouvelles opportunités', 'Stages et événements qui te correspondent'], ['⏰', 'Rappels d’événements', '24h avant chaque événement'], ['💬', 'Messages mentors', 'Réponses à tes demandes']].map(([emoji, title, description], index) => <div className="notification-option" key={title}><span>{emoji}</span><div><strong id={`toggle-${index}`}>{title}</strong><small>{description}</small></div><button className={`switch ${notifications[index] ? 'on' : ''}`} role="switch" aria-checked={notifications[index]} aria-labelledby={`toggle-${index}`} onClick={() => setNotifications(current => current.map((value, i) => i === index ? !value : value))}><span /></button></div>)}</div><button className="primary" onClick={finish}>Terminer<Icon name="check" /></button></>}
          {step === 7 && <><p className="center-copy">Ta demande pour devenir {role.toLowerCase()} sera transmise à l’équipe Epiverse une fois l’API connectée.</p><div className="info-box"><span>💡</span><div><strong>En attendant</strong><p>Tu peux déjà explorer Epiverse comme étudiant. Le rôle {role.toLowerCase()} reste en attente dans cette démo.</p></div></div><button className="primary cyan" onClick={() => setStep(8)}>Explorer Epiverse<Icon name="arrow" /></button></>}
          </>}
          {notice && <p className="notice" role="status">{notice}</p>}
        </div>
        <footer className="auth-footer"><span>© Epiverse 2026</span><button className="text-button" onClick={() => setDetail({ title: 'À propos de cette démo', description: 'Cette interface est une adaptation web du design mobile fourni. Les données sont fictives, les actions restent locales et aucun compte n’est créé. Les conditions d’utilisation seront ajoutées avant la mise en service.' })}>À propos de la démo ↗</button></footer>
      </main>
    </div> : <div className="dashboard-layout">
      <aside className="sidebar"><a className="logo" href="#" onClick={e => { e.preventDefault(); navigate('Accueil') }}><span className="logo-symbol">✦</span> Epiverse</a><div className="sidebar-caption">TON UNIVERS ÉTUDIANT</div><nav aria-label="Navigation principale">{(['Accueil', 'Stages', 'Mentors', 'Ressources', 'Profil'] as Page[]).map((item, index) => <button key={item} className={page === item ? 'active' : ''} aria-current={page === item ? 'page' : undefined} onClick={() => navigate(item)}><Icon name={(['home', 'briefcase', 'people', 'bookmark', 'user'] as IconName[])[index]} /><span>{item}</span>{item === 'Stages' && <span className="nav-count">3</span>}</button>)}</nav><div className="sidebar-campus"><div className="campus-symbol">🏛️</div><strong>Ton campus, connecté.</strong><p>{school}<br />Un monde de possibilités.</p><span className="campus-pill"><span /> Campus en ligne</span></div><div className="sidebar-bottom"><div className="avatar">{initials}</div><div><strong>{name} {lastName}</strong><span>{pending ? 'Étudiant · En attente' : 'Étudiant'}</span></div><button title="Quitter la démo" aria-label="Quitter la démo" onClick={() => { setStep(0); setPassword(''); setNotice('') }}>↗</button></div></aside>
      <div className="dashboard-main"><header className="dashboard-header"><div className="breadcrumb">Mon univers <span>/</span> <strong>{page}</strong></div><div className="header-actions"><span className="demo-label">Démo · données fictives</span><button className="icon-button" aria-label="Recherche globale" onClick={() => navigate('Recherche')}><Icon name="search" /></button><button className="icon-button" aria-label="Notifications" onClick={() => navigate('Notifications')}><Icon name="bell" /><span className="notification-dot" /></button><button className="avatar" aria-label="Ouvrir mon profil" onClick={() => navigate('Profil')}>{initials}</button></div></header>
      <main className="dashboard-content">
        {pending && <div className="pending-banner">⌛ <span><strong>Demande {role} en cours</strong> · Validation simulée, aucun envoi effectué.</span></div>}
        {!(['Mentors', 'Ressources', 'Associations', 'Sessions', 'Notifications', 'Recherche'] as Page[]).includes(page) && <><div className="page-heading"><div><p className="eyebrow">{page === 'Accueil' ? 'BIENVENUE DANS TON UNIVERS ✦' : 'TON ESPACE EPIVERSE'}</p><h1>{page === 'Accueil' ? <>Bonjour, {name}<span className="hello-star">✦</span></> : page === 'Stages' ? 'Ta prochaine aventure.' : page === 'Mentors' ? 'Avance bien entouré.' : 'Ton profil.'}</h1><p>{page === 'Accueil' ? 'De nouvelles rencontres. De belles opportunités. À toi de jouer.' : page === 'Stages' ? 'Découvre les opportunités qui te ressemblent.' : page === 'Mentors' ? 'Des personnes pour t’aider à trouver ta voie.' : 'Un espace qui te ressemble, une expérience pour toi.'}</p></div><span className="campus-location">📍 {school}</span></div>
        {page !== 'Profil' && <label className="search-box"><Icon name="search" /><input aria-label="Rechercher" placeholder={page === 'Mentors' ? 'Rechercher un mentor, une spécialité…' : 'Rechercher un événement, un stage, une opportunité…'} value={query} onChange={e => setQuery(e.target.value)} /><span className="search-hint">Explorer ton univers</span></label></>}
        {page === 'Accueil' && <>
          <div className="featured-grid"><article className="featured-job"><div className="card-top"><span className="tiny-label">✦ MATCHÉ POUR TOI · DÉMO</span><span className="match-score">React & TypeScript</span></div><div className="featured-orb" /><span className="feature-category">TA PROCHAINE ÉTAPE</span><h2>Frontend Engineer<br />Intern</h2><p>Lyon · 6 mois · Jusqu’au 15 mai</p><div className="card-actions"><button className="small-button cyan" onClick={() => setDetail(jobs[0])}>Voir l’opportunité <Icon name="arrow" size={16} /></button><button className={`save-button ${saved.includes(1) ? 'saved' : ''}`} aria-pressed={saved.includes(1)} onClick={() => toggleSaved(1)}><Icon name="bookmark" size={16} />{saved.includes(1) ? 'Enregistré' : 'Sauver'}</button></div></article><article className="featured-event"><span className="tiny-label">✦ DÉCOUVRE EPIVERSE</span><div className="event-art" aria-hidden="true"><span>✦</span><div /><span>✧</span></div><div><span className="feature-category">CONNECTE-TOI À TON CAMPUS</span><h2>Des idées. Une équipe.<br />Un hackathon.</h2><p>Rejoins 200+ étudiants à Lyon.</p><button className="small-button light-button" onClick={() => setDetail({ title: events[0].title, description: events[0].description })}>Découvrir l’événement <Icon name="arrow" size={16} /></button></div></article></div>
          <div className="dashboard-columns"><section className="events-section"><div className="section-heading"><div><p className="eyebrow">À NOTER DANS TON AGENDA</p><h2>Événements près de toi</h2></div><button className="text-button" onClick={() => setDetail({ title: 'Agenda du campus', description: events.map(event => `${event.date} : ${event.title} — ${event.place}`).join('\n\n') })}>Tout voir <Icon name="arrow" size={16} /></button></div><div className="event-list">{shownEvents.map(event => <button className="event-card" key={event.title} onClick={() => setDetail(event)}><div className={`date-block ${event.color}`}><small>{event.month}</small><strong>{event.day}</strong></div><div className="event-copy"><span className={`event-badge ${event.color}`}>{event.date}</span><h3>{event.title}</h3><p>{event.place}</p></div><span className="event-arrow"><Icon name="arrow" size={18} /></span></button>)}{!shownEvents.length && <p className="empty-state">Aucun événement ne correspond à ta recherche.</p>}</div></section><aside className="explore-panel"><span className="tiny-label">UN PEU PLUS LOIN</span><h2>Et si tu explorais<br />un nouvel horizon ?</h2><p>Un mentor, une association, un projet.<br />Il suffit parfois d’une rencontre.</p><button className="small-button" onClick={() => navigate('Mentors')}>Rencontrer un mentor <Icon name="arrow" size={16} /></button><div className="explore-decoration" aria-hidden="true">✦</div></aside></div>
          <section className="resources-section"><div className="section-heading"><div><p className="eyebrow">TOUT POUR AVANCER</p><h2>Ton univers en un clin d’œil</h2></div></div><div className="resource-grid">{[['💼', 'Ton prochain stage', 'Des pistes pour construire ton avenir.', 'Explorer les stages', 'Stages'], ['🤝', 'Un coup de pouce', 'Des mentors pour te guider.', 'Découvrir les mentors', 'Mentors'], ['📚', 'Les bonnes ressources', 'Cours, aides et outils au même endroit.', 'Explorer les ressources', 'Ressources'], ['🏛️', 'Une communauté', 'Rencontre les associations de ton campus.', 'Découvrir les associations', 'Associations']].map(([emoji, title, copy, action, target]) => <article className="resource-card" key={title}><span className="resource-emoji">{emoji}</span><h3>{title}</h3><p>{copy}</p><button className="text-button" onClick={() => navigate(target as Page)}>{action}<Icon name="arrow" size={16} /></button></article>)}</div></section>
        </>}
        {page === 'Stages' && <><div className="filter-row" aria-label="Filtrer les stages">{['Tous', 'Tech', 'Design', 'Business', 'Enregistrés'].map(item => <button className={`interest-pill ${filter === item ? 'active' : ''}`} aria-pressed={filter === item} key={item} onClick={() => setFilter(item)}>{item}{item === 'Enregistrés' ? ` (${saved.length})` : ''}</button>)}</div><div className="jobs-grid">{shownJobs.map(job => <article className="job-card" key={job.id}><div className="job-top"><span className={`company-avatar ${job.color}`}>{job.initials}</span><button className={`icon-button ${saved.includes(job.id) ? 'is-saved' : ''}`} aria-label={`${saved.includes(job.id) ? 'Retirer' : 'Enregistrer'} ${job.title}`} aria-pressed={saved.includes(job.id)} onClick={() => toggleSaved(job.id)}><Icon name="bookmark" /></button></div><p className="eyebrow">{job.company} · {job.category}</p><h2>{job.title}</h2><p>{job.meta}</p><div className="job-tags">{job.tags.map(tag => <span key={tag}>{tag}</span>)}</div><button className="secondary" onClick={() => setDetail(job)}>Voir l’opportunité<Icon name="arrow" size={16} /></button></article>)}</div>{!shownJobs.length && <p className="empty-state">Aucune opportunité trouvée. Essaie une autre recherche ou enregistre un stage.</p>}</>}
        {(['Mentors', 'Ressources', 'Associations', 'Sessions', 'Notifications', 'Recherche'] as Page[]).includes(page) && <CommunityScreens page={page as 'Mentors' | 'Ressources' | 'Associations' | 'Sessions' | 'Notifications' | 'Recherche'} onNavigate={navigate} />}
        {page === 'Profil' && <div className="profile-grid"><section className="profile-card"><div className="profile-avatar">{initials}</div><h2>{name} {lastName}</h2><p>{school} · {year}</p><span className="interest-pill active">{pending ? 'Étudiant · Validation en attente' : 'Étudiant'}</span><div className="profile-divider" /><h3>Mes centres d’intérêt</h3><div className="interest-grid">{interests.map(item => <button className={`interest-pill ${selectedInterests.includes(item) ? 'active' : ''}`} aria-pressed={selectedInterests.includes(item)} key={item} onClick={() => setSelectedInterests(current => current.includes(item) ? current.filter(value => value !== item) : [...current, item])}>{item}</button>)}</div></section><section className="profile-card"><h2>Mes préférences</h2><p>Choisis ce que tu souhaites recevoir.</p><div className="notification-list">{['Nouvelles opportunités', 'Rappels d’événements', 'Messages mentors'].map((title, index) => <div className="notification-option" key={title}><strong id={`profile-toggle-${index}`}>{title}</strong><button role="switch" aria-checked={notifications[index]} aria-labelledby={`profile-toggle-${index}`} className={`switch ${notifications[index] ? 'on' : ''}`} onClick={() => setNotifications(current => current.map((value, i) => i === index ? !value : value))}><span /></button></div>)}</div><p className="field-help">Les préférences restent locales et sont réinitialisées au rechargement.</p><button className="secondary" onClick={() => { setStep(0); setPassword(''); setNotice('') }}>Quitter la démo<Icon name="arrow" size={16} /></button></section></div>}
        <footer className="dashboard-footer"><span>Epiverse · Ton univers étudiant</span><span>Fait pour les rencontres qui comptent ✦</span></footer>
      </main></div>
    </div>}
    {detail && <div className="modal-backdrop" onClick={() => setDetail(null)}><section ref={modalRef} className="detail-modal" role="dialog" aria-modal="true" aria-labelledby="detail-title" onClick={e => e.stopPropagation()} onKeyDown={e => {
      if (e.key === 'Escape') setDetail(null)
      if (e.key === 'Tab') {
        const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('button')
        const first = buttons[0]
        const last = buttons[buttons.length - 1]
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last?.focus() }
        if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first?.focus() }
      }
    }}><button autoFocus className="icon-button modal-close" aria-label="Fermer" onClick={() => setDetail(null)}><Icon name="close" /></button><p className="eyebrow">DÉCOUVRIR EPIVERSE</p><h2 id="detail-title">{detail.title}</h2><p className="detail-description">{detail.description}</p><div className="demo-info">Démonstration front-end · Données fictives · Aucune action externe</div><button className="primary" onClick={() => setDetail(null)}>C’est compris<Icon name="check" size={18} /></button></section></div>}
  </>
}

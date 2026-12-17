import { useMemo, useState } from 'react'
import './CommunityScreens.css'

type CommunityPage = 'Ressources' | 'Associations' | 'Mentors' | 'Sessions' | 'Notifications' | 'Recherche' | 'Profil'

const resources = [
  { id: 1, title: 'Préparer son entretien technique', type: 'Guide', category: 'Carrière', duration: '15 min', reads: '2,3k', rating: '4.8', icon: '📘', description: 'Prépare les étapes clés de ton entretien : fondamentaux, algorithmes, exemples concrets et questions à poser.' },
  { id: 2, title: 'Comment construire un CV qui se démarque', type: 'Vidéo', category: 'Carrière', duration: '8 min', reads: '1,1k', rating: '4.7', icon: '🎬', description: 'Structure ton CV, valorise tes projets et adapte ta candidature à chaque opportunité.' },
  { id: 3, title: 'Générateur de lettre de motivation IA', type: 'Outil', category: 'Carrière', duration: 'Personnalisé', reads: '—', rating: 'Nouveau', icon: '🛠️', description: 'Un outil de démonstration pour organiser tes idées et préparer une lettre personnalisée.' },
  { id: 4, title: 'Négocier son salaire en première embauche', type: 'Guide', category: 'Carrière', duration: '12 min', reads: '890', rating: '4.6', icon: '📘', description: 'Comprends les repères de rémunération et prépare une discussion sereine.' },
  { id: 5, title: 'Réussir sa première année', type: 'Guide', category: 'Académique', duration: '10 min', reads: '1,8k', rating: '4.9', icon: '🎓', description: 'Des conseils pratiques pour organiser ton travail et trouver ton rythme.' },
  { id: 6, title: 'Les aides financières étudiantes', type: 'Guide', category: 'Aides finan.', duration: '7 min', reads: '760', rating: '4.8', icon: '💰', description: 'Repère les principales aides et les démarches à anticiper.' },
  { id: 7, title: 'Prendre soin de son équilibre', type: 'Vidéo', category: 'Bien-être', duration: '6 min', reads: '540', rating: '4.7', icon: '🌱', description: 'Quelques habitudes simples pour préserver ton énergie pendant tes études.' },
]
const categories = [
  { name: 'Académique', icon: '🎓', count: 24 },
  { name: 'Carrière', icon: '💼', count: 38 },
  { name: 'Aides finan.', icon: '💰', count: 12 },
  { name: 'Bien-être', icon: '🌱', count: 9 },
]
const associations = [
  { id: 1, initials: 'EL', name: 'Epitech Lyon Coding', school: 'Epitech Lyon', members: 348, events: 42, rating: '4.7', tags: ['Tech', 'Hackathon'], description: 'L’association tech d’Epitech Lyon. On organise hackathons, talks et meetups pour booster ta carrière dev.' },
  { id: 2, initials: 'JM', name: 'Junior Marketing INSA', school: 'INSA Lyon', members: 89, events: 12, rating: '4.6', tags: ['Business', 'Marketing'], description: 'Une association étudiante tournée vers le conseil, les projets et les rencontres professionnelles.' },
  { id: 3, initials: 'CL', name: 'Club Lecture', school: 'INSA Lyon', members: 67, events: 8, rating: '4.8', tags: ['Culture', 'Lecture'], description: 'Un espace convivial pour partager des lectures et organiser des rencontres culturelles.' },
]
const requests = [
  { id: 1, name: 'Lucas Martin', initials: 'LM', school: 'Epitech Lyon · M1 Tech', topic: 'Orientation carrière', duration: '30 min', date: 'Mardi 13 mai · 14h30', message: 'Salut Julien ! Je suis en Master 1 Tech à Epitech Lyon et j’hésite entre me spécialiser en backend ou faire du full-stack. J’aimerais ton avis sur…', received: 'Il y a 3 h' },
  { id: 2, name: 'Emma Berger', initials: 'EB', school: 'Epitech Lyon · M2', topic: 'Entretien', duration: '45 min', date: 'Jeudi 15 mai · 16h', message: 'Je prépare un entretien et j’aimerais avoir quelques conseils pour bien présenter mes projets.', received: 'Il y a 1 j' },
  { id: 3, name: 'Thomas Petit', initials: 'TP', school: 'Epitech Lyon · M1', topic: 'Discussion', duration: '30 min', date: 'Vendredi 16 mai · 10h', message: 'J’aimerais échanger sur les premières expériences en entreprise.', received: 'Il y a 2 j' },
]
const sessions = [
  { id: 1, name: 'Lucas Martin', initials: 'LM', topic: 'Orientation carrière', date: 'Mardi 13 mai · 14h30', duration: '30 min', state: 'À venir' },
  { id: 2, name: 'Emma Berger', initials: 'EB', topic: 'Entretien', date: 'Jeudi 15 mai · 16h', duration: '45 min', state: 'À venir' },
  { id: 3, name: 'Thomas Petit', initials: 'TP', topic: 'Discussion', date: 'Vendredi 16 mai · 10h', duration: '30 min', state: 'À venir' },
]
const notifications = [
  { id: 1, icon: '✦', title: '3 nouveaux stages correspondent à ton profil', time: 'Il y a 12 min', group: 'Stages', unread: true },
  { id: 2, icon: '🤝', title: 'Julien Lefèvre a accepté ta demande', time: 'Il y a 1 h', group: 'Mentor', unread: true },
  { id: 3, icon: '🎉', title: 'Nouvel événement : Hackathon Junior 2026', time: 'Il y a 3 h', group: 'Événements', unread: true },
  { id: 4, icon: '✓', title: 'Candidature reçue chez Datadog', time: 'Hier · 14 h', group: 'Stages', unread: false },
  { id: 5, icon: '⏰', title: 'Rappel : Tech Career Fair samedi', time: 'Hier · 9 h', group: 'Événements', unread: false },
]

export function CommunityScreens({ page, onNavigate }: { page: CommunityPage; onNavigate: (page: CommunityPage) => void }) {
  const [category, setCategory] = useState('Tous')
  const [resourceQuery, setResourceQuery] = useState('')
  const [selectedResource, setSelectedResource] = useState<(typeof resources)[number] | null>(null)
  const [saved, setSaved] = useState<number[]>([1, 2, 3, 4])
  const [selectedAssociation, setSelectedAssociation] = useState<(typeof associations)[number] | null>(null)
  const [following, setFollowing] = useState<number[]>([])
  const [selectedRequest, setSelectedRequest] = useState<(typeof requests)[number] | null>(null)
  const [decision, setDecision] = useState<'accept' | 'decline' | null>(null)
  const [declineReason, setDeclineReason] = useState('Pas disponible à ce créneau')
  const [message, setMessage] = useState('')
  const [associationFilter, setAssociationFilter] = useState('Toutes')
  const [notificationFilter, setNotificationFilter] = useState('Toutes')
  const [globalQuery, setGlobalQuery] = useState('')
  const [readAll, setReadAll] = useState(false)
  const [sessionDetail, setSessionDetail] = useState<(typeof sessions)[number] | null>(null)

  const filteredResources = useMemo(() => resources.filter(item =>
    (category === 'Tous' || (category === 'Enregistrés' ? saved.includes(item.id) : item.category === category)) &&
    `${item.title} ${item.type}`.toLowerCase().includes(resourceQuery.toLowerCase())), [category, resourceQuery, saved])
  const filteredNotifications = notifications.filter(item => notificationFilter === 'Toutes' || item.group === notificationFilter)
  const closeRequest = () => { setSelectedRequest(null); setDecision(null); setMessage('') }

  return <section className="community-screen">
    {page === 'Ressources' && <>
      <header className="community-heading"><div><p className="community-eyebrow">RESSOURCES ✦</p><h1>{selectedResource ? selectedResource.title : 'Pour ton parcours'}</h1><p>Des guides, vidéos et outils pour avancer à ton rythme.</p></div><button className="community-icon-button" onClick={() => setCategory('Enregistrés')} aria-label="Voir les ressources sauvegardées">♡</button></header>
      {selectedResource ? <div className="resource-detail">
        <button className="community-back" onClick={() => setSelectedResource(null)}>← Retour aux ressources</button>
        <div className="resource-hero"><span>{selectedResource.icon}</span><small>{selectedResource.type.toUpperCase()} · ★ {selectedResource.rating}</small></div>
        <div className="resource-meta">Par Carrière Epiverse · {selectedResource.duration} de lecture</div>
        <div className="resource-highlight"><strong>✦ À retenir</strong><p>Préparer 3 anecdotes STAR · Maîtriser les algos de base · Poser 5 questions à l’entreprise</p></div>
        <p className="resource-body">{selectedResource.description}</p>
        <h3>1. Maîtrise les fondamentaux</h3><p className="resource-body">Algorithmes, structures de données, complexité — c’est la base de tout entretien technique.</p>
        <button className="community-primary" onClick={() => setSaved(current => current.includes(selectedResource.id) ? current.filter(id => id !== selectedResource.id) : [...current, selectedResource.id])}>{saved.includes(selectedResource.id) ? 'Retirer des sauvegardes' : 'Enregistrer la ressource'}</button>
      </div> : <><div className="community-feature"><span>✦ RECOMMANDÉ POUR TOI</span><h2>Préparer son entretien technique</h2><p>Guide complet · 15 min de lecture</p><button onClick={() => setSelectedResource(resources[0])}>Lire le guide →</button></div>
        <div className="community-section-title"><h2>Catégories</h2><button onClick={() => setCategory('Tous')}>Tout voir →</button></div><div className="community-chips"><button className={category === 'Tous' ? 'active' : ''} onClick={() => setCategory('Tous')}>Toutes</button><button className={category === 'Enregistrés' ? 'active' : ''} onClick={() => setCategory('Enregistrés')}>♡ Mes sauvegardes ({saved.length})</button></div>
        <div className="category-grid">{categories.map(item => <button key={item.name} className={category === item.name ? 'selected' : ''} onClick={() => setCategory(item.name)}><span>{item.icon}</span><strong>{item.name}</strong><small>{item.count} ressources</small></button>)}</div>
        <div className="community-section-title"><h2>{category === 'Tous' ? 'Populaires cette semaine' : category}</h2><span>{filteredResources.length} ressources</span></div>
        <div className="community-search"><span>⌕</span><input aria-label="Rechercher une ressource" placeholder="Cherche un guide, un cours…" value={resourceQuery} onChange={e => setResourceQuery(e.target.value)} /></div>
        <div className="resource-list">{filteredResources.map(item => <button className="resource-row" key={item.id} onClick={() => setSelectedResource(item)}><span className="resource-row-icon">{item.icon}</span><span className="resource-row-copy"><strong>{item.title}</strong><small>{item.type} · {item.duration} · {item.reads} lectures</small></span><span className="resource-rating">★ {item.rating}</span></button>)}</div>
        <button className="community-secondary" onClick={() => setCategory('Tous')}>Voir toutes les ressources</button>
      </>}
    </>}
    {page === 'Associations' && <>
      <header className="community-heading"><div><p className="community-eyebrow">ASSOCIATIONS ✦</p><h1>{selectedAssociation ? selectedAssociation.name : 'Découvre'}</h1><p>{selectedAssociation ? selectedAssociation.school : 'Trouve une communauté qui te ressemble.'}</p></div><span className="community-orb">✦</span></header>
      {selectedAssociation ? <div className="association-profile">
        <div className="association-cover"><span>{selectedAssociation.initials}</span></div><h2>{selectedAssociation.name} <span className="verified">✓</span></h2><p className="association-school">{selectedAssociation.school}</p><p className="association-description">{selectedAssociation.description}</p>
        <div className="association-stats"><div><strong>{selectedAssociation.members}</strong><small>Membres</small></div><div><strong>{selectedAssociation.events}</strong><small>Événements</small></div><div><strong>★ {selectedAssociation.rating}</strong><small>Note</small></div></div>
        <div className="association-actions"><button className="community-primary" onClick={() => setFollowing(current => current.includes(selectedAssociation.id) ? current.filter(id => id !== selectedAssociation.id) : [...current, selectedAssociation.id])}>{following.includes(selectedAssociation.id) ? '✓ Suivi' : 'Suivre'}</button><button className="community-secondary" onClick={() => setMessage('Un message de contact sera disponible après connexion à l’API.')}>Contacter</button></div>
        {following.includes(selectedAssociation.id) && <div className="community-notice">✓ Tu suis {selectedAssociation.name}. Tu seras notifié de ses nouveaux événements.</div>}
        <h3>Prochains événements</h3><div className="resource-row"><span className="resource-row-icon">📅</span><span className="resource-row-copy"><strong>Hackathon Junior 2026</strong><small>Samedi 18 mai · 18h · Bât. C</small></span></div>
        <button className="community-back" onClick={() => setSelectedAssociation(null)}>← Retour à l’annuaire</button>
      </div> : <><div className="community-search"><span>⌕</span><input placeholder="Nom, école…" aria-label="Rechercher une association" value={globalQuery} onChange={e => setGlobalQuery(e.target.value)} /></div><div className="community-chips">{['Toutes', 'Tech', 'Sport', 'Engagé', 'Culture'].map(item => <button className={associationFilter === item ? 'active' : ''} key={item} onClick={() => setAssociationFilter(item)}>{item}</button>)}</div><div className="community-section-title"><h2>À la une cette semaine</h2></div><div className="community-feature association-feature"><span>✦ À LA UNE</span><h2>Epitech Lyon Coding</h2><p>348 membres · 12 événements ce mois</p><button onClick={() => setSelectedAssociation(associations[0])}>Voir le profil →</button></div><div className="community-section-title"><h2>Près de toi · Lyon</h2></div><div className="association-list">{associations.filter(item => `${item.name} ${item.school} ${item.tags.join(' ')}`.toLowerCase().includes(globalQuery.toLowerCase()) && (associationFilter === 'Toutes' || item.tags.includes(associationFilter))).map(item => <button className="association-row" key={item.id} onClick={() => setSelectedAssociation(item)}><span className="association-avatar">{item.initials}</span><span className="resource-row-copy"><strong>{item.name}</strong><small>{item.school} · {item.members} membres</small></span><span className="association-count">{item.events} événements</span></button>)}</div></>}
    </>}
    {page === 'Mentors' && <>
      <header className="community-heading"><div><p className="community-eyebrow">ESPACE MENTOR</p><h1>Bonjour Julien</h1><p>Voici ce qui se passe dans ton espace mentor.</p></div><span className="community-orb">✦</span></header>
      <div className="mentor-hero"><small>NOUVELLES DEMANDES</small><strong>3</strong><p>2 attendent ta réponse depuis hier</p><button onClick={() => setSelectedRequest(requests[0])}>Voir les demandes →</button></div>
      <div className="mentor-stats"><div><strong>23</strong><small>Sessions</small></div><div><strong>★ 4.9</strong><small>Note</small></div><div><strong>11.5</strong><small>Heures</small></div></div>
      <div className="community-section-title"><h2>Prochaines sessions</h2><button onClick={() => onNavigate('Sessions')}>Tout voir →</button></div>
      <div className="resource-list">{requests.slice(0, 2).map(item => <button className="resource-row" key={item.id} onClick={() => setSelectedRequest(item)}><span className="person-avatar">{item.initials}</span><span className="resource-row-copy"><strong>{item.name}</strong><small>{item.topic} · {item.date}</small></span><span className="tomorrow-tag">{item.id === 1 ? 'DEMAIN' : 'JEU.'}</span></button>)}</div>
      {selectedRequest && <div className="community-modal-backdrop" onClick={closeRequest}><section className="community-modal" onClick={e => e.stopPropagation()}><button className="community-modal-close" onClick={closeRequest}>×</button>{decision === 'accept' ? <><div className="modal-avatar">{selectedRequest.initials} ✓</div><h2>Confirmer avec {selectedRequest.name.split(' ')[0]} ?</h2><p>{selectedRequest.date} · {selectedRequest.duration}</p><label>Message (optionnel)<textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Salut ! J’ai hâte d’en discuter avec toi." /></label><button className="community-primary" onClick={closeRequest}>Accepter la session</button></> : decision === 'decline' ? <><h2>Pourquoi tu déclines ?</h2><p>{selectedRequest.name} recevra ta réponse.</p>{['Pas disponible à ce créneau', 'Hors de mon expertise', 'En pause mentorat', 'Autre'].map(reason => <button key={reason} className={declineReason === reason ? 'reason selected' : 'reason'} onClick={() => setDeclineReason(reason)}>{reason}</button>)}<label>Message pour {selectedRequest.name.split(' ')[0]}<textarea value={message} onChange={e => setMessage(e.target.value)} placeholder="Propose un autre créneau si tu le souhaites." /></label><button className="community-danger" onClick={closeRequest}>Envoyer la réponse</button></> : <><p className="community-eyebrow">DEMANDE DE SESSION</p><div className="request-person"><span className="person-avatar">{selectedRequest.initials}</span><div><strong>{selectedRequest.name}</strong><small>{selectedRequest.school} · {selectedRequest.received}</small></div></div><h3>Session demandée</h3><div className="request-box"><strong>{selectedRequest.topic}</strong><small>{selectedRequest.duration}</small><p>📅 {selectedRequest.date}</p></div><h3>Son message</h3><p className="request-message">“{selectedRequest.message}”</p><button className="community-primary" onClick={() => setDecision('accept')}>Accepter ✦</button><div className="modal-actions"><button className="community-secondary" onClick={() => setDecision('decline')}>Décliner</button><button className="community-secondary" onClick={closeRequest}>Fermer</button></div></>}</section></div>}
    </>}
    {page === 'Sessions' && <>
      <header className="community-heading"><div><p className="community-eyebrow">MENTORAT</p><h1>Mes sessions</h1><p>Retrouve tes prochains rendez-vous et leur historique.</p></div></header>
      <div className="community-chips"><button className="active">À venir · 4</button><button>Passées · 23</button></div><div className="community-section-title"><h2>Aujourd’hui</h2></div>
      <div className="session-feature"><span className="person-avatar">LM</span><div><strong>Lucas Martin</strong><small>Orientation carrière · 30 min</small></div><span className="session-time">14:30</span><button onClick={() => setSessionDetail(sessions[0])}>Rejoindre la visio</button></div>
      <div className="community-section-title"><h2>Cette semaine</h2></div><div className="resource-list">{sessions.slice(1).map(item => <button className="resource-row" key={item.id} onClick={() => setSessionDetail(item)}><span className="date-tile">{item.id === 2 ? '15' : '16'}<small>MAI</small></span><span className="resource-row-copy"><strong>{item.name}</strong><small>{item.topic} · {item.date}</small></span><span>›</span></button>)}</div>
      {sessionDetail && <div className="community-modal-backdrop" onClick={() => setSessionDetail(null)}><section className="community-modal" onClick={e => e.stopPropagation()}><button className="community-modal-close" onClick={() => setSessionDetail(null)}>×</button><div className="session-cover"><span>{sessionDetail.initials}</span><strong>{sessionDetail.name}</strong><small>{sessionDetail.topic} · {sessionDetail.duration}</small></div><div className="request-box">📅 {sessionDetail.date}</div><h3>Sujet de la session</h3><p className="request-message">“Hésitation entre se spécialiser en backend ou faire du full-stack. Souhaiterait des conseils sur la suite de son parcours après le Master.”</p><button className="community-primary" onClick={() => setSessionDetail(null)}>Rejoindre la visio ✦</button></section></div>}
    </>}
    {page === 'Notifications' && <>
      <header className="community-heading"><div><p className="community-eyebrow">TON ACTIVITÉ</p><h1>7 nouvelles</h1><p>Ne manque aucune information importante.</p></div><button className="community-text-button" onClick={() => setReadAll(true)}>Tout lire</button></header>
      <div className="community-chips">{['Toutes', 'Stages', 'Mentor', 'Événements'].map(item => <button className={notificationFilter === item ? 'active' : ''} key={item} onClick={() => setNotificationFilter(item)}>{item}</button>)}</div><div className="community-section-title"><h2>Aujourd’hui</h2></div>
      <div className="notification-list">{filteredNotifications.map(item => <article className={item.unread && !readAll ? 'notification-row unread' : 'notification-row'} key={item.id}><span className="notification-icon">{item.icon}</span><div><strong>{item.title}</strong><small>{item.time}</small></div>{item.unread && !readAll && <span className="unread-dot" />}</article>)}</div>
      <div className="community-section-title"><h2>Hier</h2></div><p className="community-muted">Les notifications plus anciennes apparaîtront ici.</p>
    </>}
    {page === 'Recherche' && <>
      <header className="community-heading"><div><p className="community-eyebrow">EXPLORER EPIVERSE</p><h1>Recherche</h1><p>Trouve stages, mentors, événements et ressources.</p></div></header>
      <div className="community-search global-search"><span>⌕</span><input autoFocus aria-label="Recherche globale" placeholder="Que recherches-tu ?" value={globalQuery} onChange={e => setGlobalQuery(e.target.value)} /><button onClick={() => setGlobalQuery('')}>×</button></div>
      {!globalQuery ? <><div className="community-section-title"><h2>Recherches récentes</h2><button onClick={() => setGlobalQuery('')}>Effacer</button></div><div className="recent-searches">{['datadog stage', 'mentor backend', 'hackathon lyon'].map(item => <button key={item} onClick={() => setGlobalQuery(item)}>↗ <span>{item}</span> ×</button>)}</div><div className="community-section-title"><h2>Suggestions pour toi ✦</h2></div><div className="community-chips">{['🚀 Startup tech', '🎨 UX designer', '☀️ Stage été', '🏛️ Associations Lyon', '💻 Hackathon'].map(item => <button key={item} onClick={() => setGlobalQuery(item.replace(/^\S+\s/, ''))}>{item}</button>)}</div><div className="community-section-title"><h2>🔥 Tendances</h2></div><div className="trend-row"><strong>1</strong><span>stages frontend</span><small>+34%</small></div><div className="trend-row"><strong>2</strong><span>mentor product</span><small>+21%</small></div></> : <><div className="community-section-title"><h2>Résultats pour « {globalQuery} »</h2></div>{[...resources.map(item => ({ title: item.title, subtitle: `Ressource · ${item.category}`, icon: item.icon })), ...associations.map(item => ({ title: item.name, subtitle: `Association · ${item.school}`, icon: '🏛️' }))].filter(item => `${item.title} ${item.subtitle}`.toLowerCase().includes(globalQuery.toLowerCase())).map(item => <div className="resource-row" key={item.title}><span className="resource-row-icon">{item.icon}</span><span className="resource-row-copy"><strong>{item.title}</strong><small>{item.subtitle}</small></span></div>)}</>}
    </>}
  </section>
}

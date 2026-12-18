/**
 * Demo fixtures. These power the current front-end while the API has no
 * business endpoints yet. Each list is typed so that swapping it for a real
 * `apiGet(...)` call later is a localised change.
 */

export interface Job {
  id: number
  title: string
  company: string
  category: string
  initials: string
  color: string
  meta: string
  tags: string[]
  description: string
}

export interface EventItem {
  title: string
  date: string
  day: string
  month: string
  place: string
  type: string
  color: string
  description: string
}

export interface Mentor {
  initials: string
  fullName: string
  specialty: string
  color: string
}

export const interests = [
  '💻 Tech', '📈 Business', '🎨 Design', '🌍 International', '🚀 Startup', '🔬 Recherche',
  '📣 Culture', '⚽ Sport', '🌱 Engagement', '🎮 Gaming', '🎵 Musique', '🍃 Écologie',
]

export const jobs: Job[] = [
  { id: 1, title: 'Frontend Engineer Intern', company: 'Lyon', category: 'Tech', initials: 'L', color: 'blue', meta: '6 mois · À partir de juin', tags: ['React', 'TypeScript', 'Stage'], description: 'Participe à la création d’interfaces web accessibles et intuitives au sein d’une équipe produit. Une belle occasion de développer tes compétences React et TypeScript.' },
  { id: 2, title: 'Product Design Intern', company: 'Paris', category: 'Design', initials: 'P', color: 'peach', meta: '4 à 6 mois · Hybride', tags: ['Figma', 'UX / UI', 'Stage'], description: 'Imagine des expériences utiles pour les utilisateurs, de la recherche aux premiers prototypes. Travaille avec les équipes design et développement.' },
  { id: 3, title: 'Business Development Intern', company: 'Bordeaux', category: 'Business', initials: 'B', color: 'mint', meta: '6 mois · Septembre', tags: ['Business', 'Stratégie', 'Stage'], description: 'Accompagne une équipe dans le développement de ses partenariats et la découverte de nouvelles opportunités.' },
]

export const events: EventItem[] = [
  { title: 'Hackathon EpiTech', date: 'DEMAIN', day: '12', month: 'JUIN', place: '📍 Lyon · 18h00', type: 'Tech', color: 'peach', description: 'Une soirée pour imaginer, coder et construire ensemble. Rencontre les étudiants de ton campus autour de nouveaux projets.' },
  { title: 'Tech Career Fair', date: 'SAM 14', day: '14', month: 'JUIN', place: '🌐 En ligne · 14h00', type: 'Carrière', color: 'blue', description: 'Échange avec des professionnels, découvre leurs métiers et prépare ta prochaine étape.' },
  { title: 'Rencontre des associations', date: 'MAR 17', day: '17', month: 'JUIN', place: '📍 Campus Lyon · 12h00', type: 'Campus', color: 'mint', description: 'Découvre les associations du campus et trouve une initiative qui te ressemble.' },
]

export const mentors: Mentor[] = [
  { initials: 'AM', fullName: 'Amélie Martin', specialty: 'Design & UX', color: 'peach' },
  { initials: 'TD', fullName: 'Thomas Dubois', specialty: 'Développement web', color: 'blue' },
  { initials: 'LC', fullName: 'Lina Chen', specialty: 'Business & entrepreneuriat', color: 'mint' },
]

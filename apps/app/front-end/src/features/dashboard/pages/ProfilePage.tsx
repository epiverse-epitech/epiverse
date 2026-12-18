import { useNavigate } from 'react-router-dom'
import { Icon } from '../../../shared/ui/Icon'
import { useAuth } from '../../auth/useAuth'
import { interests } from '../../../data/fixtures'
import { PageHeading } from '../PageHeading'

const notificationTitles = ['Nouvelles opportunités', 'Rappels d’événements', 'Messages mentors']

export default function ProfilePage() {
  const navigate = useNavigate()
  const { profile, displayName, initials, isPendingRole, toggleInterest, toggleNotification, logout } = useAuth()

  function quit() {
    logout()
    navigate('/')
  }

  return (
    <>
      <PageHeading eyebrow="TON ESPACE EPIVERSE" title="Ton profil." subtitle="Un espace qui te ressemble, une expérience pour toi." />

      <div className="profile-grid">
        <section className="profile-card">
          <div className="profile-avatar">{initials}</div>
          <h2>{displayName} {profile.lastName}</h2>
          <p>{profile.school} · {profile.year}</p>
          <span className="interest-pill active">{isPendingRole ? 'Étudiant · Validation en attente' : 'Étudiant'}</span>
          <div className="profile-divider" />
          <h3>Mes centres d’intérêt</h3>
          <div className="interest-grid">
            {interests.map(item => (
              <button className={`interest-pill ${profile.interests.includes(item) ? 'active' : ''}`} aria-pressed={profile.interests.includes(item)} key={item} onClick={() => toggleInterest(item)}>{item}</button>
            ))}
          </div>
        </section>
        <section className="profile-card">
          <h2>Mes préférences</h2>
          <p>Choisis ce que tu souhaites recevoir.</p>
          <div className="notification-list">
            {notificationTitles.map((title, index) => (
              <div className="notification-option" key={title}>
                <strong id={`profile-toggle-${index}`}>{title}</strong>
                <button role="switch" aria-checked={profile.notifications[index]} aria-labelledby={`profile-toggle-${index}`} className={`switch ${profile.notifications[index] ? 'on' : ''}`} onClick={() => toggleNotification(index)}><span /></button>
              </div>
            ))}
          </div>
          <p className="field-help">Les préférences restent locales et sont réinitialisées au rechargement.</p>
          <button className="secondary" onClick={quit}>Quitter la démo<Icon name="arrow" size={16} /></button>
        </section>
      </div>
    </>
  )
}

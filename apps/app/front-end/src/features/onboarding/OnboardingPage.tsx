import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../../shared/ui/Icon'
import { Planet } from '../../shared/ui/Planet'
import { useModal } from '../../shared/ui/useModal'
import { useAuth } from '../auth/useAuth'
import type { Role } from '../auth/auth-context'
import { interests } from '../../data/fixtures'

const roleOptions: Role[] = ['Étudiant', 'Mentor', 'Association']
const roleEmojis = ['🎓', '💡', '🏛️']
const roleBlurbs = [
  'Découvre événements, stages et mentors',
  'Accompagne des étudiants',
  'Organise et promeus des événements',
]
const schools = ['Epitech Lyon', 'Epitech Paris', 'Epitech Bordeaux', 'Autre campus']
const years = ['Bachelor 1', 'Bachelor 2', 'Bachelor 3', 'Master 1', 'Master 2']
const notificationCopy: [string, string, string][] = [
  ['🚀', 'Nouvelles opportunités', 'Stages et événements qui te correspondent'],
  ['⏰', 'Rappels d’événements', '24h avant chaque événement'],
  ['💬', 'Messages mentors', 'Réponses à tes demandes'],
]

/** The welcome screen plus the sign-up / login wizard, mounted at `/`. */
export default function OnboardingPage() {
  const navigate = useNavigate()
  const { openDetail } = useModal()
  const {
    profile, updateProfile, toggleInterest, toggleNotification,
    initials, isPendingRole, register, login, enterAsGuest, completeOnboarding,
  } = useAuth()

  const [step, setStep] = useState(0)
  const [isLoginMode, setIsLoginMode] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [notice, setNotice] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    if (step === 1 && isLoginMode) {
      setPassword('')
      await login({ email, password })
      navigate('/app')
      return
    }
    if (step === 1) {
      setPassword('')
      await register({ email, password })
    }
    setStep(step + 1)
  }

  function finish() {
    if (isPendingRole) {
      setStep(7)
      return
    }
    completeOnboarding()
    navigate('/app')
  }

  function enterApp() {
    completeOnboarding()
    navigate('/app')
  }

  const titles = ['', isLoginMode ? 'Heureux de te revoir.' : 'Crée ton compte', 'Vérifie ton email', 'Tu es ?', 'Ton profil', 'Tes centres d’intérêt', 'Tes notifications', 'Demande envoyée !']
  const subtitles = ['', isLoginMode ? 'Retrouve ton univers étudiant.' : 'Rejoins l’univers étudiant ✦', 'Une dernière étape avant de découvrir ton univers.', 'Choisis ton profil sur Epiverse', 'Pour personnaliser ton expérience', 'Choisis-en au moins 3', 'Tu peux les modifier à tout moment dans tes paramètres', 'Ton aventure Epiverse commence ici.']
  const progress = ['Compte', 'Profil', 'Intérêts', 'Préférences']

  return (
    <div className="auth-layout">
      <aside className="universe-panel">
        <a className="logo light" href="#" onClick={event => { event.preventDefault(); setStep(0) }}>
          <span className="logo-symbol">✦</span> Epiverse
        </a>
        <div className="universe-content">
          <div className="tiny-label">TON UNIVERS ÉTUDIANT</div>
          <Planet />
          <h1>Un univers.<br />Mille possibilités.</h1>
          <p>Les bonnes rencontres, les bons événements,<br className="desktop-break" /> la prochaine opportunité. Tout commence ici.</p>
          <div className="community">
            <div className="avatar-stack"><span>SM</span><span>JL</span><span>AK</span><span>+</span></div>
            <span>Connecte-toi à la vie de ton campus</span>
          </div>
        </div>
        <div className="universe-footer"><span>Événements · Stages · Mentorat</span><span>✦</span></div>
      </aside>
      <main className="auth-main">
        <div className="auth-top"><span>LA VIE ÉTUDIANTE, CONNECTÉE.</span><span className="demo-label">Démo front-end</span></div>
        {step > 0 && step < 7 && (
          <div className="onboarding-progress" aria-label={`Étape ${step} sur 6`}>
            {progress.map((label, index) => (
              <div className={index <= (step < 3 ? 0 : step < 5 ? 1 : step - 3) ? 'done' : ''} key={label}><span /><small>{label}</small></div>
            ))}
          </div>
        )}
        <div className={`auth-card ${step === 0 ? 'welcome' : ''}`}>
          {step === 0 ? (
            <>
              <div className="welcome-symbol">✦</div>
              <p className="eyebrow">BIENVENUE SUR EPIVERSE</p>
              <h2>Ta prochaine opportunité<br />est juste ici.</h2>
              <p className="muted">Un espace pour explorer, rencontrer et avancer.<br />Pensé pour toi, connecté à ton campus.</p>
              <button className="primary cyan" onClick={() => { setIsLoginMode(false); setStep(1) }}>Créer un compte <Icon name="arrow" /></button>
              <button className="secondary" onClick={() => { setIsLoginMode(true); setStep(1) }}>J’ai déjà un compte</button>
              <button className="text-button demo-link" onClick={() => { enterAsGuest(); navigate('/app') }}>Explorer la démo sans compte <span>↗</span></button>
              <div className="welcome-benefits"><span>✦ À ton rythme</span><span>✦ Au même endroit</span><span>✦ Pour ton avenir</span></div>
            </>
          ) : (
            <>
              {step < 7 && <button className="back-button" aria-label="Revenir à l’étape précédente" onClick={() => { setStep(step - 1); setNotice('') }}>←</button>}
              {step === 2 && <div className="mail-illustration"><Icon name="mail" size={42} /><span>✦</span></div>}
              {step === 7 && <div className="success-orbit"><Planet small /></div>}
              <h2>{titles[step]}</h2>
              <p className="auth-subtitle">{subtitles[step]}</p>

              {step === 1 && (
                <form onSubmit={submit}>
                  <label>Email<input type="email" autoComplete="email" placeholder="toi@epitech.eu" value={email} onChange={e => setEmail(e.target.value)} required /></label>
                  <label>Mot de passe<input type="password" autoComplete={isLoginMode ? 'current-password' : 'new-password'} placeholder="Ton mot de passe" value={password} onChange={e => setPassword(e.target.value)} minLength={8} pattern={isLoginMode ? undefined : '(?=.*[A-Z])(?=.*[0-9]).{8,}'} required /></label>
                  {!isLoginMode && <p className="field-help">Min. 8 caractères, 1 majuscule, 1 chiffre.</p>}
                  <div className="demo-info">Cette démo ne crée pas de compte et ne transmet pas tes informations. Utilise des données fictives.</div>
                  <button className="primary" type="submit">{isLoginMode ? 'Ouvrir la démo' : 'Continuer'}<Icon name="arrow" /></button>
                </form>
              )}

              {step === 2 && (
                <>
                  <p className="center-copy">Dans le parcours final, un lien sera envoyé à<br /><strong>{email}</strong>.</p>
                  <div className="info-box"><span>📬</span><div><strong>Pas reçu ?</strong><p>Vérifie tes spams ou demande un nouveau lien.</p></div></div>
                  <p className="field-help">Mode démo : aucun email n’est envoyé.</p>
                  <button className="secondary" onClick={() => setNotice('Simulation : le lien de vérification serait renvoyé par l’API.')}>Renvoyer le lien</button>
                  <button className="primary" onClick={() => { setStep(3); setNotice('') }}>Simuler la vérification<Icon name="arrow" /></button>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="role-list">
                    {roleOptions.map((item, index) => (
                      <button className={`role-option ${profile.role === item ? 'selected' : ''}`} key={item} aria-pressed={profile.role === item} onClick={() => updateProfile({ role: item })}>
                        <span className={`role-emoji role-${index}`}>{roleEmojis[index]}</span>
                        <span><strong>{item}</strong><small>{roleBlurbs[index]}</small></span>
                        {index > 0 && <span className="validation-tag">VALIDATION</span>}
                        {profile.role === item && <span className="selected-check"><Icon name="check" size={12} /></span>}
                      </button>
                    ))}
                  </div>
                  <button className="primary" onClick={() => setStep(4)}>Continuer<Icon name="arrow" /></button>
                </>
              )}

              {step === 4 && (
                <form onSubmit={submit}>
                  <div className="profile-avatar">{profile.firstName ? initials : 'SM'}<span><Icon name="user" size={13} /></span></div>
                  <div className="form-row">
                    <label>Prénom<input autoComplete="given-name" placeholder="Soumia" value={profile.firstName} onChange={e => updateProfile({ firstName: e.target.value })} required /></label>
                    <label>Nom<input autoComplete="family-name" placeholder="Michel" value={profile.lastName} onChange={e => updateProfile({ lastName: e.target.value })} required /></label>
                  </div>
                  <label>École<select value={profile.school} onChange={e => updateProfile({ school: e.target.value })}>{schools.map(item => <option key={item}>{item}</option>)}</select></label>
                  <label>Année<select value={profile.year} onChange={e => updateProfile({ year: e.target.value })}>{years.map(item => <option key={item}>{item}</option>)}</select></label>
                  <button className="primary">Continuer<Icon name="arrow" /></button>
                </form>
              )}

              {step === 5 && (
                <>
                  <div className="interest-grid">
                    {interests.map(item => (
                      <button className={`interest-pill ${profile.interests.includes(item) ? 'active' : ''}`} aria-pressed={profile.interests.includes(item)} key={item} onClick={() => toggleInterest(item)}>{item}</button>
                    ))}
                  </div>
                  <p className="field-help">{profile.interests.length} centre{profile.interests.length > 1 ? 's' : ''} d’intérêt sélectionné{profile.interests.length > 1 ? 's' : ''}</p>
                  <button className="primary" disabled={profile.interests.length < 3} onClick={() => setStep(6)}>Continuer<Icon name="arrow" /></button>
                </>
              )}

              {step === 6 && (
                <>
                  <div className="notification-list">
                    {notificationCopy.map(([emoji, title, description], index) => (
                      <div className="notification-option" key={title}>
                        <span>{emoji}</span>
                        <div><strong id={`toggle-${index}`}>{title}</strong><small>{description}</small></div>
                        <button className={`switch ${profile.notifications[index] ? 'on' : ''}`} role="switch" aria-checked={profile.notifications[index]} aria-labelledby={`toggle-${index}`} onClick={() => toggleNotification(index)}><span /></button>
                      </div>
                    ))}
                  </div>
                  <button className="primary" onClick={finish}>Terminer<Icon name="check" /></button>
                </>
              )}

              {step === 7 && (
                <>
                  <p className="center-copy">Ta demande pour devenir {profile.role.toLowerCase()} sera transmise à l’équipe Epiverse une fois l’API connectée.</p>
                  <div className="info-box"><span>💡</span><div><strong>En attendant</strong><p>Tu peux déjà explorer Epiverse comme étudiant. Le rôle {profile.role.toLowerCase()} reste en attente dans cette démo.</p></div></div>
                  <button className="primary cyan" onClick={enterApp}>Explorer Epiverse<Icon name="arrow" /></button>
                </>
              )}
            </>
          )}
          {notice && <p className="notice" role="status">{notice}</p>}
        </div>
        <footer className="auth-footer">
          <span>© Epiverse 2026</span>
          <button className="text-button" onClick={() => openDetail({ title: 'À propos de cette démo', description: 'Cette interface est une adaptation web du design mobile fourni. Les données sont fictives, les actions restent locales et aucun compte n’est créé. Les conditions d’utilisation seront ajoutées avant la mise en service.' })}>À propos de la démo ↗</button>
        </footer>
      </main>
    </div>
  )
}

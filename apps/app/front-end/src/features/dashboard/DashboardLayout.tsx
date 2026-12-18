import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { Icon } from '../../shared/ui/Icon'
import type { IconName } from '../../shared/ui/Icon'
import { useModal } from '../../shared/ui/useModal'
import { useAuth } from '../auth/useAuth'

interface NavItem {
  to: string
  label: string
  icon: IconName
  end?: boolean
  count?: number
}

const navItems: NavItem[] = [
  { to: '/app', label: 'Accueil', icon: 'home', end: true },
  { to: '/app/stages', label: 'Stages', icon: 'briefcase', count: 3 },
  { to: '/app/mentors', label: 'Mentors', icon: 'people' },
  { to: '/app/profil', label: 'Profil', icon: 'user' },
]

/** Sidebar + header shell around the routed dashboard pages, gated by the session. */
export default function DashboardLayout() {
  const navigate = useNavigate()
  const location = useLocation()
  const { openDetail } = useModal()
  const { session, profile, displayName, initials, isPendingRole, logout } = useAuth()

  if (!session) return <Navigate to="/" replace />

  const current = navItems.find(item => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to))) ?? navItems[0]

  function quit() {
    logout()
    navigate('/')
  }

  return (
    <div className="dashboard-layout">
      <aside className="sidebar">
        <Link className="logo" to="/app"><span className="logo-symbol">✦</span> Epiverse</Link>
        <div className="sidebar-caption">TON UNIVERS ÉTUDIANT</div>
        <nav aria-label="Navigation principale">
          {navItems.map(item => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.count !== undefined && <span className="nav-count">{item.count}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-campus">
          <div className="campus-symbol">🏛️</div>
          <strong>Ton campus, connecté.</strong>
          <p>{profile.school}<br />Un monde de possibilités.</p>
          <span className="campus-pill"><span /> Campus en ligne</span>
        </div>
        <div className="sidebar-bottom">
          <div className="avatar">{initials}</div>
          <div>
            <strong>{displayName} {profile.lastName}</strong>
            <span>{isPendingRole ? 'Étudiant · En attente' : 'Étudiant'}</span>
          </div>
          <button title="Quitter la démo" aria-label="Quitter la démo" onClick={quit}>↗</button>
        </div>
      </aside>
      <div className="dashboard-main">
        <header className="dashboard-header">
          <div className="breadcrumb">Mon univers <span>/</span> <strong>{current.label}</strong></div>
          <div className="header-actions">
            <span className="demo-label">Démo · données fictives</span>
            <button className="icon-button" aria-label="Notifications" onClick={() => openDetail({ title: 'Tes notifications', description: 'Tu es à jour ! Dans cette démo, aucune notification n’est envoyée. Tes préférences seront synchronisées une fois l’API connectée.' })}>
              <Icon name="bell" /><span className="notification-dot" />
            </button>
            <button className="avatar" aria-label="Ouvrir mon profil" onClick={() => navigate('/app/profil')}>{initials}</button>
          </div>
        </header>
        <main className="dashboard-content">
          {isPendingRole && (
            <div className="pending-banner">⌛ <span><strong>Demande {profile.role} en cours</strong> · Validation simulée, aucun envoi effectué.</span></div>
          )}
          <Outlet />
          <footer className="dashboard-footer">
            <span>Epiverse · Ton univers étudiant</span>
            <span>Fait pour les rencontres qui comptent ✦</span>
          </footer>
        </main>
      </div>
    </div>
  )
}

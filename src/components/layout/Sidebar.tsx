import { NavLink } from 'react-router-dom'
import { useTheme } from '../../hooks/useTheme'

const NAV = [
  { to: '/overview',      icon: '◎', label: 'Overview'     },
  { to: '/timeline',      icon: '▦', label: 'Calendar View' },
  { to: '/transactions',  icon: '↕', label: 'Transactions' },
  { to: '/installments',  icon: '÷', label: 'Installments' },
]

export default function Sidebar() {
  const { theme, setTheme } = useTheme()

  return (
    <nav className="sidebar">
      <div className="sidebar__brand">
        <div className="sidebar__mark">$</div>
        <div>
          <div className="sidebar__name">Cashflow</div>
          <div className="sidebar__version">v1.0</div>
        </div>
      </div>

      <div className="sidebar__nav">
        {NAV.map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `nav-item${isActive ? ' nav-item--active' : ''}`
            }
          >
            <span className="nav-item__icon">{icon}</span>
            <span className="nav-item__label">{label}</span>
          </NavLink>
        ))}

        <div style={{ flex: 1 }} />

        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `nav-item${isActive ? ' nav-item--active' : ''}`
          }
        >
          <span className="nav-item__icon">⚙</span>
          <span className="nav-item__label">Settings</span>
        </NavLink>
      </div>

      <div className="sidebar__footer">
        <div className="theme-toggle" role="group" aria-label="Theme">
          <button
            className="theme-toggle__btn"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme('light')}
          >
            Light
          </button>
          <button
            className="theme-toggle__btn"
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme('dark')}
          >
            Dark
          </button>
        </div>
      </div>
    </nav>
  )
}

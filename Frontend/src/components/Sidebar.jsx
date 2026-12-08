import { NavLink } from 'react-router-dom'
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBarsProgress,
  faChartColumn,
  faCreditCard,
  faLightbulb,
  faListCheck,
  faUsers,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";

const menuBase = [
  { label: 'Visão geral', path: '/dashboard', icon: faBarsProgress },
  { label: 'Vendas', path: '/dashboard/vendas', icon: faChartColumn },
  { label: 'Despesas', path: '/dashboard/despesas', icon: faCreditCard },
]
const intelligenceItem = { label: 'Inteligência Financeira', path: '/dashboard/inteligencia-financeira', icon: faLightbulb }
const ownerItems = [
  { label: 'Funcionários', path: '/dashboard/funcionarios', icon: faUsers },
]
const employeeItems = [
  { label: 'Início', path: '/dashboard', icon: menuBase[0].icon },
  { label: 'Registrar vendas', path: '/dashboard/vendas', icon: menuBase[1].icon },
  { label: 'Minhas vendas', path: '/dashboard/minhas-vendas', icon: faListCheck },
]

export default function Sidebar({ onNavigate, profile, premium }) {
  const items = profile === 'PROPRIETARIO'
    ? [...menuBase, ...(premium ? [intelligenceItem] : []), ...ownerItems]
    : employeeItems
  const handleNavigate = (event) => {
    event.currentTarget.blur()
    onNavigate?.()
  }
  return (
    <aside className="sidebar" id="dashboard-navigation" aria-label="Navegação principal">
      <div className="sidebar-heading">
        <NavLink className="brand brand-link" to="/dashboard" onClick={handleNavigate} aria-label="Ir para a tela inicial">
          <img src="/logo-contia.png" alt="ContIA" />
        </NavLink>
        <button className="sidebar-close" type="button" aria-label="Fechar menu" onClick={onNavigate}>
          <FontAwesomeIcon className="sidebar-close-icon" icon={faXmark} aria-hidden="true" />
        </button>
      </div>
      <nav aria-label="Seções do ContIA">
        {items.map((item) => (
          <NavLink key={item.path} to={item.path} end={item.path === '/dashboard'} onClick={handleNavigate} title={item.label} className={({ isActive }) => isActive ? 'active' : ''}>
            <FontAwesomeIcon className="sidebar-icon" icon={item.icon} aria-hidden="true" /><span className="sidebar-label">{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

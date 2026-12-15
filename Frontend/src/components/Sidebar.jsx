import { NavLink } from 'react-router-dom'
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBarsProgress,
  faChartColumn,
  faCreditCard,
  faGear,
  faLightbulb,
  faListCheck,
  faUsers,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { useAppSettings } from "../context/AppSettingsContext";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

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
const settingsItem = { label: 'Configurações', path: '/dashboard/configuracoes', icon: faGear }

export default function Sidebar({ onNavigate, profile, premium }) {
  const { t } = useAppSettings();
  const items = profile === 'PROPRIETARIO'
    ? [...menuBase, ...(premium ? [intelligenceItem] : []), ...ownerItems, settingsItem]
    : [...employeeItems, settingsItem]
  const handleNavigate = (event) => {
    event.currentTarget.blur()
    onNavigate?.()
  }
  return (
    <aside className="sidebar" id="dashboard-navigation" aria-label={t("Navegação principal")}>
      <div className="sidebar-heading">
        <NavLink className="brand brand-link" to="/dashboard" onClick={handleNavigate} aria-label={t("Ir para a tela inicial")}>
          <Logo />
        </NavLink>
        <ThemeToggle />
        <button className="sidebar-close" type="button" aria-label={t("Fechar menu")} onClick={onNavigate}>
          <FontAwesomeIcon className="sidebar-close-icon" icon={faXmark} aria-hidden="true" />
        </button>
      </div>
      <nav aria-label={t("Seções do ContIA")}>
        {items.map((item) => (
          <NavLink key={item.path} to={item.path} end={item.path === '/dashboard'} onClick={handleNavigate} title={t(item.label)} className={({ isActive }) => isActive ? 'active' : ''}>
            <FontAwesomeIcon className="sidebar-icon" icon={item.icon} aria-hidden="true" /><span className="sidebar-label">{t(item.label)}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}

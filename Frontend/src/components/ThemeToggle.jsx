import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faMoon, faSun } from "@fortawesome/free-solid-svg-icons";
import { useAppSettings } from "../context/AppSettingsContext";

export default function ThemeToggle({ className = "" }) {
  const { theme, toggleTheme, t } = useAppSettings();
  const darkMode = theme === "dark";
  const label = t(darkMode ? "Ativar modo claro" : "Ativar modo escuro");

  return (
    <button
      className={`theme-toggle${className ? ` ${className}` : ""}`}
      type="button"
      aria-label={label}
      aria-pressed={darkMode}
      title={label}
      onClick={toggleTheme}
    >
      <FontAwesomeIcon icon={darkMode ? faMoon : faSun} aria-hidden="true" />
    </button>
  );
}

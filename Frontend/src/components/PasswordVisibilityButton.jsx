import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faEye, faEyeSlash } from "@fortawesome/free-solid-svg-icons";
import { useAppSettings } from "../context/AppSettingsContext";

export default function PasswordVisibilityButton({
  visible,
  onToggle,
  label = visible ? "Ocultar senha" : "Mostrar senha",
  className = "password-visibility",
}) {
  const { t } = useAppSettings();
  return (
    <button
      type="button"
      className={className}
      onClick={onToggle}
      aria-label={t(label)}
      aria-pressed={visible}
    >
      <FontAwesomeIcon icon={visible ? faEye : faEyeSlash} aria-hidden="true" />
    </button>
  );
}

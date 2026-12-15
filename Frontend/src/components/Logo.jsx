import { useAppSettings } from "../context/AppSettingsContext";

export default function Logo() {
  const { theme } = useAppSettings();

  return (
    <img
      src={theme === "dark" ? "/logo-contia-dark.png" : "/logo-contia.png"}
      alt="ContIA"
    />
  );
}

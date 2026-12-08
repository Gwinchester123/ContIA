import { Link } from "react-router-dom";
import { useAppSettings } from "../context/AppSettingsContext";

export default function InicioFuncionario() {
  const { t } = useAppSettings();
  return (
    <section className="panel page-panel employee-home">
      <span className="employee-home-eyebrow">{t("Área de trabalho")}</span>
      <h1>{t("Olá! Pronto para registrar suas vendas?")}</h1>
      <p>{t("Use os atalhos para iniciar uma venda ou consultar seu histórico.")}</p>
      <div className="employee-home-actions">
        <Link className="primary-button" to="/dashboard/vendas">{t("Registrar vendas")}</Link>
        <Link className="profile-back-button" to="/dashboard/minhas-vendas">{t("Minhas vendas")}</Link>
      </div>
    </section>
  );
}

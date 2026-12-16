import { useState } from "react";
import { CURRENCIES, formatCurrency, LANGUAGES } from "../data/appSettings";
import { useAppSettings } from "../context/AppSettingsContext";

export default function Configuracoes() {
  const { language, currency, saveSettings, t } = useAppSettings();
  const [rascunho, setRascunho] = useState(null);
  const [status, setStatus] = useState("");
  const [erro, setErro] = useState("");
  const configuracoesAtuais = rascunho || { language, currency };

  const salvar = (event) => {
    event.preventDefault();
    setStatus("");
    setErro("");
    try {
      const saved = saveSettings(configuracoesAtuais);
      setRascunho(saved);
      setStatus("saved");
    } catch (error) {
      setErro(error.message || "Não foi possível salvar as configurações.");
    }
  };

  return (
    <section className="settings-page">
      <header className="page-heading">
        <div>
          <h1>{t("Configurações")}</h1>
          <p>{t("Personalize o idioma da interface e a moeda usada para exibir valores. Os valores registrados não serão convertidos.")}</p>
        </div>
      </header>

      <form className="settings-form" onSubmit={salvar}>
        <section className="settings-card" aria-labelledby="settings-language-title">
          <div className="settings-card-heading">
            <span className="settings-card-number">01</span>
            <div>
              <h2 id="settings-language-title">{t("Idioma do sistema")}</h2>
              <p>{t("Escolha o idioma usado nos menus, formulários, mensagens e relatórios.")}</p>
            </div>
          </div>
          <label className="settings-field" htmlFor="settings-language">
            <span>{t("Idioma")}</span>
            <select
              id="settings-language"
              value={configuracoesAtuais.language}
              onChange={(event) => setRascunho((atual) => ({
                ...(atual || { language, currency }),
                language: event.target.value,
              }))}
            >
              {LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}
            </select>
          </label>
        </section>

        <section className="settings-card" aria-labelledby="settings-currency-title">
          <div className="settings-card-heading">
            <span className="settings-card-number">02</span>
            <div>
              <h2 id="settings-currency-title">{t("Moeda local")}</h2>
              <p>{t("A moeda altera somente a forma de exibição. Os valores registrados não serão convertidos.")}</p>
            </div>
          </div>
          <label className="settings-field" htmlFor="settings-currency">
            <span>{t("Moeda")}</span>
            <select
              id="settings-currency"
              value={configuracoesAtuais.currency}
              onChange={(event) => setRascunho((atual) => ({
                ...(atual || { language, currency }),
                currency: event.target.value,
              }))}
            >
              {CURRENCIES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.flag} {t(item.name)} ({item.code} — {item.symbol})
                </option>
              ))}
            </select>
          </label>
          <div className="settings-preview" aria-live="polite">
            <div>
              <span>{t("Prévia dos valores")}</span>
              <p>{t("Como os valores aparecerão no dashboard")}</p>
            </div>
            <strong>{formatCurrency(1250, configuracoesAtuais)}</strong>
          </div>
        </section>

        {erro && <p className="error-message" role="alert">{t(erro)}</p>}
        {status === "saved" && <p className="settings-success" role="status">{t("Preferências salvas com sucesso.")}</p>}
        <button className="primary-button settings-save-button" type="submit">{t("Salvar configurações")}</button>
      </form>
    </section>
  );
}

import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faChevronDown } from "@fortawesome/free-solid-svg-icons";
import { logout, getSessionName } from "../data/financeStorage";
import { useAppSettings } from "../context/AppSettingsContext";

export default function AccountMenu({ profile }) {
  const { t } = useAppSettings();
  const [aberto, setAberto] = useState(false);
  const menuRef = useRef(null);
  const navigate = useNavigate();
  const nome = getSessionName();
  const iniciais = nome.split(/\s+/).filter(Boolean).slice(0, 2).map((parte) => parte[0]).join("").toUpperCase() || "C";

  useEffect(() => {
    const fechar = (event) => { if (!menuRef.current?.contains(event.target)) setAberto(false); };
    const fecharEscape = (event) => { if (event.key === "Escape") setAberto(false); };
    document.addEventListener("pointerdown", fechar);
    document.addEventListener("keydown", fecharEscape);
    return () => {
      document.removeEventListener("pointerdown", fechar);
      document.removeEventListener("keydown", fecharEscape);
    };
  }, []);

  const sair = async () => {
    try {
      await logout();
      navigate("/login", { replace: true });
    } catch {
      window.alert(t("Não foi possível encerrar a sessão. Verifique sua conexão e tente novamente."));
    }
  };

  return (
    <div className="account-menu" ref={menuRef}>
      <button className="account-menu-trigger" type="button" aria-haspopup="menu" aria-expanded={aberto} onClick={() => setAberto((atual) => !atual)}>
        <span className="account-avatar" aria-hidden="true">{iniciais}</span>
        <span className="account-user-name">{nome}</span>
        <FontAwesomeIcon className="account-chevron" icon={faChevronDown} aria-hidden="true" />
      </button>
      {aberto && <div className="account-menu-popover" role="menu">
        {profile === "PROPRIETARIO" && <button type="button" role="menuitem" onClick={() => { setAberto(false); navigate("/dashboard/perfil"); }}>{t("Minha conta")}</button>}
        <button type="button" role="menuitem" onClick={() => { setAberto(false); navigate("/dashboard/configuracoes"); }}>{t("Configurações")}</button>
        <button type="button" role="menuitem" onClick={sair}>{t("Sair")}</button>
      </div>}
    </div>
  );
}

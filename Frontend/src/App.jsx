import { lazy, Suspense, useEffect, useState } from "react";
import "./App.css";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faXmark } from "@fortawesome/free-solid-svg-icons";
import Logo from "./components/Logo";
import ThemeToggle from "./components/ThemeToggle";

import Sidebar from "./components/Sidebar";
import DashboardPage from "./components/DashboardPage";
import AccountMenu from "./components/AccountMenu";
import PwaInstallFooter from "./components/PwaInstallFooter";
const Overview = lazy(() => import("./pages/Overview"));
const Vendas = lazy(() => import("./pages/Vendas"));
const Despesas = lazy(() => import("./pages/Despesas"));
const InteligenciaFinanceira = lazy(() => import("./pages/InteligenciaFinanceira"));
const Login = lazy(() => import("./pages/Login"));
const RecuperarSenha = lazy(() => import("./pages/RecuperarSenha"));
const Cadastro = lazy(() => import("./pages/Cadastro"));
const CadastroEstabelecimento = lazy(() => import("./pages/CadastroEstabelecimento"));
const MeuPerfil = lazy(() => import("./pages/MeuPerfil"));
import {
  apiFetch,
  clearSessionUser,
  getSessionName,
  removeLegacyToken,
  REVISION_KEY,
  setSessionUser,
} from "./data/financeStorage";
import { aplicarAtualizacaoPwa, assinarEstadoPwa, obterEstadoPwa } from "./pwa";
import { apiUrl } from "./data/api";
const Funcionarios = lazy(() => import("./pages/Funcionarios"));
const InicioFuncionario = lazy(() => import("./pages/InicioFuncionario"));
const Configuracoes = lazy(() => import("./pages/Configuracoes"));
import { AppSettingsProvider, useAppSettings } from "./context/AppSettingsContext";

function DashboardLayout() {
  const { t } = useAppSettings();
  const [drawerAberto, setDrawerAberto] = useState(false);
  const [profile, setProfile] = useState("");
  const [premium, setPremium] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [tentativa, setTentativa] = useState(0);
  const [erroValidacao, setErroValidacao] = useState("");
  const [semEstabelecimento, setSemEstabelecimento] = useState(false);
  const isProprietario = profile === "PROPRIETARIO";

  useEffect(() => {
    let ativo = true;
    async function validarSessao() {
      if (!ativo) return;
      let usuario;
      try {
        const resposta = await apiFetch(apiUrl("/auth/me"));
        if (!ativo) return;
        if ([401, 403].includes(resposta.status)) {
          clearSessionUser();
          setProfile("");
          setErroValidacao("");
          return;
        }
        if (!resposta.ok) throw new Error("Falha na validação da sessão.");
        usuario = await resposta.json();
        if (!ativo) return;
        setSessionUser({ ...usuario, nome: getSessionName() });
        setProfile(usuario.perfil);
        if (usuario.perfil === "PROPRIETARIO") {
          const lojas = await apiFetch(apiUrl(`/estabelecimentos/proprietario/${usuario.id}`));
          if (!lojas.ok) throw new Error("Falha ao consultar estabelecimentos.");
          const lista = await lojas.json();
          if (!ativo) return;
          if (!Array.isArray(lista)) throw new Error("Resposta inválida.");
          setSemEstabelecimento(lista.length === 0);
          setPremium(lista.some(loja => loja.plano === "PREMIUM"));
        }
        setErroValidacao("");
      } catch {
        if (!ativo) return;
        setProfile("");
        setErroValidacao(usuario
          ? "Não foi possível carregar os estabelecimentos."
          : "Não foi possível validar sua sessão agora. Verifique sua conexão e tente novamente.");
      } finally {
        if (ativo) setVerificando(false);
      }
    }
    // Ignora a montagem descartada pelo StrictMode antes de iniciar a consulta.
    queueMicrotask(validarSessao);
    return () => { ativo = false; };
  }, [tentativa]);

  const tentarNovamente = () => {
    setVerificando(true);
    setTentativa(atual => atual + 1);
  };

  useEffect(() => {
    if (!drawerAberto) return undefined;

    const fecharComEscape = (event) => {
      if (event.key === "Escape") setDrawerAberto(false);
    };
    const fecharNoDesktop = () => {
      if (window.innerWidth > 1024) setDrawerAberto(false);
    };

    document.addEventListener("keydown", fecharComEscape);
    window.addEventListener("resize", fecharNoDesktop);
    return () => {
      document.removeEventListener("keydown", fecharComEscape);
      window.removeEventListener("resize", fecharNoDesktop);
    };
  }, [drawerAberto]);

  if (verificando) return <main className="auth-page"><p>{t("Verificando acesso...")}</p></main>;
  if (erroValidacao) {
    return (
      <main className="session-retry">
        <div>
          <p role="alert">{t(erroValidacao)}</p>
          <button type="button" className="primary-button" onClick={tentarNovamente}>
            {t("Tentar novamente")}
          </button>
        </div>
      </main>
    );
  }
  if (!profile) return <Navigate to="/login" replace />;
  if (isProprietario && semEstabelecimento) {
    return <Navigate to="/cadastro-estabelecimento" replace />;
  }

  return (
    <div className={`container${drawerAberto ? " drawer-open" : ""}`}>
      <Sidebar profile={profile} premium={premium} onNavigate={() => setDrawerAberto(false)} />
      <button
        className="drawer-backdrop"
        type="button"
        aria-label={t("Fechar menu de navegação")}
        tabIndex={drawerAberto ? 0 : -1}
        onClick={() => setDrawerAberto(false)}
      />

      <div className="dashboard-shell">
        <div className="mobile-toolbar">
          <button
            className="menu-toggle"
            type="button"
            aria-controls="dashboard-navigation"
            aria-expanded={drawerAberto}
            aria-label={t(drawerAberto ? "Fechar menu" : "Abrir menu")}
            onClick={() => setDrawerAberto((aberto) => !aberto)}
          >
            <FontAwesomeIcon
              className="menu-toggle-icon"
              icon={drawerAberto ? faXmark : faBars}
              aria-hidden="true"
            />
          </button>
          <Link className="mobile-brand" to="/dashboard" aria-label={t("Ir para a tela inicial")}>
            <Logo />
          </Link>
        </div>

        <main className="main">
          <div className="dashboard-topbar">
            <ThemeToggle className="topbar-theme-toggle" />
            <AccountMenu profile={profile} />
          </div>
          <DashboardPage>
            <Routes>
              <Route index element={isProprietario ? <Overview /> : <InicioFuncionario />} />
              <Route path="vendas" element={<Vendas />} />
              {!isProprietario && <Route path="minhas-vendas" element={<Vendas somenteMinhas />} />}
              {isProprietario && <Route path="despesas" element={<Despesas />} />}
              {isProprietario && premium && <Route path="inteligencia-financeira" element={<InteligenciaFinanceira />} />}
              {isProprietario && <Route path="perfil" element={<MeuPerfil />} />}
              {isProprietario && <Route path="funcionarios" element={<Funcionarios />} />}
              <Route path="configuracoes" element={<Configuracoes />} />
              <Route path="*" element={<Navigate to={isProprietario ? "/dashboard" : "/dashboard/vendas"} replace />} />
            </Routes>
          </DashboardPage>
        </main>
        <PwaInstallFooter />
      </div>
    </div>
  );
}

function AvisoAtualizacaoPwa() {
  const { t } = useAppSettings();
  const [pwa, setPwa] = useState(obterEstadoPwa);
  const [adiada, setAdiada] = useState(false);

  useEffect(() => assinarEstadoPwa((estado) => {
    setPwa(estado);
    if (estado.atualizacaoDisponivel) setAdiada(false);
  }), []);

  if (!pwa.atualizacaoDisponivel || adiada) return null;
  return (
    <aside className="pwa-update-banner" role="region" aria-label={t("Atualização do ContIA")}>
      <p aria-live="polite">{t("Uma nova versão do ContIA está pronta. Atualize quando puder salvar suas alterações.")}</p>
      <div>
        <button type="button" className="pwa-update-dismiss" onClick={() => setAdiada(true)}>{t("Depois")}</button>
        <button type="button" className="pwa-update-confirm" onClick={aplicarAtualizacaoPwa}>{t("Atualizar")}</button>
      </div>
    </aside>
  );
}

function AppRoutes() {
  const { t } = useAppSettings();
  return (
    <BrowserRouter>
      <AvisoAtualizacaoPwa />
      <Suspense fallback={<main className="auth-page"><p>{t("Carregando página...")}</p></main>}>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/recuperar-senha" element={<RecuperarSenha />} />
          <Route path="/redefinir-senha" element={<RecuperarSenha />} />
          <Route path="/cadastro" element={<Cadastro />} />
          <Route
            path="/cadastro-estabelecimento"
            element={<CadastroEstabelecimento />}
          />
          <Route path="/dashboard/*" element={<DashboardLayout />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

function App() {
  useEffect(() => {
    removeLegacyToken();
    const sync = (event) => {
      if (event.key === REVISION_KEY && (location.pathname.startsWith("/dashboard")
          || location.pathname === "/cadastro-estabelecimento")) window.location.reload();
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  return <AppSettingsProvider><AppRoutes /></AppSettingsProvider>;
}

export default App;

import { lazy, Suspense, useEffect, useState } from "react";
import "./App.css";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faBars, faXmark } from "@fortawesome/free-solid-svg-icons";
import Logo from "./components/Logo";
import ThemeToggle from "./components/ThemeToggle";

import Sidebar from "./components/Sidebar";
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
  getSessionProfile,
  getSessionToken,
  getSessionUser,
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
  const [profile, setProfile] = useState(getSessionProfile);
  const [premium, setPremium] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [erroValidacao, setErroValidacao] = useState("");
  const [semEstabelecimento, setSemEstabelecimento] = useState(false);
  const isProprietario = profile === "PROPRIETARIO";

  useEffect(() => {
    let ativo = true;
    if (!getSessionToken()) {
      setVerificando(false);
      return undefined;
    }
    const proprietarioId = getSessionUser();
    const respostaEstabelecimentosPromise =
      getSessionProfile() === "PROPRIETARIO" && proprietarioId
        ? apiFetch(apiUrl(`/estabelecimentos/proprietario/${proprietarioId}`))
            .catch((error) => {
              console.error("Erro ao carregar o plano do estabelecimento:", error);
              return null;
            })
        : Promise.resolve(null);

    Promise.all([
      apiFetch(apiUrl("/auth/me")),
      respostaEstabelecimentosPromise,
    ])
      .then(async ([resposta, respostaEstabelecimentos]) => {
        if (!resposta.ok) {
          if ([401, 403].includes(resposta.status)) clearSessionUser();
          throw new Error("Não foi possível validar a sessão.");
        }
        const usuario = await resposta.json();
        let temPremium = false;
        let semEstabelecimentoAtual = false;
        if (usuario.perfil === "PROPRIETARIO" && respostaEstabelecimentos?.ok) {
          const estabelecimentos = await respostaEstabelecimentos.json();
          if (!Array.isArray(estabelecimentos)) {
            throw new Error("A resposta de estabelecimentos é inválida.");
          }
          semEstabelecimentoAtual = estabelecimentos.length === 0;
          temPremium = estabelecimentos.some((estabelecimento) => estabelecimento.plano === "PREMIUM");
        }
        if (ativo) {
          setProfile(usuario.perfil || "");
          setPremium(temPremium);
          setSemEstabelecimento(semEstabelecimentoAtual);
          setErroValidacao("");
          setSessionUser({ ...usuario, nome: getSessionName(), token: getSessionToken() });
        }
      })
      .catch(() => {
        if (!ativo) return;
        if (getSessionToken()) {
          setProfile(getSessionProfile());
          setSemEstabelecimento(false);
          setErroValidacao("Não foi possível validar sua sessão agora. Verifique sua conexão e tente novamente.");
        } else {
          setProfile("");
          setSemEstabelecimento(false);
          setErroValidacao("");
        }
      })
      .finally(() => { if (ativo) setVerificando(false); });
    return () => { ativo = false; };
  }, []);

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
  if (!getSessionToken() || !profile) return <Navigate to="/login" replace />;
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
          <ThemeToggle className="mobile-theme-toggle" />
        </div>

        <main className="main">
          <div className="dashboard-topbar"><AccountMenu profile={profile} /></div>
          {erroValidacao && <p className="auth-error" role="status">{erroValidacao}</p>}
          <Suspense fallback={<div className="route-loading" role="status">{t("Carregando página...")}</div>}>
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
          </Suspense>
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
  return <AppSettingsProvider><AppRoutes /></AppSettingsProvider>;
}

export default App;

import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { apiFetch, authenticate, cookieFetch, restoreSession } from "../data/financeStorage";
import { API_BASE_URL, apiUrl } from "../data/api";
import PasswordVisibilityButton from "../components/PasswordVisibilityButton";
import AuthBrand from "../components/AuthBrand";
import { useAppSettings } from "../context/AppSettingsContext";

const API = API_BASE_URL;

export default function Login() {
  const { t } = useAppSettings();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [falhaSessao, setFalhaSessao] = useState(false);
  const mensagem = location.state?.mensagem || "";

  useEffect(() => {
    if (!verificando) return;
    let ativo = true;
    queueMicrotask(async () => {
      if (!ativo) return;
      try {
        const account = await restoreSession();
        if (!ativo) return;
        if (account) {
          navigate(account.perfil === "FUNCIONARIO" ? "/dashboard/vendas" : "/dashboard", { replace: true });
          return;
        }
        setFalhaSessao(false);
      } catch {
        if (!ativo) return;
        setFalhaSessao(true);
      }
      setVerificando(false);
    });
    return () => { ativo = false; };
  }, [navigate, verificando]);

  if (verificando) return <main className="auth-page"><p role="status">{t("Verificando acesso...")}</p></main>;
  if (falhaSessao) {
    return (
      <main className="session-retry">
        <div>
          <p role="alert">{t("Não foi possível validar sua sessão agora. Verifique sua conexão e tente novamente.")}</p>
          <button type="button" className="primary-button" onClick={() => setVerificando(true)}>
            {t("Tentar novamente")}
          </button>
        </div>
      </main>
    );
  }

  const entrar = async (event) => {
    event.preventDefault();
    setErro("");
    setCarregando(true);
    try {
      const account = await authenticate(async () => {
        const options = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, senha }),
        };
        const resposta = await cookieFetch(API + "/proprietarios/login", options);
        if ([400, 401, 404].includes(resposta.status)) {
          return cookieFetch(API + "/funcionarios/login", options);
        }
        return resposta;
      });
      if (account.perfil === "PROPRIETARIO") {
        try {
          const respostaEstabelecimentos = await apiFetch(
            apiUrl(`/estabelecimentos/proprietario/${account.id}`),
          );
          if (!respostaEstabelecimentos.ok) {
            throw new Error("Não foi possível verificar os estabelecimentos.");
          }
          const estabelecimentos = await respostaEstabelecimentos.json();
          if (!Array.isArray(estabelecimentos)) {
            throw new Error("A resposta de estabelecimentos é inválida.");
          }
          if (estabelecimentos.length === 0) {
            navigate("/cadastro-estabelecimento", { replace: true });
            return;
          }
        } catch (error) {
          console.error("Erro ao verificar estabelecimentos após o login:", error);
        }
      }
      navigate(account.perfil === "FUNCIONARIO" ? "/dashboard/vendas" : "/dashboard");
    } catch (error) {
      setErro(error.message || "Não foi possível conectar ao servidor.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <main className="auth-page login-page">
      <section className="login-form-side">
        <form className="auth-card login-card" onSubmit={entrar}>
          <AuthBrand />
          <h1>{t("Bem-vindo de volta")}</h1>
          <p>{t("Acesse o financeiro do seu negócio.")}</p>
          <label>{t("E-mail ou usuário")}<input type="text" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@email.com" required /></label>
          <label>{t("Senha")}<div className="login-password-wrap"><input type={mostrarSenha ? "text" : "password"} autoComplete="current-password" value={senha} onChange={(event) => setSenha(event.target.value)} placeholder={t("Sua senha")} required /><PasswordVisibilityButton visible={mostrarSenha} onToggle={() => setMostrarSenha((atual) => !atual)} /></div></label>
          <div className="auth-links login-recovery-link"><Link to="/recuperar-senha">{t("Esqueceu sua senha?")}</Link></div>
          {erro && <p className="auth-error" role="alert">{t(erro)}</p>}
          {mensagem && <p className="profile-success" role="status">{t(mensagem)}</p>}
          <button className="primary-button" type="submit" disabled={carregando}>{t(carregando ? "Entrando..." : "Entrar")}</button>
          <div className="auth-links"><span>{t("Não tem uma conta?")}</span>{" "}<Link to="/cadastro">{t("Cadastre-se")}</Link></div>
        </form>
      </section>
      <aside className="login-presentation">
        <div className="login-presentation-content">
          <span className="login-presentation-mark">{t("CONTROLE FINANCEIRO SIMPLES")}</span>
          <h2>{t("Mais clareza para cuidar do seu negócio.")}</h2>
          <p>{t("Organize vendas e despesas, acompanhe seus resultados e tome decisões com mais segurança.")}</p>
          <div className="login-presentation-decoration" aria-hidden="true"><span /><span /><span /></div>
        </div>
      </aside>
    </main>
  );
}

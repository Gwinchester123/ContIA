import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAppSettings } from "../context/AppSettingsContext";

async function enviarRequisicao(payload) {
  const response = await fetch("/api/password-reset", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Não foi possível concluir a solicitação.");
  }
  return data;
}

export default function RecuperarSenha() {
  const { t } = useAppSettings();
  const location = useLocation();
  const token = new URLSearchParams(location.search).get("token") || "";
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [carregando, setCarregando] = useState(false);

  const enviar = async (event) => {
    event.preventDefault();
    setErro("");
    setMensagem("");

    if (token && senha !== confirmacao) {
      setErro("As senhas não coincidem.");
      return;
    }
    if (token && new TextEncoder().encode(senha).length > 72) {
      setErro("A senha deve ter no máximo 72 bytes UTF-8.");
      return;
    }

    setCarregando(true);
    try {
      const resultado = token
        ? await enviarRequisicao({ action: "reset", token, password: senha })
        : await enviarRequisicao({ action: "request", email });
      setMensagem(resultado.message);
    } catch (error) {
      setErro(error.message || "Não foi possível conectar ao servidor.");
    } finally {
      setCarregando(false);
    }
  };

  const senhaRedefinida = token && mensagem === "Senha redefinida com sucesso.";

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={enviar}>
        <div className="brand auth-brand"><img src="/logo-contia.png" alt="ContIA" /></div>
        <h1>{t(token ? "Crie uma nova senha" : "Recuperar senha")}</h1>
        <p>
          {token
          ? t("Escolha uma senha segura para voltar a acessar sua conta.")
          : t("Informe o e-mail cadastrado e enviaremos um link para redefinir sua senha.")}
        </p>

        {!token && (
          <label>
            {t("E-mail cadastrado")}
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              maxLength={254}
              placeholder="voce@email.com"
              required
            />
          </label>
        )}

        {token && !senhaRedefinida && (
          <>
            <label>
              {t("Nova senha")}
              <input
                type="password"
                autoComplete="new-password"
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
                minLength={8}
                required
              />
            </label>
            <label>
              {t("Confirme a nova senha")}
              <input
                type="password"
                autoComplete="new-password"
                value={confirmacao}
                onChange={(event) => setConfirmacao(event.target.value)}
                minLength={8}
                required
              />
            </label>
          </>
        )}

        {erro && <p className="auth-error" role="alert">{t(erro)}</p>}
        {mensagem && <p className="auth-success" role="status">{t(mensagem)}</p>}
        {!senhaRedefinida && (
          <button className="primary-button" type="submit" disabled={carregando}>
            {carregando
              ? t("Aguarde...")
              : token
                ? t("Redefinir senha")
                : t("Enviar link de recuperação")}
          </button>
        )}
        <div className="auth-links"><Link to="/login">{t("Voltar para o login")}</Link></div>
      </form>
    </main>
  );
}

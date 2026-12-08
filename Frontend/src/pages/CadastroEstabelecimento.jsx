import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiFetch, getSessionUser } from "../data/financeStorage";
import { apiUrl } from "../data/api";
import { useAppSettings } from "../context/AppSettingsContext";

export default function CadastroEstabelecimento() {
  const { t } = useAppSettings();
  const navigate = useNavigate();

  const [nome, setNome] = useState("");
  const [plano, setPlano] = useState("BASICO");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  const cadastrar = async (event) => {
    event.preventDefault();
    setErro("");

    const proprietarioId = getSessionUser();

    if (!proprietarioId) {
      setErro("Faça login novamente para continuar.");
      return;
    }

    setCarregando(true);

    try {
      const resposta = await apiFetch(
        apiUrl("/estabelecimentos"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nome,
            tipo: "Alimentação",
            plano,
            proprietarioId: Number(proprietarioId),
          }),
        },
      );

      if (!resposta.ok) {
        const mensagem = await resposta.text();
        throw new Error(
          mensagem || "Não foi possível cadastrar o estabelecimento.",
        );
      }

      navigate("/dashboard");
    } catch (error) {
      setErro(error.message || "Não foi possível conectar ao servidor.");
    } finally {
      setCarregando(false);
    }
  };

  return (
    <main className="auth-page">
      <form className="auth-card" onSubmit={cadastrar}>
        <div className="brand auth-brand">
          <img src="/logo-contia.png" alt="ContIA" />
        </div>

        <h1>{t("Conte sobre seu negócio")}</h1>
        <p>
          {t("Precisamos de algumas informações para começar a organizar suas finanças.")}
        </p>

        <label>
          {t("Nome do estabelecimento")}
          <input
            type="text"
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            placeholder={t("Ex.: Espetinho do João")}
            required
          />
        </label>

        <label>
          {t("Tipo de plano")}
          <select value={plano} onChange={(event) => setPlano(event.target.value)}>
            <option value="BASICO">{t("Básico")}</option>
            <option value="PREMIUM">{t("Premium")}</option>
          </select>
        </label>

        {erro && <p className="auth-error">{t(erro)}</p>}

        <button className="primary-button" type="submit" disabled={carregando}>
          {t(carregando ? "Salvando..." : "Continuar")}
        </button>
      </form>
    </main>
  );
}

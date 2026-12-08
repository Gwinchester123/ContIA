import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faCartShopping,
  faChartLine,
  faCreditCard,
  faSackDollar,
} from "@fortawesome/free-solid-svg-icons";
import {
  apiFetch,
  getSessionUser,
  getExpenseBreakdown,
} from "../data/financeStorage";
import { apiUrl } from "../data/api";
import { useAppSettings } from "../context/AppSettingsContext";

const OverviewChart = lazy(() => import("../components/OverviewChart"));

export default function Overview() {
  const { t, formatCurrency, formatCompactCurrency, formatDate } = useAppSettings();
  const [estabelecimento, setEstabelecimento] = useState(null);

  const [vendas, setVendas] = useState([]);
  const [despesas, setDespesas] = useState([]);
  const [, setCarregandoFinanceiro] = useState(true);
  const [, setErroFinanceiro] = useState("");
  const [chartVisivel, setChartVisivel] = useState(
    () => !("IntersectionObserver" in window),
  );
  const chartContainerRef = useRef(null);

  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container) return undefined;
    if (!("IntersectionObserver" in window)) return undefined;

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setChartVisivel(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const proprietarioId = getSessionUser();

    if (!proprietarioId) {
      setCarregandoFinanceiro(false);
      return;
    }

    async function carregarDados() {
      try {
        const respostaEstabelecimento = await apiFetch(
          apiUrl(`/estabelecimentos/proprietario/${proprietarioId}`),
        );

        if (!respostaEstabelecimento.ok) {
          throw new Error("Não foi possível buscar o estabelecimento.");
        }

        const estabelecimentos = await respostaEstabelecimento.json();
        const estabelecimentoAtual = estabelecimentos[0] || null;

        setEstabelecimento(estabelecimentoAtual);

        if (!estabelecimentoAtual) {
          throw new Error("Nenhum estabelecimento encontrado.");
        }

        const id = estabelecimentoAtual.id;

        const [respostaVendas, respostaDespesas] = await Promise.all([
          apiFetch(apiUrl(`/vendas/estabelecimento/${id}`)),
          apiFetch(apiUrl(`/despesas/estabelecimento/${id}`)),
        ]);

        if (!respostaVendas.ok || !respostaDespesas.ok) {
          throw new Error("Não foi possível carregar os dados financeiros.");
        }

        const [dadosVendas, dadosDespesas] = await Promise.all([
          respostaVendas.json(),
          respostaDespesas.json(),
        ]);

        setVendas(dadosVendas);
        setDespesas(dadosDespesas);
      } catch (erro) {
        console.error("Erro ao carregar dados financeiros:", erro);
        setErroFinanceiro(erro.message);
      } finally {
        setCarregandoFinanceiro(false);
      }
    }

    carregarDados();
  }, []);

  const { compras, outras } = getExpenseBreakdown(despesas);

  const faturamento = vendas.reduce(
    (total, venda) => total + Number(venda.total || 0),
    0,
  );

  const resumo = {
    faturamento,
    compras,
    outras,
    saldo: faturamento - compras - outras,
  };

  const faturamentoPorDia = new Map();
  vendas.forEach((venda) => {
    const chave = String(venda.dataHora).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(chave)) return;
    faturamentoPorDia.set(
      chave,
      (faturamentoPorDia.get(chave) || 0) + Number(venda.total || 0),
    );
  });
  const faturamentoHistorico = [...faturamentoPorDia.entries()]
    .sort(([dataA], [dataB]) => dataA.localeCompare(dataB))
    .reduce(
      (historico, [chave, faturamentoDoDia]) => {
        const faturamentoAcumulado =
          historico.totalAcumulado + faturamentoDoDia;
        const data = new Date(`${chave}T12:00:00`);

        historico.pontos.push({
          dia: formatDate(data, {
            day: "2-digit",
            month: "2-digit",
          }),
          faturamento: faturamentoAcumulado,
        });
        historico.totalAcumulado = faturamentoAcumulado;
        return historico;
      },
      { pontos: [], totalAcumulado: 0 },
    ).pontos;
  const despesasRecentes = [...despesas]
    .sort((a, b) => String(b.dataHora).localeCompare(String(a.dataHora)))
    .slice(0, 6);

  return (
    <>
      <header>
        <div>
          <h1>{t("Visão geral")}</h1>
          <p>
            {estabelecimento
              ? t("Acompanhe os resultados de {nome}.", { nome: estabelecimento.nome })
              : t("Acompanhe os resultados do seu negócio.")}
          </p>
        </div>
      </header>
      <section className="cards">
        <div className="card">
          <div className="card-title">
            <span>{t("Faturamento total")}</span>
            <div className="card-icon">
              <FontAwesomeIcon icon={faSackDollar} style={{ fontSize: 16 }} aria-hidden="true" />
            </div>
          </div>
          <h2>{formatCurrency(resumo.faturamento)}</h2>
        </div>
        <div className="card">
          <div className="card-title">
            <span>{t("Compras e custos")}</span>
            <div className="card-icon">
              <FontAwesomeIcon icon={faCartShopping} style={{ fontSize: 16 }} aria-hidden="true" />
            </div>
          </div>
          <h2>{formatCurrency(resumo.compras)}</h2>
        </div>
        <div className="card">
          <div className="card-title">
            <span>{t("Outras despesas")}</span>
            <div className="card-icon">
              <FontAwesomeIcon icon={faCreditCard} style={{ fontSize: 16 }} aria-hidden="true" />
            </div>
          </div>
          <h2>{formatCurrency(resumo.outras)}</h2>
        </div>
        <div className="card">
          <div className="card-title">
            <span>{t("Saldo financeiro estimado")}</span>
            <div className="card-icon">
              <FontAwesomeIcon icon={faChartLine} style={{ fontSize: 16 }} aria-hidden="true" />
            </div>
          </div>
          <h2>{formatCurrency(resumo.saldo)}</h2>
        </div>
      </section>
      <section className="content">
        <div className="panel sales-panel">
          <div className="panel-header">
            <div>
              <h3>{t("Faturamento")}</h3>
              <p>{t("Histórico acumulado por data")}</p>
            </div>
          </div>
          <div
            ref={chartContainerRef}
            className="sales-chart"
            aria-label={t("Gráfico do histórico acumulado de faturamento por data")}
          >
            {chartVisivel && (
              <Suspense fallback={null}>
                <OverviewChart
                  data={faturamentoHistorico}
                  formatCompactCurrency={formatCompactCurrency}
                  formatCurrency={formatCurrency}
                  t={t}
                />
              </Suspense>
            )}
          </div>
        </div>
        <div className="panel recent-sales">
          <h3>{t("Despesas recentes")}</h3>
          <div className="table-wrapper">
            <table className="responsive-table">
              <thead>
                <tr>
                  <th>{t("Descrição")}</th>
                  <th>{t("Categoria")}</th>
                  <th>{t("Valor")}</th>
                  <th>{t("Data")}</th>
                </tr>
              </thead>
              <tbody>
                {despesasRecentes.map((despesa) => (
                  <tr key={despesa.id}>
                    <td data-label={t("Descrição")}>{despesa.descricao}</td>
                    <td data-label={t("Categoria")}>{t(despesa.categoria)}</td>
                    <td data-label={t("Valor")}>{formatCurrency(despesa.valor)}</td>
                    <td data-label="Data">
                      {formatDate(despesa.dataHora)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </>
  );
}

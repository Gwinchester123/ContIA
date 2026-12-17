import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  apiFetch,
  createId,
  getSessionEstablishment,
  getSessionProfile,
  getSessionUser,
  getProducts,
  saveProducts,
} from "../data/financeStorage";
import { API_BASE_URL } from "../data/api";
import { useAppSettings } from "../context/AppSettingsContext";
import {
  buscarIconesProduto,
  encontrarIconeProduto,
  obterIconeProduto,
} from "../data/productIcons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronDown,
  faMagnifyingGlass,
  faMinus,
  faPenToSquare,
  faPlus,
  faTrashCan,
} from "@fortawesome/free-solid-svg-icons";

const API = API_BASE_URL;
const novoItem = () => ({ key: createId(), produto: "", quantidade: "", valorUnitario: "" });
const FORM_PRODUTO_VAZIO = { nome: "", preco: "", icone: "" };

function IconeProduto({ icone, nome, className = "" }) {
  const desenho = encontrarIconeProduto(icone)
    || encontrarIconeProduto(nome)
    || encontrarIconeProduto("product");
  const opcao = obterIconeProduto(desenho.id);
  return <FontAwesomeIcon className={className} icon={opcao.icon} aria-hidden="true" />;
}

function itensDaVenda(venda) {
  if (venda.itens?.length) return venda.itens;
  return [{ produto: venda.produto, quantidade: venda.quantidade, valorUnitario: venda.valorUnitario, subtotal: venda.total }];
}

function ItemVendaEditor({ item, estabelecimentoId, onChange, onRemove, podeRemover }) {
  const { t, formatCurrency, currency } = useAppSettings();
  const [sugestoes, setSugestoes] = useState([]);
  const [aberto, setAberto] = useState(false);

  useEffect(() => {
    const consulta = item.produto.trim();
    if (!estabelecimentoId || !consulta) {
      setSugestoes([]);
      return undefined;
    }
    setSugestoes([]);

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const params = new URLSearchParams({ estabelecimentoId, q: consulta });
        const resposta = await apiFetch(`${API}/vendas/sugestoes?${params}`, { signal: controller.signal });
        if (!resposta.ok) return;
        const dados = await resposta.json();
        setSugestoes(dados);
        setAberto(true);
      } catch (error) {
        if (error.name !== "AbortError") console.error("Erro ao carregar sugestões:", error);
      }
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [item.produto, estabelecimentoId]);

  const selecionarSugestao = (sugestao) => {
    onChange({ produto: sugestao.produto, valorUnitario: String(sugestao.ultimoPreco) });
    setAberto(false);
  };

  return (
    <div className="sale-item-editor">
      <div className="sale-item-name-field">
        <label htmlFor={`produto-${item.key}`}>{t("Nome do item")}</label>
        <input
          id={`produto-${item.key}`}
          value={item.produto}
          onChange={(event) => onChange({ produto: event.target.value })}
          onFocus={() => setAberto(true)}
          onBlur={() => window.setTimeout(() => setAberto(false), 120)}
          autoComplete="off"
          maxLength={100}
          placeholder={t("Ex.: Café coado")}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={aberto && sugestoes.length > 0}
          required
        />
        {aberto && sugestoes.length > 0 && (
          <div className="sale-suggestions" role="listbox" aria-label={t("Itens já vendidos neste estabelecimento")}>
            {sugestoes.map((sugestao) => (
              <button
                type="button"
                role="option"
                key={`${sugestao.produto}-${sugestao.ultimoPreco}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selecionarSugestao(sugestao)}
              >
                <span>{sugestao.produto}</span>
                <strong>{formatCurrency(Number(sugestao.ultimoPreco))}</strong>
              </button>
            ))}
          </div>
        )}
      </div>

      <label>
        {t("Quantidade")}
        <div className="sale-quantity-control">
          <button
            type="button"
            aria-label={t("Diminuir quantidade de {produto}", { produto: item.produto || t("item") })}
            disabled={Number(item.quantidade) <= 1}
            onClick={() => onChange({ quantidade: String(Math.max(1, (Number(item.quantidade) || 0) - 1)) })}
          >
            <FontAwesomeIcon icon={faMinus} aria-hidden="true" />
          </button>
          <input
            type="number"
            min="1"
            step="1"
            value={item.quantidade}
            onChange={(event) => onChange({ quantidade: event.target.value })}
            required
          />
          <button
            type="button"
            aria-label={t("Aumentar quantidade de {produto}", { produto: item.produto || t("item") })}
            onClick={() => onChange({ quantidade: String((Number(item.quantidade) || 0) + 1) })}
          >
            <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
          </button>
        </div>
      </label>

      <label>
        {t("Valor unitário")} ({currency})
        <input
          type="number"
          min="0.01"
          step="0.01"
          value={item.valorUnitario}
          onChange={(event) => onChange({ valorUnitario: event.target.value })}
          required
        />
      </label>

      <div className="sale-item-subtotal">
        <span>{t("Subtotal")}</span>
        <strong>{formatCurrency((Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0))}</strong>
      </div>
      <button
        className="sale-item-remove"
        type="button"
        onClick={onRemove}
        disabled={!podeRemover}
        aria-label={t("Remover {produto}", { produto: item.produto || t("item") })}
        title={t("Remover item")}
      >
        <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Vendas({ somenteMinhas = false }) {
  const { t, formatCurrency, formatDateTime, currency } = useAppSettings();
  const perfil = getSessionProfile();
  const proprietario = perfil === "PROPRIETARIO";
  const [vendas, setVendas] = useState([]);
  const [estabelecimentos, setEstabelecimentos] = useState([]);
  const [estabelecimentoId, setEstabelecimentoId] = useState(getSessionEstablishment());
  const [produtos, setProdutos] = useState(() => getProducts(getSessionEstablishment()));
  const [buscaProduto, setBuscaProduto] = useState("");
  const [buscaVenda, setBuscaVenda] = useState("");
  const [seletorIconeAberto, setSeletorIconeAberto] = useState(false);
  const [buscaIcone, setBuscaIcone] = useState("");
  const [produtoExclusaoPendente, setProdutoExclusaoPendente] = useState(null);
  const [produtoEditandoId, setProdutoEditandoId] = useState(null);
  const [formProduto, setFormProduto] = useState(FORM_PRODUTO_VAZIO);
  const [itens, setItens] = useState([novoItem()]);
  const [descricao, setDescricao] = useState("");
  const [editandoId, setEditandoId] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  const salvandoRef = useRef(false);
  const productManagementRef = useRef(null);
  const confirmacaoExclusaoRef = useRef(null);

  const selecionarEstabelecimento = useCallback((id) => {
    setEstabelecimentoId(id);
    setProdutos(getProducts(id));
    setBuscaProduto("");
    setSeletorIconeAberto(false);
    setBuscaIcone("");
    setProdutoEditandoId(null);
    setFormProduto(FORM_PRODUTO_VAZIO);
  }, []);

  useEffect(() => {
    let ativo = true;

    async function carregar() {
      try {
        setErro("");
        const usuarioId = getSessionUser();
        if (!usuarioId) throw new Error("Usuário não identificado. Entre novamente.");

        if (proprietario) {
          const respostaEstabelecimentos = await apiFetch(`${API}/estabelecimentos/proprietario/${usuarioId}`);
          if (!respostaEstabelecimentos.ok) throw new Error("Não foi possível carregar os estabelecimentos.");
          const dadosEstabelecimentos = await respostaEstabelecimentos.json();
          if (!ativo) return;
          setEstabelecimentos(dadosEstabelecimentos);
          const atual = getSessionEstablishment();
          const id = dadosEstabelecimentos.some((estabelecimento) => String(estabelecimento.id) === String(atual))
            ? atual
            : String(dadosEstabelecimentos[0]?.id || "");
          selecionarEstabelecimento(id);
        } else {
          let id = getSessionEstablishment();
          if (!id) {
            const respostaUsuario = await apiFetch(`${API}/auth/me`);
            if (!respostaUsuario.ok) throw new Error("Não foi possível identificar o estabelecimento do funcionário.");
            const usuario = await respostaUsuario.json();
            id = String(usuario.estabelecimentoId || "");
          }
          if (!id) throw new Error("Nenhum estabelecimento está associado a este funcionário.");
          if (ativo) selecionarEstabelecimento(String(id));
        }

        const respostaVendas = await apiFetch(`${API}/vendas`);
        if (!respostaVendas.ok) throw new Error("Não foi possível carregar as vendas.");
        const dadosVendas = await respostaVendas.json();
        if (ativo) setVendas(dadosVendas);
      } catch (error) {
        if (ativo) setErro(error.message || "Não foi possível conectar ao servidor.");
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregar();
    return () => { ativo = false; };
  }, [proprietario, selecionarEstabelecimento]);

  useEffect(() => {
    const dialog = confirmacaoExclusaoRef.current;
    if (!dialog) return;
    if (produtoExclusaoPendente && !dialog.open) dialog.showModal();
    if (!produtoExclusaoPendente && dialog.open) dialog.close();
  }, [produtoExclusaoPendente]);

  const total = useMemo(() => itens.reduce(
    (soma, item) => soma + ((Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0)), 0,
  ), [itens]);
  const produtosFiltrados = useMemo(() => {
    const consulta = buscaProduto.trim().toLocaleLowerCase("pt-BR");
    return produtos.filter((produto) => produto.nome.toLocaleLowerCase("pt-BR").includes(consulta));
  }, [buscaProduto, produtos]);
  const vendasFiltradas = useMemo(() => {
    const consulta = buscaVenda.trim().toLocaleLowerCase("pt-BR");
    if (!consulta) return vendas;
    return vendas.filter((venda) =>
      (venda.descricao || "").toLocaleLowerCase("pt-BR").includes(consulta)
      || itensDaVenda(venda).some((item) =>
        (item.produto || "").toLocaleLowerCase("pt-BR").includes(consulta)));
  }, [buscaVenda, vendas]);
  const iconesFiltrados = useMemo(() => buscarIconesProduto(buscaIcone), [buscaIcone]);
  const iconeSelecionado = encontrarIconeProduto(formProduto.icone);
  const iconeSugerido = encontrarIconeProduto(formProduto.icone)
    || encontrarIconeProduto(formProduto.nome)
    || encontrarIconeProduto("product");

  const atualizarItem = (key, alteracoes) => {
    setItens((atuais) => atuais.map((item) => item.key === key ? { ...item, ...alteracoes } : item));
  };

  const preencherFormulario = (venda) => {
    setDescricao(venda.descricao || "");
    setItens(itensDaVenda(venda).map((item) => ({
      key: createId(),
      produto: item.produto || "",
      quantidade: String(item.quantidade ?? ""),
      valorUnitario: String(item.valorUnitario ?? ""),
    })));
  };

  const limparFormulario = () => {
    setEditandoId(null);
    setDescricao("");
    setItens([novoItem()]);
  };

  const montarItensRequest = () => itens.map((item) => ({
    produto: item.produto.trim(),
    quantidade: Number(item.quantidade),
    valorUnitario: Number(item.valorUnitario),
  }));

  const adicionarProdutoAVenda = (produto) => {
    if (editandoId) return;
    setItens((atuais) => {
      const preenchidos = atuais.filter((item) =>
        item.produto.trim() || item.quantidade || item.valorUnitario);
      const existente = preenchidos.find((item) =>
        item.produto.trim().toLocaleLowerCase("pt-BR") === produto.nome.toLocaleLowerCase("pt-BR")
        && Number(item.valorUnitario) === Number(produto.preco));
      if (existente) {
        return preenchidos.map((item) => item.key === existente.key
          ? { ...item, quantidade: String((Number(item.quantidade) || 0) + 1) }
          : item);
      }
      return [...preenchidos, {
        key: createId(),
        produto: produto.nome,
        quantidade: "1",
        valorUnitario: String(produto.preco),
      }];
    });
    setErro("");
  };

  const salvarProduto = (event) => {
    event.preventDefault();
    setErro("");
    setSucesso("");
    const nome = formProduto.nome.trim();
    const preco = Number(formProduto.preco);
    if (!nome || !Number.isFinite(preco) || preco <= 0) {
      setErro("Informe o nome e um preço de venda maior que zero.");
      return;
    }
    if (produtos.some((produto) =>
      produto.id !== produtoEditandoId
      && produto.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR"))) {
      setErro("Já existe um produto cadastrado com esse nome.");
      return;
    }

    const produto = {
      id: produtoEditandoId || createId(),
      nome,
      preco,
      icone: iconeSugerido.id,
    };
    const atualizados = produtoEditandoId
      ? produtos.map((atual) => atual.id === produtoEditandoId ? produto : atual)
      : [...produtos, produto];
    try {
      saveProducts(atualizados, estabelecimentoId);
      setProdutos(atualizados);
      setProdutoEditandoId(null);
      setFormProduto(FORM_PRODUTO_VAZIO);
      setSeletorIconeAberto(false);
      setBuscaIcone("");
      setSucesso(produtoEditandoId ? "Produto atualizado com sucesso." : "Produto cadastrado com sucesso.");
    } catch (error) {
      setErro(error.message || "Não foi possível salvar o produto.");
    }
  };

  const editarProduto = (produto) => {
    if (productManagementRef.current) productManagementRef.current.open = true;
    setProdutoEditandoId(produto.id);
    const icone = encontrarIconeProduto(produto.icone)
      || encontrarIconeProduto(produto.nome);
    setFormProduto({ nome: produto.nome, preco: String(produto.preco), icone: icone?.id || "" });
    setSeletorIconeAberto(false);
    setBuscaIcone("");
    setErro("");
    setSucesso("");
  };

  const confirmarExclusaoProduto = () => {
    if (!produtoExclusaoPendente) return;
    const produto = produtoExclusaoPendente;
    const atualizados = produtos.filter((atual) => atual.id !== produto.id);
    try {
      saveProducts(atualizados, estabelecimentoId);
      setProdutos(atualizados);
      if (produtoEditandoId === produto.id) {
        setProdutoEditandoId(null);
        setFormProduto(FORM_PRODUTO_VAZIO);
        setSeletorIconeAberto(false);
        setBuscaIcone("");
      }
      setSucesso("Produto excluído do catálogo.");
      setErro("");
      setProdutoExclusaoPendente(null);
    } catch (error) {
      setErro(error.message || "Não foi possível excluir o produto.");
      setProdutoExclusaoPendente(null);
    }
  };

  const salvarVenda = async (event) => {
    event.preventDefault();
    setErro("");
    setSucesso("");
    if (salvandoRef.current) return;
    if (!estabelecimentoId) {
      setErro("Selecione um estabelecimento antes de registrar a venda.");
      return;
    }
    salvandoRef.current = true;
    setSalvando(true);

    try {
      const resposta = await apiFetch(editandoId ? `${API}/vendas/${editandoId}` : `${API}/vendas`, {
        method: editandoId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          estabelecimentoId: Number(estabelecimentoId),
          itens: montarItensRequest(),
          descricao: descricao.trim() || null,
        }),
      });
      if (!resposta.ok) throw new Error((await resposta.text()) || "Não foi possível salvar a venda.");

      const vendaSalva = await resposta.json();
      setVendas((atuais) => editandoId
        ? atuais.map((venda) => venda.id === vendaSalva.id ? vendaSalva : venda)
        : [vendaSalva, ...atuais]);
      limparFormulario();
      setSucesso(editandoId ? "Venda atualizada com sucesso." : "Venda registrada com sucesso.");
    } catch (error) {
      setErro(error.message || "Não foi possível conectar ao servidor.");
    } finally {
      salvandoRef.current = false;
      setSalvando(false);
    }
  };

  const iniciarEdicao = (venda) => {
    setEditandoId(venda.id);
    selecionarEstabelecimento(String(venda.estabelecimentoId));
    preencherFormulario(venda);
    setErro("");
    setSucesso("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const excluirVenda = async (venda) => {
    const descricao = itensDaVenda(venda).map((item) => item.produto).join(", ");
    if (!window.confirm(t("Deseja excluir a venda de {descricao}?", { descricao }))) return;
    setErro("");
    setSucesso("");
    try {
      const resposta = await apiFetch(`${API}/vendas/${venda.id}?estabelecimentoId=${venda.estabelecimentoId}`, { method: "DELETE" });
      if (!resposta.ok) throw new Error((await resposta.text()) || "Não foi possível excluir a venda.");
      setVendas((atuais) => atuais.filter((item) => item.id !== venda.id));
      if (editandoId === venda.id) limparFormulario();
      setSucesso("Venda excluída com sucesso.");
    } catch (error) {
      setErro(error.message || "Não foi possível conectar ao servidor.");
    }
  };

  return (
    <>
      <dialog
        className="product-delete-dialog"
        ref={confirmacaoExclusaoRef}
        aria-labelledby="product-delete-title"
        aria-describedby="product-delete-description"
        onCancel={(event) => {
          event.preventDefault();
          setProdutoExclusaoPendente(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) setProdutoExclusaoPendente(null);
        }}
      >
        {produtoExclusaoPendente && (
          <div className="product-delete-dialog-content">
            <span className="product-delete-dialog-icon">
              <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
            </span>
            <h2 id="product-delete-title">Excluir produto?</h2>
            <p id="product-delete-description">
              O produto <strong>{produtoExclusaoPendente.nome}</strong> será removido do catálogo.
              Essa ação não pode ser desfeita.
            </p>
            <div className="product-delete-dialog-actions">
              <button
                className="profile-back-button"
                type="button"
                autoFocus
                onClick={() => setProdutoExclusaoPendente(null)}
              >
                Manter produto
              </button>
              <button
                className="product-delete-confirm-button"
                type="button"
                onClick={confirmarExclusaoProduto}
              >
                Excluir produto
              </button>
            </div>
          </div>
        )}
      </dialog>

      <header className="sales-page-header">
        <div>
          <h1>{t("Vendas")}</h1>
          <p>{t(proprietario ? "Registre e consulte as vendas dos seus estabelecimentos." : "Registre vendas e consulte as que você realizou.")}</p>
        </div>
      </header>

      <section className="panel page-panel">
        {!somenteMinhas && <div className="registration-panel">
          <h3>{t(editandoId ? "Editar venda" : "Registrar venda")}</h3>
          {proprietario && estabelecimentos.length > 1 && (
            <label className="sales-establishment-select">
              {t("Estabelecimento")}
              <select value={estabelecimentoId} onChange={(event) => selecionarEstabelecimento(event.target.value)} disabled={Boolean(editandoId)}>
                {estabelecimentos.map((estabelecimento) => <option key={estabelecimento.id} value={estabelecimento.id}>{estabelecimento.nome}</option>)}
              </select>
            </label>
          )}

          <section className="product-catalog" aria-label={t("Catálogo de produtos")}>
            <div className="product-catalog-heading">
              <div>
                <h4>{t("Atalhos de produtos")}</h4>
                <p>{t("Toque em um produto para adicioná-lo à venda.")}</p>
              </div>
              {produtos.length > 0 && (
                <label className="product-search">
                  <span className="search-input-wrapper">
                    <FontAwesomeIcon className="search-input-icon" icon={faMagnifyingGlass} aria-hidden="true" />
                    <input
                      type="search"
                      value={buscaProduto}
                      onChange={(event) => setBuscaProduto(event.target.value)}
                      placeholder={t("Buscar produto")}
                      aria-label={t("Buscar produto")}
                    />
                  </span>
                </label>
              )}
            </div>
            {produtos.length === 0 ? (
              <p className="product-catalog-empty">{t("Cadastre produtos para criar atalhos de venda.")}</p>
            ) : produtosFiltrados.length === 0 ? (
              <p className="product-catalog-empty">{t("Nenhum produto encontrado.")}</p>
            ) : (
              <div className="product-catalog-grid">
                {produtosFiltrados.map((produto) => (
                  <div className="product-catalog-card" key={produto.id}>
                    <button
                      className="product-shortcut"
                      type="button"
                      disabled={Boolean(editandoId)}
                      onClick={() => adicionarProdutoAVenda(produto)}
                      aria-label={t("Adicionar {produto} por {preco} à venda", { produto: produto.nome, preco: formatCurrency(Number(produto.preco)) })}
                    >
                      <span className="product-shortcut-icon">
                        <IconeProduto icone={produto.icone} nome={produto.nome} />
                      </span>
                      <strong>{produto.nome}</strong>
                      <span>{formatCurrency(Number(produto.preco))}</span>
                    </button>
                    <div className="product-card-actions">
                      <button type="button" onClick={() => editarProduto(produto)}>{t("Editar")}</button>
                      <button type="button" onClick={() => setProdutoExclusaoPendente(produto)}>{t("Excluir")}</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <details className="product-management" ref={productManagementRef}>
            <summary>{t(produtoEditandoId ? "Editar produto do catálogo" : "Cadastrar produto")}</summary>
            <form className="product-management-form" onSubmit={salvarProduto}>
              <label>
                {t("Nome do produto")}
                <input
                  type="text"
                  value={formProduto.nome}
                  onChange={(event) => setFormProduto((atual) => ({ ...atual, nome: event.target.value }))}
                  maxLength={100}
                  required
                />
              </label>
              <label>
                {t("Preço de venda")} ({currency})
                <input
                  type="number"
                  value={formProduto.preco}
                  onChange={(event) => setFormProduto((atual) => ({ ...atual, preco: event.target.value }))}
                  min="0.01"
                  step="0.01"
                  required
                />
              </label>
              <div className="product-icon-field">
                <label htmlFor="product-icon-trigger">{t("Ícone (opcional)")}</label>
                <div className="product-icon-picker">
                  <button
                    className="product-icon-picker-trigger"
                    id="product-icon-trigger"
                    type="button"
                    aria-haspopup="dialog"
                    aria-expanded={seletorIconeAberto}
                    onClick={() => {
                      setBuscaIcone("");
                      setSeletorIconeAberto((aberto) => !aberto);
                    }}
                  >
                    <span className="product-icon-picker-preview">
                      <IconeProduto icone={iconeSugerido.id} />
                    </span>
                    <span>{iconeSelecionado ? t(iconeSelecionado.label) : t("{icone} (sugerido)", { icone: t(iconeSugerido.label) })}</span>
                    <FontAwesomeIcon icon={faChevronDown} aria-hidden="true" />
                  </button>
                  {seletorIconeAberto && (
                    <div className="product-icon-picker-popover" role="dialog" aria-label={t("Selecionar ícone do produto")}>
                      <label className="product-icon-picker-search" htmlFor="product-icon-search">
                        {t("Nome do ícone")}
                        <input
                          autoFocus
                          id="product-icon-search"
                          type="search"
                          value={buscaIcone}
                          onChange={(event) => setBuscaIcone(event.target.value)}
                          placeholder={t("Digite: ração, roupa, botton...")}
                        />
                      </label>
                      {iconesFiltrados.length > 0 ? (
                        <div className="product-icon-picker-options" role="listbox" aria-label={t("Ícones disponíveis")}>
                          {iconesFiltrados.map((icone) => (
                            <button
                              className="product-icon-option"
                              type="button"
                              role="option"
                              aria-selected={icone.id === iconeSugerido.id}
                              key={icone.id}
                              onClick={() => {
                                setFormProduto((atual) => ({ ...atual, icone: icone.id }));
                                setSeletorIconeAberto(false);
                                setBuscaIcone("");
                              }}
                            >
                              <FontAwesomeIcon icon={icone.icon} aria-hidden="true" />
                              <span>{t(icone.label)}</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="product-icon-picker-empty">{t("Nenhum ícone encontrado.")}</p>
                      )}
                      <button
                        className="product-icon-picker-clear"
                        type="button"
                        onClick={() => {
                          setFormProduto((atual) => ({ ...atual, icone: "" }));
                          setSeletorIconeAberto(false);
                          setBuscaIcone("");
                        }}
                      >
                        {t("Usar sugestão pelo nome do produto")}
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="product-management-actions">
                <button className="primary-button" type="submit">
                  {t(produtoEditandoId ? "Salvar produto" : "Cadastrar produto")}
                </button>
                {produtoEditandoId && (
                  <button
                    className="profile-back-button"
                    type="button"
                    onClick={() => {
                      setProdutoEditandoId(null);
                      setFormProduto(FORM_PRODUTO_VAZIO);
                      setSeletorIconeAberto(false);
                      setBuscaIcone("");
                    }}
                  >
                    {t("Cancelar")}
                  </button>
                )}
              </div>
            </form>
          </details>

          <form onSubmit={salvarVenda}>
            <div className="sale-items-editor">
              {itens.map((item) => (
                <ItemVendaEditor
                  key={item.key}
                  item={item}
                  estabelecimentoId={estabelecimentoId}
                  onChange={(alteracoes) => atualizarItem(item.key, alteracoes)}
                  onRemove={() => setItens((atuais) => atuais.filter((atual) => atual.key !== item.key))}
                  podeRemover={itens.length > 1}
                />
              ))}
            </div>

            <label className="sale-description-field">
              {t("Descrição (opcional)")}
              <textarea
                value={descricao}
                onChange={(event) => setDescricao(event.target.value)}
                rows="3"
                placeholder={t("Adicione uma observação sobre esta venda")}
              />
            </label>

            <div className="sale-form-footer">
              <div className="sale-form-buttons">
                <button className="profile-back-button" type="button" onClick={() => setItens((atuais) => [...atuais, novoItem()])}>
                  {t("Adicionar item")}
                </button>
                <button className="primary-button" type="submit" disabled={salvando || !estabelecimentoId || itens.length === 0}>
                  {t(salvando ? "Salvando..." : editandoId ? "Salvar alterações" : "Registrar venda")}
                </button>
              </div>
              <div className="sale-grand-total">
                <span>{t("Total da venda")}</span>
                <strong>{formatCurrency(total)}</strong>
              </div>
              {editandoId && <button className="profile-back-button" type="button" onClick={limparFormulario}>{t("Cancelar")}</button>}
            </div>
          </form>
          {sucesso && <p className="sales-feedback sales-feedback-success" role="status">{t(sucesso)}</p>}
          {erro && <p className="sales-feedback sales-feedback-error" role="alert">{t(erro)}</p>}
        </div>}

        <h3>{t(somenteMinhas ? "Minhas vendas" : proprietario ? "Vendas registradas" : "Minhas vendas")}</h3>
        <label className="sales-search">
          <span>{t("Pesquisar vendas")}</span>
          <span className="search-input-wrapper">
            <FontAwesomeIcon className="search-input-icon" icon={faMagnifyingGlass} aria-hidden="true" />
            <input
              type="search"
              value={buscaVenda}
              onChange={(event) => setBuscaVenda(event.target.value)}
              placeholder={t("Buscar por descrição ou produto")}
              aria-label={t("Buscar vendas por descrição ou nome do produto")}
            />
          </span>
        </label>
        {carregando ? (
          <p>{t("Carregando vendas...")}</p>
        ) : vendas.length === 0 ? (
          <p>{t("Nenhuma venda registrada.")}</p>
        ) : vendasFiltradas.length === 0 ? (
          <p>{t("Nenhuma venda encontrada.")}</p>
        ) : (
          <div className="table-wrapper">
            <table className={`responsive-table sales-table${proprietario ? " sales-table-owner" : ""}`}>
              <thead>
                <tr>
                  <th>
                    <div className="sales-items-heading">
                      <span>{t("Itens")}</span>
                      <span>{t("Subtotal")}</span>
                    </div>
                  </th>
                  <th>{t("Total")}</th>
                  <th>{t("Data e horário")}</th>
                  <th>{t("Responsável")}</th>
                  {proprietario && <th>{t("Ações")}</th>}
                </tr>
              </thead>
              <tbody>
                {vendasFiltradas.map((venda) => (
                  <tr key={venda.id}>
                    <td data-label={t("Itens")}>
                      <div className="sale-item-list-heading">{t("Subtotal")}</div>
                      <ul className="sale-item-list">
                        {itensDaVenda(venda).map((item, index) => (
                          <li key={item.id || `${venda.id}-${index}`}>
                            <span>{item.produto} · {item.quantidade} × {formatCurrency(Number(item.valorUnitario))}</span>
                            <strong>{formatCurrency(Number(item.subtotal ?? item.total))}</strong>
                          </li>
                        ))}
                      </ul>
                      {venda.descricao && (
                        <details className="sale-description-details">
                          <summary>{t("Ver descrição")}</summary>
                          <p>{venda.descricao}</p>
                        </details>
                      )}
                    </td>
                    <td data-label={t("Total")}><strong>{formatCurrency(Number(venda.total))}</strong></td>
                    <td data-label={t("Data e horário")}>{formatDateTime(venda.dataHora)}</td>
                    <td data-label={t("Responsável")}>{venda.responsavelNome ? t("{nome} ({perfil})", { nome: venda.responsavelNome, perfil: t(venda.responsavelPerfil === "FUNCIONARIO" ? "Funcionário" : "Proprietário") }) : t("Histórico anterior")}</td>
                    {proprietario && (
                      <td className="record-actions" data-label="Ações">
                        <button className="record-action" type="button" title={t("Editar venda")} aria-label={t("Editar venda")} onClick={() => iniciarEdicao(venda)}>
                          <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" />
                        </button>
                        <button className="record-action danger" type="button" title={t("Excluir venda")} aria-label={t("Excluir venda")} onClick={() => excluirVenda(venda)}>
                          <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

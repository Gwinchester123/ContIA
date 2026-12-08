import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  apiFetch,
  createId,
  formatCurrency,
  getSessionEstablishment,
  getSessionProfile,
  getSessionUser,
  getProducts,
  saveProducts,
} from "../data/financeStorage";
import { API_BASE_URL } from "../data/api";
import {
  buscarIconesProduto,
  encontrarIconeProduto,
  obterIconeProduto,
} from "../data/productIcons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faChevronDown,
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
        <label htmlFor={`produto-${item.key}`}>Nome do item</label>
        <input
          id={`produto-${item.key}`}
          value={item.produto}
          onChange={(event) => onChange({ produto: event.target.value })}
          onFocus={() => setAberto(true)}
          onBlur={() => window.setTimeout(() => setAberto(false), 120)}
          autoComplete="off"
          maxLength={100}
          placeholder="Ex.: Café coado"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={aberto && sugestoes.length > 0}
          required
        />
        {aberto && sugestoes.length > 0 && (
          <div className="sale-suggestions" role="listbox" aria-label="Itens já vendidos neste estabelecimento">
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
        Quantidade
        <div className="sale-quantity-control">
          <button
            type="button"
            aria-label={`Diminuir quantidade de ${item.produto || "item"}`}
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
            aria-label={`Aumentar quantidade de ${item.produto || "item"}`}
            onClick={() => onChange({ quantidade: String((Number(item.quantidade) || 0) + 1) })}
          >
            <FontAwesomeIcon icon={faPlus} aria-hidden="true" />
          </button>
        </div>
      </label>

      <label>
        Valor unitário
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
        <span>Subtotal</span>
        <strong>{formatCurrency((Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0))}</strong>
      </div>
      <button
        className="sale-item-remove"
        type="button"
        onClick={onRemove}
        disabled={!podeRemover}
        aria-label={`Remover ${item.produto || "item"}`}
        title="Remover item"
      >
        <FontAwesomeIcon icon={faTrashCan} aria-hidden="true" />
      </button>
    </div>
  );
}

export default function Vendas({ somenteMinhas = false }) {
  const perfil = getSessionProfile();
  const proprietario = perfil === "PROPRIETARIO";
  const [vendas, setVendas] = useState([]);
  const [estabelecimentos, setEstabelecimentos] = useState([]);
  const [estabelecimentoId, setEstabelecimentoId] = useState(getSessionEstablishment());
  const [produtos, setProdutos] = useState(() => getProducts(getSessionEstablishment()));
  const [buscaProduto, setBuscaProduto] = useState("");
  const [seletorIconeAberto, setSeletorIconeAberto] = useState(false);
  const [buscaIcone, setBuscaIcone] = useState("");
  const [produtoExclusaoPendente, setProdutoExclusaoPendente] = useState(null);
  const [produtoEditandoId, setProdutoEditandoId] = useState(null);
  const [formProduto, setFormProduto] = useState(FORM_PRODUTO_VAZIO);
  const [itens, setItens] = useState([novoItem()]);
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
  const iconesFiltrados = useMemo(() => buscarIconesProduto(buscaIcone), [buscaIcone]);
  const iconeSelecionado = encontrarIconeProduto(formProduto.icone);
  const iconeSugerido = encontrarIconeProduto(formProduto.icone)
    || encontrarIconeProduto(formProduto.nome)
    || encontrarIconeProduto("product");

  const atualizarItem = (key, alteracoes) => {
    setItens((atuais) => atuais.map((item) => item.key === key ? { ...item, ...alteracoes } : item));
  };

  const preencherFormulario = (venda) => {
    setItens(itensDaVenda(venda).map((item) => ({
      key: createId(),
      produto: item.produto || "",
      quantidade: String(item.quantidade ?? ""),
      valorUnitario: String(item.valorUnitario ?? ""),
    })));
  };

  const limparFormulario = () => {
    setEditandoId(null);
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
        body: JSON.stringify({ estabelecimentoId: Number(estabelecimentoId), itens: montarItensRequest() }),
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
    if (!window.confirm(`Deseja excluir a venda de ${descricao}?`)) return;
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
          <h1>Vendas</h1>
          <p>{proprietario ? "Registre e consulte as vendas dos seus estabelecimentos." : "Registre vendas e consulte as que você realizou."}</p>
        </div>
      </header>

      <section className="panel page-panel">
        {!somenteMinhas && <div className="registration-panel">
          <h3>{editandoId ? "Editar venda" : "Registrar venda"}</h3>
          {proprietario && estabelecimentos.length > 1 && (
            <label className="sales-establishment-select">
              Estabelecimento
              <select value={estabelecimentoId} onChange={(event) => selecionarEstabelecimento(event.target.value)} disabled={Boolean(editandoId)}>
                {estabelecimentos.map((estabelecimento) => <option key={estabelecimento.id} value={estabelecimento.id}>{estabelecimento.nome}</option>)}
              </select>
            </label>
          )}

          <section className="product-catalog" aria-label="Catálogo de produtos">
            <div className="product-catalog-heading">
              <div>
                <h4>Atalhos de produtos</h4>
                <p>Toque em um produto para adicioná-lo à venda.</p>
              </div>
              {produtos.length > 0 && (
                <label className="product-search">
                  <input
                    type="search"
                    value={buscaProduto}
                    onChange={(event) => setBuscaProduto(event.target.value)}
                    placeholder="Buscar produto"
                    aria-label="Buscar produto"
                  />
                </label>
              )}
            </div>
            {produtos.length === 0 ? (
              <p className="product-catalog-empty">Cadastre produtos para criar atalhos de venda.</p>
            ) : produtosFiltrados.length === 0 ? (
              <p className="product-catalog-empty">Nenhum produto encontrado.</p>
            ) : (
              <div className="product-catalog-grid">
                {produtosFiltrados.map((produto) => (
                  <div className="product-catalog-card" key={produto.id}>
                    <button
                      className="product-shortcut"
                      type="button"
                      disabled={Boolean(editandoId)}
                      onClick={() => adicionarProdutoAVenda(produto)}
                      aria-label={`Adicionar ${produto.nome} por ${formatCurrency(Number(produto.preco))} à venda`}
                    >
                      <span className="product-shortcut-icon">
                        <IconeProduto icone={produto.icone} nome={produto.nome} />
                      </span>
                      <strong>{produto.nome}</strong>
                      <span>{formatCurrency(Number(produto.preco))}</span>
                    </button>
                    <div className="product-card-actions">
                      <button type="button" onClick={() => editarProduto(produto)}>Editar</button>
                      <button type="button" onClick={() => setProdutoExclusaoPendente(produto)}>Excluir</button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <details className="product-management" ref={productManagementRef}>
            <summary>{produtoEditandoId ? "Editar produto do catálogo" : "Cadastrar produto"}</summary>
            <form className="product-management-form" onSubmit={salvarProduto}>
              <label>
                Nome do produto
                <input
                  type="text"
                  value={formProduto.nome}
                  onChange={(event) => setFormProduto((atual) => ({ ...atual, nome: event.target.value }))}
                  maxLength={100}
                  required
                />
              </label>
              <label>
                Preço de venda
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
                <label htmlFor="product-icon-trigger">Ícone (opcional)</label>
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
                    <span>{iconeSelecionado?.label || `${iconeSugerido.label} (sugerido)`}</span>
                    <FontAwesomeIcon icon={faChevronDown} aria-hidden="true" />
                  </button>
                  {seletorIconeAberto && (
                    <div className="product-icon-picker-popover" role="dialog" aria-label="Selecionar ícone do produto">
                      <label className="product-icon-picker-search" htmlFor="product-icon-search">
                        Nome do ícone
                        <input
                          autoFocus
                          id="product-icon-search"
                          type="search"
                          value={buscaIcone}
                          onChange={(event) => setBuscaIcone(event.target.value)}
                          placeholder="Digite: frango, café, pizza..."
                        />
                      </label>
                      {iconesFiltrados.length > 0 ? (
                        <div className="product-icon-picker-options" role="listbox" aria-label="Ícones disponíveis">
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
                              <span>{icone.label}</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <p className="product-icon-picker-empty">Nenhum ícone encontrado.</p>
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
                        Usar sugestão pelo nome do produto
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="product-management-actions">
                <button className="primary-button" type="submit">
                  {produtoEditandoId ? "Salvar produto" : "Cadastrar produto"}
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
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </details>

          <form onSubmit={salvarVenda}>
            <div className="sale-items-editor">
              {itens.map((item, index) => (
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

            <div className="sale-form-footer">
              <div className="sale-form-buttons">
                <button className="profile-back-button" type="button" onClick={() => setItens((atuais) => [...atuais, novoItem()])}>
                  Adicionar item
                </button>
                <button className="primary-button" type="submit" disabled={salvando || !estabelecimentoId || itens.length === 0}>
                  {salvando ? "Salvando..." : editandoId ? "Salvar alterações" : "Registrar venda"}
                </button>
              </div>
              <div className="sale-grand-total">
                <span>Total da venda</span>
                <strong>{formatCurrency(total)}</strong>
              </div>
              {editandoId && <button className="profile-back-button" type="button" onClick={limparFormulario}>Cancelar</button>}
            </div>
          </form>
          {sucesso && <p role="status">{sucesso}</p>}
          {erro && <p className="error-message" role="alert">{erro}</p>}
        </div>}

        <h3>{somenteMinhas ? "Minhas vendas" : proprietario ? "Vendas registradas" : "Minhas vendas"}</h3>
        {carregando ? (
          <p>Carregando vendas...</p>
        ) : vendas.length === 0 ? (
          <p>Nenhuma venda registrada.</p>
        ) : (
          <div className="table-wrapper">
            <table className="responsive-table sales-table">
              <thead>
                <tr>
                  <th>Itens</th>
                  <th>Total</th>
                  <th>Data e horário</th>
                  <th>Responsável</th>
                  {proprietario && <th>Ações</th>}
                </tr>
              </thead>
              <tbody>
                {vendas.map((venda) => (
                  <tr key={venda.id}>
                    <td data-label="Itens">
                      <ul className="sale-item-list">
                        {itensDaVenda(venda).map((item, index) => (
                          <li key={item.id || `${venda.id}-${index}`}>
                            <span>{item.produto} · {item.quantidade} × {formatCurrency(Number(item.valorUnitario))}</span>
                            <strong>{formatCurrency(Number(item.subtotal ?? item.total))}</strong>
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td data-label="Total"><strong>{formatCurrency(Number(venda.total))}</strong></td>
                    <td data-label="Data e horário">{new Date(venda.dataHora).toLocaleString("pt-BR")}</td>
                    <td data-label="Responsável">{venda.responsavelNome ? `${venda.responsavelNome} (${venda.responsavelPerfil === "FUNCIONARIO" ? "Funcionário" : "Proprietário"})` : "Histórico anterior"}</td>
                    {proprietario && (
                      <td className="record-actions" data-label="Ações">
                        <button className="record-action" type="button" title="Editar venda" aria-label="Editar venda" onClick={() => iniciarEdicao(venda)}>
                          <FontAwesomeIcon icon={faPenToSquare} aria-hidden="true" />
                        </button>
                        <button className="record-action danger" type="button" title="Excluir venda" aria-label="Excluir venda" onClick={() => excluirVenda(venda)}>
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

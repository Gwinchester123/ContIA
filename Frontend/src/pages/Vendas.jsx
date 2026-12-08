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
import { encontrarIconeProduto } from "../data/productIcons";

const API = API_BASE_URL;
const novoItem = () => ({ key: createId(), produto: "", quantidade: "", valorUnitario: "" });
const FORM_PRODUTO_VAZIO = { nome: "", preco: "", icone: "" };

const PRODUCT_ICON_DRAWINGS = {
  chicken: <>
      <path d="M9 29c0-8 6-14 15-14 4 0 8 2 10 5l5-2-2 6c2 4 1 9-2 12-4 4-10 5-16 3l-3 5h-5l2-8c-3-2-4-4-4-7Z" />
      <path d="M18 18c-2-3-1-7 2-8 2 0 3 2 3 4 2-3 5-4 7-2 2 2 0 5-3 7" />
      <path d="m38 23 6 3-6 3M17 31c4-4 9-5 14-3M20 42v4m10-5v5m-4 0h7m-16 0h6" />
      <circle cx="33" cy="21" r="1" fill="currentColor" stroke="none" />
    </>,
  meat: <>
      <path d="M15 12c5-4 12-3 16 1l4 4c4 4 4 11 0 15l-5 5c-4 4-11 4-15 0l-4-4c-4-4-5-11-1-16l5-5Z" />
      <path d="M18 19c4-3 9-2 12 1s4 8 1 11-8 4-11 1-4-9-2-13Z" />
      <circle cx="39" cy="11" r="3" /><circle cx="43" cy="16" r="3" />
      <path d="m36 17 3-3" />
    </>,
  fish: <>
      <path d="M6 24s8-11 20-11c7 0 12 5 15 11-3 6-8 11-15 11C14 35 6 24 6 24Z" />
      <path d="m6 24-4-7v14l4-7Zm17-10 5 10-5 10M32 20h.01" />
    </>,
  coffee: <>
      <path d="M10 17h23v12a8 8 0 0 1-8 8h-7a8 8 0 0 1-8-8V17Z" />
      <path d="M33 20h3a5 5 0 0 1 0 10h-4M15 12c-2-2 2-3 0-5m8 5c-2-2 2-3 0-5m8 5c-2-2 2-3 0-5M7 42h32" />
    </>,
  bread: <>
      <path d="M7 21a9 9 0 0 1 18 0 9 9 0 0 1 16 5v11H3V26a9 9 0 0 1 4-5Z" />
      <path d="M14 24v5m10-8v6m9-5v5M3 32h38" />
    </>,
  drink: <>
      <path d="M19 5h10v7l4 5v22a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V17l5-5V5Z" />
      <path d="M19 12h10M14 26h19M23 5V2h5v3" />
    </>,
  pizza: <>
      <path d="m7 7 32 9-19 27L7 7Z" />
      <path d="m11 13 22 6M16 24l5 3m4-8 5 3m-12 9 5 3" />
      <circle cx="18" cy="18" r="2" /><circle cx="27" cy="23" r="2" /><circle cx="22" cy="34" r="2" />
    </>,
  cake: <>
      <path d="M7 25h34v15H7zM11 25V14h26v11M11 14c0-4 4-4 4-8 4 4 0 8 4 8s2-5 5-8c2 4 0 8 4 8s2-4 5-5c0 3 0 5 0 5" />
      <path d="M15 31v3m9-3v3m9-3v3" />
    </>,
  fruit: <>
      <path d="M24 15c-8-7-18 0-17 11 1 9 7 17 14 17 2 0 3-1 5-1s3 1 5 1c7 0 13-8 14-17 1-11-9-18-17-11h-4Z" />
      <path d="M24 15c0-6 4-10 10-10-1 6-4 9-10 10ZM24 18c-4 5-5 11-4 17" />
    </>,
  product: <>
      <path d="m24 4 18 10v20L24 44 6 34V14L24 4Z" />
      <path d="m6 14 18 10 18-10M24 24v20m-9-25 18-10" />
    </>,
};

function IconeProduto({ icone, nome, className = "" }) {
  const desenho = encontrarIconeProduto(icone)
    || encontrarIconeProduto(nome)
    || encontrarIconeProduto("product");
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PRODUCT_ICON_DRAWINGS[desenho.id]}
    </svg>
  );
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
            −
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
            +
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
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 6h18" />
          <path d="M8 6V4h8v2" />
          <path d="M19 6l-1 14H6L5 6" />
          <path d="M10 10v6M14 10v6" />
        </svg>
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

  const selecionarEstabelecimento = useCallback((id) => {
    setEstabelecimentoId(id);
    setProdutos(getProducts(id));
    setBuscaProduto("");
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

  const total = useMemo(() => itens.reduce(
    (soma, item) => soma + ((Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0)), 0,
  ), [itens]);
  const produtosFiltrados = useMemo(() => {
    const consulta = buscaProduto.trim().toLocaleLowerCase("pt-BR");
    return produtos.filter((produto) => produto.nome.toLocaleLowerCase("pt-BR").includes(consulta));
  }, [buscaProduto, produtos]);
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
    setFormProduto({ nome: produto.nome, preco: String(produto.preco), icone: icone?.label || "" });
    setErro("");
    setSucesso("");
  };

  const excluirProduto = (produto) => {
    if (!window.confirm(`Deseja excluir o produto "${produto.nome}" do catálogo?`)) return;
    const atualizados = produtos.filter((atual) => atual.id !== produto.id);
    try {
      saveProducts(atualizados, estabelecimentoId);
      setProdutos(atualizados);
      if (produtoEditandoId === produto.id) {
        setProdutoEditandoId(null);
        setFormProduto(FORM_PRODUTO_VAZIO);
      }
      setSucesso("Produto excluído do catálogo.");
      setErro("");
    } catch (error) {
      setErro(error.message || "Não foi possível excluir o produto.");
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
                      <button type="button" onClick={() => excluirProduto(produto)}>Excluir</button>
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
              <label>
                Buscar ícone (opcional)
                <input
                  type="search"
                  value={formProduto.icone}
                  onChange={(event) => setFormProduto((atual) => ({ ...atual, icone: event.target.value }))}
                  maxLength={80}
                  placeholder="Ex.: frango, café, bebida"
                  aria-describedby="product-icon-preview"
                />
                <span className="product-icon-preview" id="product-icon-preview">
                  <IconeProduto icone={iconeSugerido.id} />
                  <span>{iconeSugerido.label}</span>
                </span>
              </label>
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
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m16 4 4 4M4 20l4-.8L19 8a2.8 2.8 0 0 0-4-4L4 15z" /></svg>
                        </button>
                        <button className="record-action danger" type="button" title="Excluir venda" aria-label="Excluir venda" onClick={() => excluirVenda(venda)}>
                          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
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

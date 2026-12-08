const PRODUCT_ICONS = [
  { id: "chicken", label: "Frango / galinha", keywords: ["frango", "galinha", "ave", "aves", "coxa", "sobrecoxa"] },
  { id: "meat", label: "Carne", keywords: ["carne", "bovina", "boi", "churrasco", "bife", "linguica"] },
  { id: "fish", label: "Peixe", keywords: ["peixe", "tilapia", "salmão", "atum", "frutos do mar"] },
  { id: "coffee", label: "Café", keywords: ["cafe", "espresso", "capuccino", "cappuccino"] },
  { id: "bread", label: "Pão", keywords: ["pao", "padaria", "sanduiche", "torrada"] },
  { id: "drink", label: "Bebida", keywords: ["bebida", "suco", "refrigerante", "agua", "cerveja", "refri"] },
  { id: "pizza", label: "Pizza", keywords: ["pizza", "pizzaria", "calzone"] },
  { id: "cake", label: "Bolo / doce", keywords: ["bolo", "doce", "torta", "brigadeiro", "sobremesa"] },
  { id: "fruit", label: "Fruta", keywords: ["fruta", "maca", "banana", "laranja", "uva", "morango"] },
  { id: "product", label: "Produto", keywords: ["produto", "outro", "generico"] },
];

const normalizarBuscaIcone = (valor) => String(valor || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLocaleLowerCase("pt-BR")
  .trim();

export const encontrarIconeProduto = (valor) => {
  const consulta = normalizarBuscaIcone(valor);
  if (!consulta) return null;
  const termosBusca = consulta.split(/\s+/);
  return PRODUCT_ICONS.find((icone) => (
    icone.id === consulta
    || icone.keywords.some((palavra) => normalizarBuscaIcone(palavra)
      .split(/\s+/)
      .some((termo) => termosBusca.some((buscado) =>
        buscado === termo || (buscado.length >= 3 && termo.startsWith(buscado)))))
  )) || null;
};

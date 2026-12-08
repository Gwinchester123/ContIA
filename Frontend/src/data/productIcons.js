import {
  faAppleWhole,
  faBacon,
  faBottleWater,
  faBreadSlice,
  faBoxOpen,
  faCakeCandles,
  faDrumstickBite,
  faFish,
  faMugHot,
  faPizzaSlice,
} from "@fortawesome/free-solid-svg-icons";

export const PRODUCT_ICONS = [
  { id: "chicken", label: "Frango / galinha", icon: faDrumstickBite, keywords: ["frango", "galinha", "ave", "aves", "coxa", "sobrecoxa"] },
  { id: "meat", label: "Carne", icon: faBacon, keywords: ["carne", "bovina", "boi", "churrasco", "bife", "linguica"] },
  { id: "fish", label: "Peixe", icon: faFish, keywords: ["peixe", "tilapia", "salmão", "atum", "frutos do mar"] },
  { id: "coffee", label: "Café", icon: faMugHot, keywords: ["cafe", "espresso", "capuccino", "cappuccino"] },
  { id: "bread", label: "Pão", icon: faBreadSlice, keywords: ["pao", "padaria", "sanduiche", "torrada"] },
  { id: "drink", label: "Bebida", icon: faBottleWater, keywords: ["bebida", "suco", "refrigerante", "agua", "cerveja", "refri"] },
  { id: "pizza", label: "Pizza", icon: faPizzaSlice, keywords: ["pizza", "pizzaria", "calzone"] },
  { id: "cake", label: "Bolo / doce", icon: faCakeCandles, keywords: ["bolo", "doce", "torta", "brigadeiro", "sobremesa"] },
  { id: "fruit", label: "Fruta", icon: faAppleWhole, keywords: ["fruta", "maca", "banana", "laranja", "uva", "morango"] },
  { id: "product", label: "Produto", icon: faBoxOpen, keywords: ["produto", "outro", "generico"] },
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

export const buscarIconesProduto = (valor) => {
  const consulta = normalizarBuscaIcone(valor);
  if (!consulta) return PRODUCT_ICONS;
  return PRODUCT_ICONS.filter((icone) =>
    [icone.id, icone.label, ...icone.keywords].some((termo) => {
      return normalizarBuscaIcone(termo)
        .split(/\s+/)
        .some((palavra) => palavra.startsWith(consulta));
    }));
};

export const obterIconeProduto = (id) =>
  PRODUCT_ICONS.find((icone) => icone.id === id) || PRODUCT_ICONS[PRODUCT_ICONS.length - 1];

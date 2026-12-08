import {
  faAppleWhole,
  faBacon,
  faBeerMugEmpty,
  faBottleWater,
  faBreadSlice,
  faBoxOpen,
  faCakeCandles,
  faCow,
  faDrumstickBite,
  faFish,
  faGlassWater,
  faMugHot,
  faPizzaSlice,
} from "@fortawesome/free-solid-svg-icons";

export const PRODUCT_ICONS = [
  { id: "beer", label: "Cerveja", icon: faBeerMugEmpty, keywords: ["cerveja", "cervejas", "beer", "chopp", "chope", "pilsen", "long neck"] },
  { id: "juice", label: "Suco", icon: faGlassWater, keywords: ["suco", "sucos", "juice", "suco natural"] },
  { id: "soda", label: "Refrigerante", icon: faBottleWater, keywords: ["refrigerante", "refri", "soda", "cola", "coca-cola", "guarana"] },
  { id: "meat", label: "Carne bovina / boi", icon: faCow, keywords: ["carne", "carne bovina", "bovina", "bovino", "boi", "vaca", "bife", "churrasco"] },
  { id: "pork", label: "Carne suína / porco", icon: faBacon, keywords: ["porco", "porcina", "suino", "suina", "carne de porco", "carne suina", "bacon", "panceta", "pernil"] },
  { id: "chicken", label: "Frango / galinha", icon: faDrumstickBite, keywords: ["frango", "galinha", "ave", "aves", "coxa", "sobrecoxa"] },
  { id: "fish", label: "Peixe", icon: faFish, keywords: ["peixe", "tilapia", "salmão", "atum", "frutos do mar"] },
  { id: "coffee", label: "Café", icon: faMugHot, keywords: ["cafe", "espresso", "capuccino", "cappuccino"] },
  { id: "bread", label: "Pão", icon: faBreadSlice, keywords: ["pao", "padaria", "sanduiche", "torrada"] },
  { id: "drink", label: "Bebida / água", icon: faBottleWater, keywords: ["bebida", "agua", "água", "drink"] },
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
  const porId = PRODUCT_ICONS.find((icone) => icone.id === consulta);
  if (porId) return porId;
  const porNomeExato = PRODUCT_ICONS.find((icone) =>
    icone.keywords.some((palavra) => normalizarBuscaIcone(palavra) === consulta));
  if (porNomeExato) return porNomeExato;

  const termosBusca = consulta.split(/\s+/).filter((termo) => termo.length >= 3);
  return PRODUCT_ICONS
    .map((icone, ordem) => {
      const palavrasIcone = icone.keywords
        .flatMap((palavra) => normalizarBuscaIcone(palavra).split(/\s+/));
      const posicoes = termosBusca
        .map((termo, index) => palavrasIcone.some((palavra) => palavra.startsWith(termo)) ? index : -1)
        .filter((index) => index >= 0);
      const relevancia = posicoes.length * 100 - (posicoes[0] || 0) * 10;
      return { icone, ordem, relevancia };
    })
    .filter(({ relevancia }) => relevancia > 0)
    .sort((a, b) => b.relevancia - a.relevancia || a.ordem - b.ordem)[0]?.icone || null;
};

export const buscarIconesProduto = (valor) => {
  const consulta = normalizarBuscaIcone(valor);
  if (!consulta) return PRODUCT_ICONS;
  const termosBusca = consulta.split(/\s+/).filter((termo) => termo.length > 1);
  return PRODUCT_ICONS
    .map((icone, ordem) => {
      const palavrasIcone = [icone.id, icone.label, ...icone.keywords]
        .flatMap((termo) => normalizarBuscaIcone(termo).split(/\s+/));
      const relevancia = termosBusca.filter((termo) =>
        palavrasIcone.some((palavra) => palavra.startsWith(termo))).length;
      return { icone, ordem, relevancia };
    })
    .filter(({ relevancia }) => relevancia > 0)
    .sort((a, b) => b.relevancia - a.relevancia || a.ordem - b.ordem)
    .map(({ icone }) => icone);
};

export const obterIconeProduto = (id) =>
  PRODUCT_ICONS.find((icone) => icone.id === id) || PRODUCT_ICONS[PRODUCT_ICONS.length - 1];

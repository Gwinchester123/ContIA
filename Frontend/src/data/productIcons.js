import {
  faAward,
  faAppleWhole,
  faBacon,
  faBagShopping,
  faBeerMugEmpty,
  faBottleWater,
  faBreadSlice,
  faBone,
  faBoxOpen,
  faBookOpen,
  faBasketShopping,
  faCakeCandles,
  faCat,
  faCircleDot,
  faCow,
  faDog,
  faDrumstickBite,
  faFish,
  faGem,
  faGlasses,
  faGlassWater,
  faHatCowboy,
  faHouse,
  faLaptop,
  faMobileScreen,
  faMugHot,
  faPaw,
  faPencil,
  faPizzaSlice,
  faRing,
  faScissors,
  faSeedling,
  faShirt,
  faShoePrints,
  faSocks,
  faSprayCan,
  faScrewdriverWrench,
  faFootball,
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
  { id: "pet", label: "Pet shop", icon: faPaw, keywords: ["pet", "pets", "pet shop", "petshop", "animal", "animais"] },
  { id: "dog", label: "Cachorro", icon: faDog, keywords: ["cachorro", "cachorros", "cao", "caes", "cão", "cães", "canino"] },
  { id: "cat", label: "Gato", icon: faCat, keywords: ["gato", "gatos", "felino", "felinos"] },
  { id: "pet-food", label: "Ração / petisco", icon: faBone, keywords: ["racao", "ração", "petisco", "petiscos", "osso", "ossos"] },
  { id: "toy", label: "Brinquedo", icon: faFootball, keywords: ["brinquedo", "brinquedos", "bola", "pet toy"] },
  { id: "clothing", label: "Roupa", icon: faShirt, keywords: ["roupa", "roupas", "vestuario", "vestuário", "camiseta", "camisa", "blusa", "vestido", "calca", "calça"] },
  { id: "shoes", label: "Calçado", icon: faShoePrints, keywords: ["calcado", "calçado", "sapato", "sapatos", "tenis", "tênis", "bota", "botas", "sandalia", "sandália"] },
  { id: "socks", label: "Meia", icon: faSocks, keywords: ["meia", "meias"] },
  { id: "hat", label: "Chapéu / boné", icon: faHatCowboy, keywords: ["chapeu", "chapéu", "bone", "boné", "cap", "gorra"] },
  { id: "bag", label: "Bolsa / mochila", icon: faBagShopping, keywords: ["bolsa", "bolsas", "mochila", "mochilas", "carteira", "bag"] },
  { id: "glasses", label: "Óculos", icon: faGlasses, keywords: ["oculos", "óculos", "lente", "lentes", "armação"] },
  { id: "button", label: "Botton", icon: faCircleDot, keywords: ["botton", "bottons", "button", "buttons", "pin", "pins", "badge"] },
  { id: "brooch", label: "Broche", icon: faAward, keywords: ["broche", "broches", "insignia", "insígnia", "emblema", "medalha"] },
  { id: "jewelry", label: "Joia / bijuteria", icon: faGem, keywords: ["joia", "joias", "bijuteria", "bijuterias", "brinco", "brincos", "colar", "colares"] },
  { id: "ring", label: "Anel", icon: faRing, keywords: ["anel", "aneis", "anéis", "alianca", "aliança", "aliancas", "alianças"] },
  { id: "beauty", label: "Beleza / cosmético", icon: faSprayCan, keywords: ["beleza", "cosmetico", "cosmético", "cosmeticos", "cosméticos", "perfume", "maquiagem"] },
  { id: "book", label: "Livro / papelaria", icon: faBookOpen, keywords: ["livro", "livros", "papelaria", "caderno", "cadernos", "material escolar"] },
  { id: "electronics", label: "Celular / eletrônico", icon: faMobileScreen, keywords: ["celular", "smartphone", "eletronico", "eletrônico", "eletronicos", "eletrônicos", "telefone"] },
  { id: "computer", label: "Computador", icon: faLaptop, keywords: ["computador", "notebook", "laptop", "informatica", "informática"] },
  { id: "home", label: "Casa / utilidade", icon: faHouse, keywords: ["casa", "utilidade", "utilidades", "cozinha", "decoracao", "decoração"] },
  { id: "basket", label: "Cesta / kit", icon: faBasketShopping, keywords: ["cesta", "cestas", "kit", "kits", "presente", "presentes"] },
  { id: "sewing", label: "Costura", icon: faScissors, keywords: ["costura", "tecido", "tecidos", "linha", "linhas", "artesanato"] },
  { id: "stationery", label: "Material de escrita", icon: faPencil, keywords: ["caneta", "canetas", "lapis", "lápis", "escrita", "papel"] },
  { id: "tools", label: "Ferramenta", icon: faScrewdriverWrench, keywords: ["ferramenta", "ferramentas", "reparo", "construcao", "construção"] },
  { id: "plant", label: "Planta / jardinagem", icon: faSeedling, keywords: ["planta", "plantas", "jardinagem", "muda", "mudas", "semente"] },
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

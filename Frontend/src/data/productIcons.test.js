import assert from "node:assert/strict";
import test from "node:test";
import {
  buscarIconesProduto,
  encontrarIconeProduto,
  obterIconeProduto,
} from "./productIcons.js";

test("matches a chicken icon from a dish description or partial search", () => {
  assert.equal(encontrarIconeProduto("Espeto de frango")?.id, "chicken");
  assert.equal(encontrarIconeProduto("fran")?.id, "chicken");
});

test("matches accented category names without confusing unrelated products", () => {
  assert.equal(encontrarIconeProduto("café coado")?.id, "coffee");
  assert.equal(encontrarIconeProduto("macarrão"), null);
});

test("filters selectable icons by the typed name", () => {
  assert.deepEqual(buscarIconesProduto("fran").map((icone) => icone.id), ["chicken"]);
  assert.deepEqual(buscarIconesProduto("macarrão"), []);
});

test("keeps drinks and meats as separate product icon categories", () => {
  assert.equal(encontrarIconeProduto("Cerveja")?.id, "beer");
  assert.equal(encontrarIconeProduto("Suco de laranja")?.id, "juice");
  assert.equal(encontrarIconeProduto("Refrigerante")?.id, "soda");
  assert.equal(encontrarIconeProduto("Boi")?.id, "meat");
  assert.equal(encontrarIconeProduto("Carne de porco")?.id, "pork");
  assert.equal(obterIconeProduto("meat").icon.iconName, "cow");
  assert.equal(obterIconeProduto("pork").icon.iconName, "bacon");
});

test("ranks matching product icons for multiword searches", () => {
  assert.equal(buscarIconesProduto("carne de porco")[0]?.id, "pork");
  assert.equal(buscarIconesProduto("cerveja")[0]?.id, "beer");
  assert.equal(buscarIconesProduto("suco de laranja")[0]?.id, "juice");
});

test("supports pet, clothing, button pin, and brooch products", () => {
  assert.equal(encontrarIconeProduto("Pet shop")?.id, "pet");
  assert.equal(encontrarIconeProduto("ração para cachorro")?.id, "pet-food");
  assert.equal(encontrarIconeProduto("camiseta")?.id, "clothing");
  assert.equal(encontrarIconeProduto("bottons")?.id, "button");
  assert.equal(encontrarIconeProduto("broche")?.id, "brooch");
  assert.equal(buscarIconesProduto("botton")[0]?.id, "button");
});

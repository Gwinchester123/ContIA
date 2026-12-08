import assert from "node:assert/strict";
import test from "node:test";
import { buscarIconesProduto, encontrarIconeProduto } from "./productIcons.js";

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

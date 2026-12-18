// Garante que o produto exibido na oferta pós-compra é sempre o cobrado.
// Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ofertaPosCompra } from "../lib/ofertaPosCompra.ts";
import { ROLETA, PAYT_ONECLICK } from "../lib/constants.ts";

const KITS = ROLETA.checkout;
const OBJETOS = PAYT_ONECLICK.objetos;

for (const [variacao, produto] of [["sem ?p", null], ["?p=sache", "sache"], ["?p=pack", "pack"]]) {
  test(`${variacao}: o objeto cobrado é o do kit exibido`, () => {
    const o = ofertaPosCompra(produto, KITS, OBJETOS);
    assert.equal(o.kit, KITS[o.chave]);
    if (o.modo === "1clique") assert.equal(o.objeto, OBJETOS[o.chave]);
    else assert.equal(o.objeto, null);
  });
}

test("sem ?p: mostra o Kit 5 Frascos e cobra o objeto dele", () => {
  const o = ofertaPosCompra(null, KITS, OBJETOS);
  assert.equal(o.kit.nome, "Kit 5 Frascos");
  assert.equal(o.objeto, OBJETOS.carro);
});

test("?p=sache: mostra o Kit 10 Sachês e NUNCA dispara o objeto dos frascos", () => {
  const o = ofertaPosCompra("sache", KITS, OBJETOS);
  assert.equal(o.kit.nome, "Kit 10 Sachês");
  assert.notEqual(o.objeto, OBJETOS.carro);
});

test("caso do relatório: só existe o objeto dos frascos → sachês vão pelo checkout normal", () => {
  const o = ofertaPosCompra("sache", KITS, { carro: "OBJ-FRASCOS", moto: null });
  assert.equal(o.modo, "checkout");
  assert.equal(o.objeto, null);
});

test("quando o objeto dos sachês existir, o 1 clique usa ele", () => {
  const o = ofertaPosCompra("sache", KITS, { carro: "OBJ-FRASCOS", moto: "OBJ-SACHES" });
  assert.equal(o.objeto, "OBJ-SACHES");
});

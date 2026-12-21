// O link "Prefiro comprar o outro kit" recebe _o e _m da URL do upsell.
// Rodar: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { comParamsPayt } from "../lib/paramsPayt.ts";

const CHECKOUT = "https://checkout.payt.com.br/16568b8e0a940230b03b59de97531746?utm_source=rotaA&utm_content=up";

test("acrescenta _o e _m e mantém destino e parâmetros", () => {
  const u = new URL(comParamsPayt(CHECKOUT, "?_o=ABC123&_m=pix"));
  assert.equal(u.origin + u.pathname, "https://checkout.payt.com.br/16568b8e0a940230b03b59de97531746");
  assert.equal(u.searchParams.get("utm_source"), "rotaA");
  assert.equal(u.searchParams.get("utm_content"), "up");
  assert.equal(u.searchParams.get("_o"), "ABC123");
  assert.equal(u.searchParams.get("_m"), "pix");
});

test("sem _o e _m na URL: link igual", () => {
  assert.equal(comParamsPayt(CHECKOUT, ""), CHECKOUT);
  assert.equal(comParamsPayt(CHECKOUT, "?utm_source=x"), CHECKOUT);
});

test("parâmetro vazio não entra", () => {
  const u = new URL(comParamsPayt(CHECKOUT, "?_o=&_m=card"));
  assert.equal(u.searchParams.has("_o"), false);
  assert.equal(u.searchParams.get("_m"), "card");
});

test("só um dos dois: acrescenta só ele", () => {
  const u = new URL(comParamsPayt(CHECKOUT, "?_o=ABC123"));
  assert.equal(u.searchParams.get("_o"), "ABC123");
  assert.equal(u.searchParams.has("_m"), false);
});

test("não duplica o que o link já tem", () => {
  const ja = `${CHECKOUT}&_o=ABC123&_m=pix`;
  assert.equal(comParamsPayt(ja, "?_o=ABC123&_m=pix"), ja);
  const u = new URL(comParamsPayt(`${CHECKOUT}&_o=OUTRO`, "?_o=ABC123&_m=pix"));
  assert.deepEqual(u.searchParams.getAll("_o"), ["OUTRO"]);
  assert.equal(u.searchParams.get("_m"), "pix");
});

test("link relativo volta como veio", () => {
  assert.equal(comParamsPayt("/obrigado", "?_o=ABC123&_m=pix"), "/obrigado");
});

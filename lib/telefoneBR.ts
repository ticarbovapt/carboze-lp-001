// Celular brasileiro: validação e máscara. Roda no navegador (formulário) e no
// servidor (rota /api), então não importa nada de servidor.

// DDDs em uso no Brasil (Anatel).
const DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47,
  48, 49, 51, 53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87,
  88, 89, 91, 92, 93, 94, 95, 96, 97, 98, 99,
]);

/** Só os dígitos de DDD + número, sem o 55 do país e sem o 0 de operadora. */
function digitosLocais(bruto: string) {
  let d = bruto.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  if (d.length > 11 && d.startsWith("0")) d = d.replace(/^0+/, "");
  return d;
}

/**
 * Devolve o celular no formato do banco (55 + DDD + 9 dígitos) ou null se
 * não for um celular válido: DDD existente, 9 dígitos começando com 9 e sem
 * números de mentira como 99999-9999.
 */
export function normalizarCelular(bruto: string): string | null {
  const d = digitosLocais(bruto);
  if (d.length !== 11) return null;
  if (!DDDS.has(Number(d.slice(0, 2)))) return null;
  if (d[2] !== "9") return null;
  if (/^(\d)\1{7}$/.test(d.slice(3))) return null;
  return `55${d}`;
}

/** Máscara enquanto digita: (84) 99999-9999. */
export function mascararCelular(valor: string) {
  const d = digitosLocais(valor).slice(0, 11);
  if (d.length === 0) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** 5584999998888 → (84) 99999-8888 */
export function formatarCelular(t: string) {
  const d = digitosLocais(t);
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return t;
}

/** Nome: 2 a 80 caracteres, sem números. Devolve o nome limpo ou null. */
export function normalizarNome(bruto: string): string | null {
  const n = bruto.replace(/\s+/g, " ").trim();
  if (n.length < 2 || n.length > 80 || /\d/.test(n)) return null;
  return n;
}

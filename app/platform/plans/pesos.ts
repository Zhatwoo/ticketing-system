/** "1,234.5" to 123450. Joins digits instead of multiplying, so no floating-point error. Empty means no price. */
export function toCentavos(pesos: string) {
  if (!pesos.trim()) return null;
  const [whole, cents = ""] = pesos.trim().replaceAll(",", "").split(".");
  return Number(whole + cents.padEnd(2, "0"));
}

/** 123450 to "1234.50" and 99900 to "999", for the text box. */
export const toPesos = (centavos: number | null) => (centavos === null ? "" : (centavos / 100).toFixed(2).replace(/\.00$/, ""));

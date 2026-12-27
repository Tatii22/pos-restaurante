import { money } from "../../shared/utils";

/** Texto y color de una diferencia de caja (contado − esperado). */
export function describirDiferencia(diferencia: number): { texto: string; clase: string } {
  if (diferencia === 0) return { texto: "Cuadra", clase: "text-pos-forest" };
  return diferencia < 0
    ? { texto: `Falta ${money.format(-diferencia)}`, clase: "text-pos-danger" }
    : { texto: `Sobra ${money.format(diferencia)}`, clase: "text-pos-warning" };
}

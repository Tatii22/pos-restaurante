import { normalizeCurrencyInput } from "../../shared/utils";

export type CartItem = { id: number; nombre: string; precio: number; cantidad: number; observacion: string };

/** Id de las líneas que no son productos (p. ej. el valor del domicilio): no cuentan como ítems. */
export const ID_CARGO = 0;

export function contarItems(cart: CartItem[]): number {
  return cart.reduce((n, i) => (i.id === ID_CARGO ? n : n + i.cantidad), 0);
}

export type ViewProduct = {
  id: number;
  nombre: string;
  precio: number;
  agotado: boolean;
  categoria: string;
  stockInicial?: number;
  stockActual?: number;
  stockMinimo?: number;
};

export function cleanText(value: string, maxLen: number): string {
  return value.slice(0, maxLen);
}

export function cleanDigits(value: string, maxLen = 10): string {
  return value.replace(/[^\d]/g, "").slice(0, maxLen);
}

export function handleCurrencyChange(value: string, setValue: (next: string) => void) {
  const result = normalizeCurrencyInput(value, { maxDigits: 9, allowZero: true });
  if (result.value !== null) {
    setValue(result.value || "0");
  }
}

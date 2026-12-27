import type { Producto } from "../../types";

export type TipoVentaProducto = "MENU_DIARIO" | "SIEMPRE_DISPONIBLE";

export type DatosProducto = {
  nombre: string;
  precio: number;
  categoriaId: number;
  tipoVenta: TipoVentaProducto;
  activo: boolean;
  /** Solo aplica al menú del día. */
  contarPorciones: boolean;
};

export const ETIQUETA_TIPO: Record<TipoVentaProducto, string> = {
  MENU_DIARIO: "Menú del día",
  SIEMPRE_DISPONIBLE: "Siempre disponible"
};

export function tipoDe(p: Producto): TipoVentaProducto {
  return p.tipoVenta ?? "SIEMPRE_DISPONIBLE";
}

/** Menú del día sin conteo de porciones (p. ej. sopas). */
export function sinPorciones(p: Producto): boolean {
  return tipoDe(p) === "MENU_DIARIO" && p.contarPorciones === false;
}

export function etiquetaTipo(p: Producto): string {
  return sinPorciones(p) ? "Menú del día · sin porciones" : ETIQUETA_TIPO[tipoDe(p)];
}

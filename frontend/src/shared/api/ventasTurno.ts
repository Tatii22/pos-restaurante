import type { Venta } from "../types";
import { posApi } from "./posApi";

const TAMANO_PAGINA = 200;

/** Todas las ventas del turno (sin repetir, por si entra una venta mientras se cargan las páginas). */
export async function cargarVentasTurno(turnoId: number, tipoVenta?: Venta["tipoVenta"]): Promise<Venta[]> {
  const ventas = new Map<number, Venta>();
  for (let page = 0; ; page++) {
    const pagina = await posApi.getVentas({ turnoId, tipoVenta, page, size: TAMANO_PAGINA });
    pagina.content.forEach((v) => ventas.set(v.id, v));
    if (pagina.content.length === 0 || page + 1 >= (pagina.page?.totalPages ?? 1)) return [...ventas.values()];
  }
}

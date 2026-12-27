import type { Venta } from "../../shared/types";
import { normalizarTexto } from "../../shared/utils";

export type FiltroDomicilio = "EN_PROCESO" | "DESPACHADA" | "SIN_ENTREGAR" | "TODOS";

export const FILTROS_DOMICILIO: { id: FiltroDomicilio; etiqueta: string; vacio: string }[] = [
  { id: "EN_PROCESO", etiqueta: "En proceso", vacio: "No hay domicilios en proceso." },
  { id: "DESPACHADA", etiqueta: "Despachados", vacio: "Aún no se ha despachado ningún domicilio en este turno." },
  { id: "SIN_ENTREGAR", etiqueta: "Cancelados y anulados", vacio: "No hay domicilios cancelados ni anulados." },
  { id: "TODOS", etiqueta: "Todos", vacio: "Aún no hay domicilios en este turno." }
];

export function pasaFiltro(venta: Venta, filtro: FiltroDomicilio): boolean {
  if (filtro === "TODOS") return true;
  if (filtro === "SIN_ENTREGAR") return venta.estado === "CANCELADA" || venta.estado === "ANULADA";
  return venta.estado === filtro;
}

export function coincideDomicilio(venta: Venta, busqueda: string): boolean {
  const termino = normalizarTexto(busqueda).replace(/^#/, "");
  if (!termino) return true;
  return normalizarTexto(
    [venta.numeroEnTurno ?? "", venta.clienteNombre ?? "", venta.telefono ?? "", venta.direccion ?? ""].join(" ")
  ).includes(termino);
}

/** "hace 25 min", "hace 1 h 05 min": cuánto lleva esperando un pedido. */
export function tiempoEspera(fecha: string, ahora: number): string {
  const minutos = Math.max(0, Math.floor((ahora - new Date(fecha).getTime()) / 60_000));
  if (minutos < 1) return "recién pedido";
  if (minutos < 60) return `hace ${minutos} min`;
  return `hace ${Math.floor(minutos / 60)} h ${String(minutos % 60).padStart(2, "0")} min`;
}

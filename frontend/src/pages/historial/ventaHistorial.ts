import type { Venta } from "../../shared/types";
import { ETIQUETA_METODO, metodoPagoVenta, normalizarTexto, type MetodoPago } from "../../shared/utils";

export type FiltroTipo = "ALL" | "LOCAL" | "DOMICILIO" | "PARA_LLEVAR";
export type FiltroEstado = "ALL" | "DESPACHADA" | "ANULADA" | "CANCELADA";
export type FiltroPago = "ALL" | MetodoPago;

export type Filtros = { busqueda: string; tipo: FiltroTipo; estado: FiltroEstado; pago: FiltroPago };

export const SIN_FILTROS: Filtros = { busqueda: "", tipo: "ALL", estado: "ALL", pago: "ALL" };

export const ETIQUETA_ESTADO: Record<Venta["estado"], string> = {
  EN_PROCESO: "En proceso",
  DESPACHADA: "Despachada",
  CANCELADA: "Cancelada",
  ANULADA: "Anulada"
};

export function estadoClass(estado: Venta["estado"]): string {
  if (estado === "DESPACHADA") return "badge-success";
  if (estado === "ANULADA") return "badge-danger";
  if (estado === "CANCELADA") return "badge bg-pos-bg text-pos-text/80";
  return "badge-warning";
}

export function tipoVentaLabel(venta: Venta): string {
  if (venta.tipoVenta === "LOCAL" && venta.paraLlevar) return "Para llevar";
  return venta.tipoVenta === "DOMICILIO" ? "Domicilio" : "Local";
}

/** Una venta anulada o cancelada no suma: su total se muestra tachado. */
export function noSuma(venta: Venta): boolean {
  return venta.estado === "ANULADA" || venta.estado === "CANCELADA";
}

function coincideBusqueda(venta: Venta, busqueda: string): boolean {
  const termino = normalizarTexto(busqueda);
  if (!termino) return true;
  // "#5" busca exactamente el pedido 5; "5" también encuentra el 15 o un teléfono
  if (termino.startsWith("#")) return termino === "#" || String(venta.numeroEnTurno ?? "") === termino.slice(1).trim();
  return normalizarTexto(
    [
      venta.numeroEnTurno ?? "",
      venta.clienteNombre ?? "",
      venta.telefono ?? "",
      venta.usuarioNombre ?? venta.usuario ?? "",
      ETIQUETA_ESTADO[venta.estado],
      ETIQUETA_METODO[metodoPagoVenta(venta)],
      tipoVentaLabel(venta)
    ].join(" ")
  ).includes(termino);
}

function coincideTipo(venta: Venta, tipo: FiltroTipo): boolean {
  if (tipo === "ALL") return true;
  if (tipo === "PARA_LLEVAR") return venta.tipoVenta === "LOCAL" && !!venta.paraLlevar;
  if (tipo === "LOCAL") return venta.tipoVenta === "LOCAL" && !venta.paraLlevar;
  return venta.tipoVenta === "DOMICILIO";
}

/** Aplica todos los filtros menos el de estado, para poder contar cuántas hay de cada estado. */
export function filtrarSinEstado(ventas: Venta[], { busqueda, tipo, pago }: Filtros): Venta[] {
  return ventas.filter(
    (v) => coincideBusqueda(v, busqueda) && coincideTipo(v, tipo) && (pago === "ALL" || metodoPagoVenta(v) === pago)
  );
}

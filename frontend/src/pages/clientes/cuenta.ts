import type { AbonoFiado, Venta } from "../../shared/types";

/** Fecha con año: una deuda puede ser de hace meses. */
export function fechaLarga(iso: string): string {
  const d = new Date(iso);
  const dia = d.toLocaleDateString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric" });
  // Espacio fijo: "p. m." no se parte entre líneas
  const hora = d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" }).replace(/\s/g, "\u00a0");
  return `${dia} ${hora}`;
}

/** Lo abonado a la venta después de fiarla; con abonos no se puede anular. */
export function abonadoDespues(venta: Venta): number {
  return Number(venta.total) - Number(venta.pagoEfectivo ?? 0) - Number(venta.pagoTransferencia ?? 0) - Number(venta.saldoPendiente ?? 0);
}

/** Registro de fiado que se va a anular. */
export type RegistroFiado = { tipo: "venta"; venta: Venta } | { tipo: "abono"; abono: AbonoFiado };

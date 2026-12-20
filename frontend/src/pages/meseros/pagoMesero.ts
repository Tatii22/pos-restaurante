import type { VentaMesero } from "../../shared/types";

export type TipoPagoMesero = "Efectivo" | "Transferencia" | "Mixto";

/** Cómo pagó el cliente la venta del mesero, según los montos aplicados. */
export function tipoPago(venta: Pick<VentaMesero, "pagoEfectivo" | "pagoTransferencia">): TipoPagoMesero {
  const efectivo = Number(venta.pagoEfectivo) > 0;
  const transferencia = Number(venta.pagoTransferencia) > 0;
  if (efectivo && transferencia) return "Mixto";
  return transferencia ? "Transferencia" : "Efectivo";
}

/** "2:35 p. m." */
export function horaVenta(fecha: string): string {
  return new Date(fecha).toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit" });
}

/** Montos a confirmar de un grupo de ventas (para el modal de confirmación). */
export function sumarVentas(ventas: Pick<VentaMesero, "pagoEfectivo" | "pagoTransferencia">[]) {
  return {
    efectivo: ventas.reduce((s, v) => s + Number(v.pagoEfectivo), 0),
    transferencia: ventas.reduce((s, v) => s + Number(v.pagoTransferencia), 0)
  };
}

/** Total pendiente de un mesero (efectivo + transferencia). */
export function totalPendiente(m: { totalEfectivo: number; totalTransferencia: number }): number {
  return Number(m.totalEfectivo) + Number(m.totalTransferencia);
}

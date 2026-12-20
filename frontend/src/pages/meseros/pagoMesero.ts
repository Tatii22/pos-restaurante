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

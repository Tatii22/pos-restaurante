import type { AbonoFiado, Cliente, Venta } from "../../shared/types";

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

/** "hoy", "ayer", "hace 14 días", "hace 3 meses", contando días de calendario. */
export function haceCuanto(iso: string): string {
  const dia = new Date(iso);
  dia.setHours(0, 0, 0, 0);
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const dias = Math.round((hoy.getTime() - dia.getTime()) / 86_400_000);
  if (dias <= 0) return "hoy";
  if (dias === 1) return "ayer";
  if (dias < 60) return `hace ${dias} días`;
  if (dias < 730) return `hace ${Math.floor(dias / 30)} meses`;
  return `hace ${Math.floor(dias / 365)} años`;
}

export type OrdenClientes = "DEUDA" | "ANTIGUEDAD" | "NOMBRE";

const porNombre = (a: Cliente, b: Cliente) => a.nombre.localeCompare(b.nombre, "es");

export function ordenarClientes(clientes: Cliente[], orden: OrdenClientes): Cliente[] {
  return [...clientes].sort((a, b) => {
    if (orden === "DEUDA") return b.deudaTotal - a.deudaTotal || porNombre(a, b);
    // Quien no debe va al final
    if (orden === "ANTIGUEDAD") return (a.deudaDesde ?? "9").localeCompare(b.deudaDesde ?? "9") || porNombre(a, b);
    return porNombre(a, b);
  });
}

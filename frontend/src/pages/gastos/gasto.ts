import type { GastoAdmin, GastoCaja } from "../../shared/types";
import { parseLocalDate } from "../../shared/dateUtils";
import { normalizarTexto } from "../../shared/utils";

export type OrigenGasto = "CAJA" | "ADMIN";

/** Gasto de caja o administrativo con la misma forma, para mostrarlos en una sola lista. */
export type Gasto = {
  id: number;
  origen: OrigenGasto;
  /** Día del gasto (yyyy-MM-dd). */
  dia: string;
  /** Hora local (HH:mm); los administrativos solo guardan el día. */
  hora: string | null;
  descripcion: string;
  /** Solo lo informan los administrativos. */
  tipo: string | null;
  monto: number;
  efectivo: number;
  transferencia: number;
};

/** Los gastos antiguos solo tienen el total: cuentan como efectivo. */
function montos(total: number, efectivo?: number | null, transferencia?: number | null) {
  const ef = Number(efectivo ?? 0);
  const tr = Number(transferencia ?? 0);
  return { monto: total, efectivo: ef <= 0 && tr <= 0 ? total : ef, transferencia: tr };
}

export function desdeCaja(g: GastoCaja): Gasto {
  return {
    id: g.id,
    origen: "CAJA",
    // La fecha llega en hora local sin zona ("2026-12-26T14:35:00"): se lee del texto
    dia: g.fecha.slice(0, 10),
    hora: g.fecha.slice(11, 16) || null,
    descripcion: g.descripcion,
    tipo: null,
    ...montos(Number(g.valor ?? 0), g.montoEfectivo, g.montoTransferencia)
  };
}

export function desdeAdmin(g: GastoAdmin): Gasto {
  return {
    id: g.id,
    origen: "ADMIN",
    dia: g.fecha.slice(0, 10),
    hora: null,
    descripcion: g.descripcion,
    tipo: g.tipoGasto ?? null,
    ...montos(Number(g.monto ?? 0), g.montoEfectivo, g.montoTransferencia)
  };
}

/** Del más reciente al más antiguo. */
export function ordenarGastos(gastos: Gasto[]): Gasto[] {
  const clave = (g: Gasto) => `${g.dia} ${g.hora ?? ""}`;
  return [...gastos].sort((a, b) => clave(b).localeCompare(clave(a)));
}

export function sumarGastos(gastos: Gasto[]) {
  return gastos.reduce(
    (s, g) => ({ monto: s.monto + g.monto, efectivo: s.efectivo + g.efectivo, transferencia: s.transferencia + g.transferencia }),
    { monto: 0, efectivo: 0, transferencia: 0 }
  );
}

export function coincideGasto(gasto: Gasto, busqueda: string): boolean {
  return normalizarTexto(`${gasto.descripcion} ${gasto.tipo ?? ""}`).includes(normalizarTexto(busqueda));
}

/** "sábado, 26 de diciembre" */
export function diaLargo(dia: string): string {
  return parseLocalDate(dia).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });
}

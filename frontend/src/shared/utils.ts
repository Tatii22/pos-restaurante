import type { ApiError, Role, Venta } from "./types";

export const TOKEN_KEY = "pos_token";

// Helper para formatear números con punto como separador de millar (formato colombiano)
function formatNumberWithDots(num: number): string {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

// money.format() compat - mantiene el nombre por compatibilidad
export const money = {
  // Los pesos se muestran sin decimales
  format: (num: number) => `$ ${formatNumberWithDots(Math.round(num))}`
};

/**
 * Rebaja y total de un pedido con descuento, redondeados al peso. Misma regla que el backend
 * (`VentaPagoCalculoService.calcularTotal`): si cambia una, cambia la otra.
 */
export function aplicarDescuento(subtotal: number, porcentaje: number): { rebaja: number; total: number } {
  const base = Math.round(subtotal);
  const rebaja = Math.round((base * porcentaje) / 100);
  return { rebaja, total: base - rebaja };
}

export function parseCurrencyInput(value: string): number {
  const normalized = value.replace(/[^\d]/g, "");
  return Number(normalized || "0");
}

export function formatCurrencyInput(value: string | number): string {
  let parsed: number;
  if (typeof value === "number") {
    parsed = value;
  } else {
    parsed = parseCurrencyInput(value);
  }
  if (parsed === 0) return "";

  return formatNumberWithDots(parsed);
}

export function normalizeCurrencyInput(
  value: string,
  options?: { maxDigits?: number; allowZero?: boolean }
): { value: string | null; error: string } {
  const maxDigits = options?.maxDigits ?? 9;
  const allowZero = options?.allowZero ?? true;
  const compact = value.replace(/\./g, "").replace(/\s/g, "");

  if (!compact) {
    return { value: "", error: "" };
  }
  if (!/^\d+$/.test(compact)) {
    return { value: null, error: "Solo se permiten numeros enteros" };
  }

  const next = compact.slice(0, maxDigits);
  if (!allowZero && Number(next || "0") === 0) {
    return { value: next, error: "El valor debe ser mayor a 0" };
  }

  return { value: next, error: "" };
}

export function getErrorMessages(error: unknown): string[] {
  const api = error as ApiError;
  if (api?.fieldErrors) {
    const all = Object.values(api.fieldErrors)
      .map((m) => (m || "").trim())
      .filter(Boolean);
    if (all.length) return Array.from(new Set(all));
  }
  const fallback = (api?.message || api?.mensaje || "Error inesperado").trim();
  return [fallback];
}

export function getErrorMessage(error: unknown): string {
  return getErrorMessages(error).join(" | ");
}

/** Mensaje de `fieldErrors[field]` del backend, si existe. */
export function getFieldError(error: unknown, field: string): string | undefined {
  return (error as ApiError | null | undefined)?.fieldErrors?.[field] || undefined;
}

/**
 * Mensaje general de un error de formulario sin repetir los `fieldErrors` que ya se
 * muestran bajo cada campo (`shownFields`).
 */
export function getErrorMessageExcept(error: unknown, shownFields: string[]): string {
  const api = error as ApiError | null | undefined;
  const fieldErrors = api?.fieldErrors;
  if (!fieldErrors || Object.keys(fieldErrors).length === 0) return getErrorMessage(error);
  const rest = Object.entries(fieldErrors)
    .filter(([field]) => !shownFields.includes(field))
    .map(([, msg]) => (msg || "").trim())
    .filter(Boolean);
  return rest.length ? Array.from(new Set(rest)).join(" | ") : "Revisa los campos marcados.";
}

export function normalizeRole(roles: string[]): Role {
  const normalized = roles.map((r) => r.replace("ROLE_", ""));
  if (normalized.includes("ADMIN")) return "ADMIN";
  if (normalized.includes("CAJA")) return "CAJA";
  if (normalized.includes("MESERO")) return "MESERO";
  return "DOMI";
}

export function handleCurrencyInput(
  value: string,
  options?: { maxDigits?: number; allowZero?: boolean }
): { cleanValue: string; error: string } {
  const maxDigits = options?.maxDigits ?? 9;
  const allowZero = options?.allowZero ?? true;

  const compact = value.replace(/\./g, "").replace(/\s/g, "");

  if (!compact) {
    return { cleanValue: "", error: "" };
  }

  if (!/^\d+$/.test(compact)) {
    return { cleanValue: compact.replace(/\D/g, ""), error: "Solo se permiten números" };
  }

  const next = compact.slice(0, maxDigits);
  if (!allowZero && Number(next || "0") === 0) {
    return { cleanValue: next, error: "El valor debe ser mayor a 0" };
  }

  return { cleanValue: next, error: "" };
}
/** Número del pedido en el turno, el mismo en historial, domicilios, meseros y comanda. */
export function numeroPedido(venta: { numeroEnTurno?: number | null }): string {
  return venta.numeroEnTurno != null ? String(venta.numeroEnTurno) : "-";
}

type VentaEtiquetas = Pick<Venta, "formaPago" | "condicionPago" | "pagoEfectivo" | "pagoTransferencia" | "tipoVenta" | "canalVenta">;

export type MetodoPago = "EFECTIVO" | "TRANSFERENCIA" | "MIXTO" | "FIADO";

/** Método de pago real de una venta (los montos mandan sobre formaPago en ventas antiguas). */
export function metodoPagoVenta(venta: Pick<VentaEtiquetas, "formaPago" | "condicionPago" | "pagoEfectivo" | "pagoTransferencia">): MetodoPago {
  if (venta.condicionPago === "FIADO" || venta.formaPago === "FIADO") return "FIADO";
  const efectivo = Number(venta.pagoEfectivo ?? 0);
  const transferencia = Number(venta.pagoTransferencia ?? 0);
  if (efectivo > 0 && transferencia > 0) return "MIXTO";
  if (transferencia > 0) return "TRANSFERENCIA";
  if (efectivo > 0) return "EFECTIVO";
  return venta.formaPago;
}

export const ETIQUETA_METODO: Record<MetodoPago, string> = {
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
  MIXTO: "Mixto",
  FIADO: "Fiado"
};

export type CanalVista = "CAJA" | "MESERO" | "DOMICILIO";

/** Por dónde entró la venta: domicilio, mesero o caja. */
export function canalVenta(venta: Pick<VentaEtiquetas, "tipoVenta" | "canalVenta">): CanalVista {
  if (venta.tipoVenta === "DOMICILIO") return "DOMICILIO";
  return venta.canalVenta === "MESERO" ? "MESERO" : "CAJA";
}

export const ETIQUETA_CANAL: Record<CanalVista, string> = {
  CAJA: "Caja",
  MESERO: "Mesero",
  DOMICILIO: "Domicilio"
};

/** Fecha y hora en una línea: 20/12 14:35. */
export function fechaHoraCorta(iso: string): string {
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const hh = String(d.getHours()).padStart(2, "0");
  const mi = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm} ${hh}:${mi}`;
}

/** Dinero con el signo delante: "−$ 20.000". */
export function dineroConSigno(valor: number): string {
  return valor < 0 ? `−${money.format(Math.abs(valor))}` : money.format(valor);
}

/** Número del turno para mostrar (numeroTurno; el id solo si es un turno antiguo sin número). */
export function numeroTurno(turno: { id: number; numeroTurno?: number | null }): string {
  return String(turno.numeroTurno ?? turno.id);
}

const ESCALONES_BILLETES = [5000, 10000, 20000, 50000, 100000];

/**
 * Los 3 montos redondos siguientes por encima de lo pendiente, para cobrar en efectivo
 * con un toque (el "Exacto" va aparte). Para cada escalón (5.000, 10.000, 20.000, 50.000,
 * 100.000) toma su siguiente múltiplo estrictamente mayor y se queda con los 3 menores.
 *
 * Casos:
 *   montosRapidos(35000)  → [40000, 50000, 100000]
 *   montosRapidos(12000)  → [15000, 20000, 50000]
 *   montosRapidos(40000)  → [45000, 50000, 60000]
 *   montosRapidos(48000)  → [50000, 60000, 100000]
 *   montosRapidos(1500)   → [5000, 10000, 20000]
 *   montosRapidos(150000) → [155000, 160000, 200000]
 *   montosRapidos(0)      → []
 */
export function montosRapidos(pendiente: number): number[] {
  if (!(pendiente > 0)) return [];
  const candidatos = ESCALONES_BILLETES.map((paso) => (Math.floor(pendiente / paso) + 1) * paso);
  return Array.from(new Set(candidatos)).sort((a, b) => a - b).slice(0, 3);
}

/**
 * Forma de pago declarada al backend según los montos (el backend detecta el mixto).
 * Solo transferencia → TRANSFERENCIA; solo efectivo → EFECTIVO; mixto → el mayor (empate: EFECTIVO).
 */
export function resolverFormaPago(efectivo: number, transferencia: number): "EFECTIVO" | "TRANSFERENCIA" {
  if (transferencia > 0 && efectivo === 0) return "TRANSFERENCIA";
  if (efectivo > 0 && transferencia === 0) return "EFECTIVO";
  return efectivo >= transferencia ? "EFECTIVO" : "TRANSFERENCIA";
}

/** Minúsculas y sin tildes ni espacios sobrantes, para comparar textos en búsquedas. */
export function normalizarTexto(texto: string): string {
  return texto
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

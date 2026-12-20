/** Clase de badge para el estado de un domicilio. */
export function estadoClass(estado: string): string {
  if (estado === "EN_PROCESO") return "badge-warning";
  if (estado === "DESPACHADA") return "badge-success";
  if (estado === "ANULADA") return "badge-danger";
  if (estado === "FIADO") return "badge-info";
  return "badge-neutral";
}

export function cleanDigits(value: string, maxLen = 10): string {
  return value.replace(/[^\d]/g, "").slice(0, maxLen);
}

export function parseAmount(value: string): number {
  const normalized = value.replace(/[^\d]/g, "");
  return Number(normalized || "0");
}

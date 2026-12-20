import type { Venta } from "../../shared/types";

/** "Mesero: Juan (temporal)" en ventas de mesero; nada en ventas de caja. */
export function EtiquetaMesero({ venta, className = "" }: { venta: Venta; className?: string }) {
  if (venta.canalVenta !== "MESERO") return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-1 text-xs text-pos-muted ${className}`}>
      Mesero: <span className="font-semibold text-pos-text">{venta.usuarioNombre ?? venta.usuario ?? "-"}</span>
      {venta.usuarioTemporal && <span className="badge-neutral">temporal</span>}
    </span>
  );
}

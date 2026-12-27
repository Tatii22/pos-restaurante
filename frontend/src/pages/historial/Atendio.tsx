import type { Venta } from "../../shared/types";

/** Quién registró la venta: la caja o el mesero (con badge si es temporal). */
export function Atendio({ venta }: { venta: Venta }) {
  const nombre = venta.usuarioNombre || venta.usuario || "—";
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      <span>{nombre}</span>
      {venta.canalVenta === "MESERO" && <span className="badge-info">mesero</span>}
      {venta.usuarioTemporal && <span className="badge-neutral">temporal</span>}
    </span>
  );
}

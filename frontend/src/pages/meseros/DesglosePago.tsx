import { money } from "../../shared/utils";
import type { VentaMesero } from "../../shared/types";

/**
 * Efectivo y transferencia de una venta de mesero. La transferencia va resaltada
 * (badge-info) para buscarla en Nequi o en la cuenta del restaurante.
 */
export function DesglosePago({ venta }: { venta: Pick<VentaMesero, "pagoEfectivo" | "pagoTransferencia"> }) {
  const efectivo = Number(venta.pagoEfectivo);
  const transferencia = Number(venta.pagoTransferencia);
  return (
    <span className="flex flex-wrap items-center gap-1">
      {efectivo > 0 && <span className="badge-neutral tabular-nums">Efectivo {money.format(efectivo)}</span>}
      {transferencia > 0 && <span className="badge-info tabular-nums">Transferencia {money.format(transferencia)}</span>}
    </span>
  );
}

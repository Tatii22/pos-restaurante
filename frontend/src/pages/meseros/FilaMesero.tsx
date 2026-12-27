import { Check, ChevronDown } from "lucide-react";
import { money } from "../../shared/utils";
import type { MeseroPendientes } from "../../shared/types";
import { totalPendiente } from "./pagoMesero";

type Props = {
  mesero: MeseroPendientes;
  abierto: boolean;
  idDetalle: string;
  onToggle: () => void;
};

/** Un mesero con lo que debe entregar. Toda la fila despliega sus pedidos, donde se confirman. */
export function FilaMesero({ mesero, abierto, idDetalle, onToggle }: Props) {
  const nombre = (
    <span className="flex min-w-0 items-center gap-2">
      <span className="truncate font-semibold">{mesero.nombre}</span>
      {mesero.temporal && <span className="badge shrink-0 bg-pos-bg text-pos-text/80">Del día</span>}
      {!mesero.activo && <span className="badge shrink-0 bg-pos-bg text-pos-text/80">Desactivado</span>}
    </span>
  );

  if (mesero.cantidadVentas === 0) {
    return (
      <div className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
        {nombre}
        <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-pos-forest">
          <Check size={18} aria-hidden="true" />
          Al día
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-pos-bg active:bg-pos-accentSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pos-forest"
      aria-expanded={abierto}
      aria-controls={idDetalle}
      onClick={onToggle}
    >
      <span className="min-w-0 flex-1">
        {nombre}
        <span className="block text-sm tabular-nums text-pos-text/80">
          {mesero.cantidadVentas === 1 ? "1 pedido" : `${mesero.cantidadVentas} pedidos`}
          <span className="block sm:inline">
            <span className="hidden sm:inline"> · </span>
            <Reparto efectivo={Number(mesero.totalEfectivo)} transferencia={Number(mesero.totalTransferencia)} />
          </span>
        </span>
      </span>
      <span className="shrink-0 text-lg font-bold tabular-nums text-pos-forest">{money.format(totalPendiente(mesero))}</span>
      <ChevronDown size={18} aria-hidden="true" className={`shrink-0 transition-transform ${abierto ? "rotate-180" : ""}`} />
    </button>
  );
}

/** Cómo se reparte el total; con una sola forma de pago no se repite el monto. */
function Reparto({ efectivo, transferencia }: { efectivo: number; transferencia: number }) {
  if (transferencia === 0) return <>Todo en efectivo</>;
  if (efectivo === 0) return <span className="font-semibold text-pos-info">Todo por transferencia</span>;
  return (
    <>
      <span className="whitespace-nowrap">Efectivo {money.format(efectivo)}</span>
      <span className="hidden sm:inline"> · </span>
      <span className="block whitespace-nowrap font-semibold sm:inline text-pos-info">Transferencia {money.format(transferencia)}</span>
    </>
  );
}

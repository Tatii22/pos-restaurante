import { Check, ChevronDown } from "lucide-react";
import { money } from "../../shared/utils";
import type { MeseroPendientes } from "../../shared/types";
import { totalPendiente } from "./pagoMesero";

/** Mismo ancho para "Confirmar todo" y "Al día": en escritorio forman una sola columna. */
const ANCHO_ACCION = "lg:w-32";

type Props = {
  mesero: MeseroPendientes;
  abierto: boolean;
  idDetalle: string;
  onToggle: () => void;
  onConfirmarTodo: () => void;
  cargandoTodo: boolean;
  deshabilitado: boolean;
};

/** Un mesero con lo que debe entregar. En el celular se apila; desde lg es una sola línea. */
export function FilaMesero({ mesero, abierto, idDetalle, onToggle, onConfirmarTodo, cargandoTodo, deshabilitado }: Props) {
  const efectivo = Number(mesero.totalEfectivo);
  const transferencia = Number(mesero.totalTransferencia);
  const alDia = mesero.cantidadVentas === 0;

  const etiquetas = (
    <>
      {mesero.temporal && <span className="badge shrink-0 bg-pos-bg text-pos-text/80">Del día</span>}
      {!mesero.activo && <span className="badge shrink-0 bg-pos-bg text-pos-text/80">Desactivado</span>}
    </>
  );

  if (alDia) {
    return (
      <div className="flex min-h-14 items-center gap-2 px-4 py-2 lg:min-h-[76px]">
        <span className="min-w-0 truncate font-semibold">{mesero.nombre}</span>
        {etiquetas}
        <span className={`badge-success ml-auto shrink-0 justify-center lg:min-h-11 lg:rounded-xl lg:text-sm ${ANCHO_ACCION}`}>
          <Check size={14} aria-hidden="true" />
          Al día
        </span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:gap-6">
      <div className="flex min-w-0 items-start justify-between gap-3 lg:flex-1">
        <div className="min-w-0">
          <p className="flex items-center gap-2">
            <span className="truncate font-semibold">{mesero.nombre}</span>
            {etiquetas}
          </p>
          <p className="text-sm tabular-nums text-pos-text/80">
            {mesero.cantidadVentas === 1 ? "1 venta" : `${mesero.cantidadVentas} ventas`} por confirmar
          </p>
        </div>
        <p className="shrink-0 text-lg font-bold tabular-nums text-pos-forest lg:hidden">{money.format(totalPendiente(mesero))}</p>
      </div>

      <dl className="grid grid-cols-2 gap-2 text-sm lg:w-[260px] lg:shrink-0 lg:text-right">
        <Monto etiqueta="Efectivo" valor={efectivo} />
        <Monto etiqueta="Transferencia" valor={transferencia} info />
      </dl>

      <p className="hidden w-28 shrink-0 text-right text-lg font-bold tabular-nums text-pos-forest lg:block">
        {money.format(totalPendiente(mesero))}
      </p>

      <div className="grid grid-cols-2 gap-2 lg:flex lg:shrink-0">
        <button
          type="button"
          className="btn-ghost min-h-11 whitespace-nowrap px-3"
          aria-expanded={abierto}
          aria-controls={idDetalle}
          aria-label={`${abierto ? "Ocultar" : "Ver"} ventas de ${mesero.nombre}`}
          onClick={onToggle}
        >
          {abierto ? "Ocultar" : "Ver ventas"}
          <ChevronDown size={18} aria-hidden="true" className={`transition-transform ${abierto ? "rotate-180" : ""}`} />
        </button>
        <button
          type="button"
          className={`btn-soft min-h-11 whitespace-nowrap px-3 ${ANCHO_ACCION}`}
          onClick={onConfirmarTodo}
          disabled={deshabilitado}
          aria-label={`Confirmar todo de ${mesero.nombre}`}
        >
          {cargandoTodo ? "Cargando…" : "Confirmar todo"}
        </button>
      </div>
    </div>
  );
}

function Monto({ etiqueta, valor, info = false }: { etiqueta: string; valor: number; info?: boolean }) {
  return (
    <div className="rounded-lg bg-pos-bg px-3 py-2 lg:bg-transparent lg:p-0">
      <dt className="text-xs text-pos-text/80">{etiqueta}</dt>
      <dd className={`font-semibold tabular-nums ${valor === 0 ? "font-normal text-pos-text/80" : info ? "text-pos-info" : ""}`}>
        {money.format(valor)}
      </dd>
    </div>
  );
}

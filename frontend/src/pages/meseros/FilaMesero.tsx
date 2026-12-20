import { ChevronDown } from "lucide-react";
import { money } from "../../shared/utils";
import type { MeseroPendientes } from "../../shared/types";
import { totalPendiente } from "./pagoMesero";

/** Columnas compartidas por el encabezado de la tabla y las filas (desde md). */
export const COLUMNAS_MESEROS = "md:grid md:grid-cols-[1.5rem_minmax(0,1fr)_5rem_7.5rem_8.5rem] md:items-center md:gap-3";

type Props = {
  mesero: MeseroPendientes;
  abierto: boolean;
  idDetalle: string;
  onToggle: () => void;
  onConfirmarTodo: () => void;
  cargandoTodo: boolean;
  deshabilitado: boolean;
};

function Nombre({ mesero }: { mesero: MeseroPendientes }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="truncate font-semibold text-pos-text">{mesero.nombre}</span>
      {mesero.temporal && <span className="badge-neutral shrink-0">temporal</span>}
      {!mesero.activo && <span className="sr-only">(desactivado)</span>}
    </span>
  );
}

/**
 * Una fila por mesero, siempre de la misma altura. En escritorio es una fila de tabla;
 * en móvil, nombre/cantidad/total arriba y el desglose en una segunda línea pequeña.
 */
export function FilaMesero({ mesero, abierto, idDetalle, onToggle, onConfirmarTodo, cargandoTodo, deshabilitado }: Props) {
  const efectivo = Number(mesero.totalEfectivo);
  const transferencia = Number(mesero.totalTransferencia);
  const alDia = mesero.cantidadVentas === 0;
  const ventas = mesero.cantidadVentas === 1 ? "1 venta" : `${mesero.cantidadVentas} ventas`;

  return (
    <div className={`relative flex items-center ${abierto ? "bg-pos-accentSoft/40" : ""}`}>
      <button
        type="button"
        className="h-[84px] min-w-0 flex-1 px-3 text-left hover:bg-pos-bg focus-visible:bg-pos-bg md:h-14 md:pr-2"
        aria-expanded={abierto}
        aria-controls={idDetalle}
        onClick={onToggle}
        disabled={alDia}
      >
        {/* Escritorio */}
        <span className={`hidden ${COLUMNAS_MESEROS}`}>
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={`text-pos-muted transition-transform ${abierto ? "rotate-180" : ""} ${alDia ? "invisible" : ""}`}
          />
          <Nombre mesero={mesero} />
          <span className="text-right tabular-nums">{mesero.cantidadVentas}</span>
          <span className="text-right tabular-nums">{money.format(efectivo)}</span>
          <span className={`text-right tabular-nums ${transferencia > 0 ? "font-semibold text-pos-info" : ""}`}>
            {money.format(transferencia)}
          </span>
        </span>

        {/* Móvil */}
        <span className="flex h-full flex-col justify-start gap-1 pt-3 md:hidden">
          <span className="flex items-center gap-2">
            <ChevronDown
              size={18}
              aria-hidden="true"
              className={`shrink-0 text-pos-muted transition-transform ${abierto ? "rotate-180" : ""} ${alDia ? "invisible" : ""}`}
            />
            <Nombre mesero={mesero} />
            <span className="ml-auto shrink-0 whitespace-nowrap text-sm tabular-nums">
              <span className="text-pos-muted">{ventas} · </span>
              <span className="font-semibold">{money.format(totalPendiente(mesero))}</span>
            </span>
          </span>
          <span className="truncate pl-[26px] pr-[136px] text-xs tabular-nums text-pos-muted">
            Ef. {money.format(efectivo)}
            {" · "}
            <span className={transferencia > 0 ? "font-semibold text-pos-info" : ""}>Tr. {money.format(transferencia)}</span>
          </span>
        </span>
      </button>

      <div className="absolute bottom-2 right-3 md:static md:w-[9.5rem] md:pr-3 md:text-right">
        {!alDia && (
          <button
            type="button"
            className="btn-soft min-h-[44px] whitespace-nowrap px-3 text-sm md:min-h-[36px]"
            onClick={onConfirmarTodo}
            disabled={deshabilitado}
            aria-label={`Confirmar todo de ${mesero.nombre}`}
          >
            {cargandoTodo ? "Cargando…" : "Confirmar todo"}
          </button>
        )}
      </div>
    </div>
  );
}

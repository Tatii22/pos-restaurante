import { useState } from "react";
import type { MeseroPendientes } from "../../shared/types";
import { DetalleMesero } from "./DetalleMesero";
import { COLUMNAS_MESEROS, FilaMesero } from "./FilaMesero";
import type { ConfirmacionPendiente } from "./ModalConfirmarEntrega";
import { totalPendiente } from "./pagoMesero";

type Props = {
  meseros: MeseroPendientes[];
  deshabilitado: boolean;
  /** Mesero cuyo "Confirmar todo" está cargando sus ventas. */
  cargandoTodoDe: number | null;
  onConfirmarTodo: (mesero: MeseroPendientes) => void;
  onConfirmar: (c: ConfirmacionPendiente) => void;
};

/**
 * Una fila por mesero, ordenadas por total pendiente (mayor primero). Los meseros al día
 * se ocultan salvo que se active el toggle. Al tocar una fila se despliega su detalle
 * (solo uno abierto a la vez); el refresco de 30 s no lo cierra.
 */
export function TablaMeseros({ meseros, deshabilitado, cargandoTodoDe, onConfirmarTodo, onConfirmar }: Props) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const [mostrarAlDia, setMostrarAlDia] = useState(false);

  const alDia = meseros.filter((m) => m.cantidadVentas === 0).length;
  const visibles = meseros
    .filter((m) => mostrarAlDia || m.cantidadVentas > 0)
    .sort((a, b) => totalPendiente(b) - totalPendiente(a) || a.nombre.localeCompare(b.nombre, "es"));

  return (
    <section className="card overflow-hidden p-0" aria-labelledby="titulo-tabla-meseros">
      <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <h2 id="titulo-tabla-meseros" className="text-lg font-semibold text-pos-forest">
          Por mesero
        </h2>
        {alDia > 0 && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm text-pos-muted">
            <input
              type="checkbox"
              className="h-5 w-5 accent-pos-accent"
              checked={mostrarAlDia}
              onChange={(e) => setMostrarAlDia(e.target.checked)}
            />
            Mostrar meseros al día ({alDia})
          </label>
        )}
      </header>

      {visibles.length > 0 && (
        <>
          <div
            className={`hidden border-t border-pos-border px-3 py-2 text-xs uppercase tracking-wide text-pos-muted md:flex md:items-center`}
            aria-hidden="true"
          >
            <span className={`flex-1 pr-2 ${COLUMNAS_MESEROS}`}>
              <span />
              <span>Mesero</span>
              <span className="text-right">Ventas</span>
              <span className="text-right">Efectivo</span>
              <span className="text-right">Transferencia</span>
            </span>
            <span className="w-[9.5rem]" />
          </div>

          <ul className="divide-y divide-pos-border border-t border-pos-border">
            {visibles.map((m) => {
              const estaAbierto = abierto === m.usuarioId && m.cantidadVentas > 0;
              const idDetalle = `detalle-mesero-${m.usuarioId}`;
              return (
                <li key={m.usuarioId}>
                  <FilaMesero
                    mesero={m}
                    abierto={estaAbierto}
                    idDetalle={idDetalle}
                    onToggle={() => setAbierto(estaAbierto ? null : m.usuarioId)}
                    onConfirmarTodo={() => onConfirmarTodo(m)}
                    cargandoTodo={cargandoTodoDe === m.usuarioId}
                    deshabilitado={deshabilitado}
                  />
                  {estaAbierto && (
                    <DetalleMesero id={idDetalle} mesero={m} deshabilitado={deshabilitado} onConfirmar={onConfirmar} />
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}

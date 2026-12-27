import { useState } from "react";
import { EmptyState } from "../../shared/EstadosVista";
import type { FiltroPagoMesero, MeseroPendientes } from "../../shared/types";
import { normalizarTexto } from "../../shared/utils";
import { Buscador } from "../../shared/Buscador";
import { DetalleMesero } from "./DetalleMesero";
import { FilaMesero } from "./FilaMesero";
import type { ConfirmacionPendiente } from "./ModalConfirmarEntrega";
import { totalPendiente } from "./pagoMesero";

type Props = {
  meseros: MeseroPendientes[];
  deshabilitado: boolean;
  /** Mesero cuyo "Confirmar todo" está cargando sus ventas. */
  cargandoTodoDe: number | null;
  onConfirmarTodo: (mesero: MeseroPendientes, tipo: FiltroPagoMesero) => void;
  onConfirmar: (c: ConfirmacionPendiente) => void;
};

/**
 * Una fila por mesero, ordenadas por total pendiente (mayor primero). Los meseros al día
 * se ocultan salvo que se active el interruptor. Tocar la fila despliega sus pedidos
 * (solo uno abierto a la vez); el refresco de 30 s no lo cierra.
 */
export function TablaMeseros({ meseros, deshabilitado, cargandoTodoDe, onConfirmarTodo, onConfirmar }: Props) {
  const [abierto, setAbierto] = useState<number | null>(null);
  const [mostrarAlDia, setMostrarAlDia] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const buscado = normalizarTexto(busqueda);

  const alDia = meseros.filter((m) => m.cantidadVentas === 0).length;
  const visibles = meseros
    // Al buscar se incluyen los que están al día: así se ve que ese mesero no debe nada
    .filter((m) => (buscado ? normalizarTexto(m.nombre).includes(buscado) : mostrarAlDia || m.cantidadVentas > 0))
    .sort((a, b) => totalPendiente(b) - totalPendiente(a) || a.nombre.localeCompare(b.nombre, "es"));

  return (
    <section className="card overflow-clip p-0" aria-labelledby="titulo-tabla-meseros">
      <header className="flex flex-col gap-2 px-4 py-3 md:flex-row md:items-center md:gap-4">
        <h2 id="titulo-tabla-meseros" className="shrink-0 text-lg font-semibold text-pos-forest">
          Entregas por mesero
        </h2>
        <Buscador etiqueta="Buscar mesero por nombre" placeholder="Buscar por nombre…" valor={busqueda} onCambiar={setBusqueda} className="md:flex-1" />
        {alDia > 0 && (
          // Al buscar no aplica: la búsqueda ya incluye a los que están al día
          <button
            type="button"
            role="switch"
            aria-checked={mostrarAlDia}
            className="group flex min-h-11 shrink-0 items-center justify-between gap-3 rounded-xl px-1 text-sm text-pos-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => setMostrarAlDia((v) => !v)}
            disabled={!!buscado}
          >
            Mostrar los que están al día ({alDia})
            <span
              aria-hidden="true"
              className="flex h-6 w-11 shrink-0 items-center rounded-full bg-pos-text/50 p-0.5 transition-colors group-aria-checked:bg-pos-forest"
            >
              <span className="h-5 w-5 rounded-full bg-white shadow-sm transition-transform group-aria-checked:translate-x-5" />
            </span>
          </button>
        )}
      </header>

      {buscado && visibles.length === 0 && (
        <EmptyState message={`Ningún mesero se llama “${busqueda.trim()}”.`} className="border-t border-pos-border" />
      )}

      {visibles.length > 0 && (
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
                />
                {estaAbierto && (
                  <DetalleMesero
                    id={idDetalle}
                    mesero={m}
                    deshabilitado={deshabilitado}
                    cargandoTodo={cargandoTodoDe === m.usuarioId}
                    onConfirmar={onConfirmar}
                    onConfirmarTodo={(tipo) => onConfirmarTodo(m, tipo)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

import { money } from "../../shared/utils";
import type { MeseroPendientes } from "../../shared/types";
import { DesglosePago } from "./DesglosePago";
import { horaVenta } from "./pagoMesero";

type Props = {
  mesero: MeseroPendientes;
  seleccionadas: Set<number>;
  onToggle: (ventaId: number) => void;
  onToggleTodas: (marcar: boolean) => void;
  onConfirmarSeleccionadas: () => void;
  onConfirmarTodo: () => void;
  deshabilitado: boolean;
};

/** Pendientes de un mesero: totales a recibir/verificar y la lista de ventas con checkbox. */
export function TarjetaMesero({
  mesero,
  seleccionadas,
  onToggle,
  onToggleTodas,
  onConfirmarSeleccionadas,
  onConfirmarTodo,
  deshabilitado
}: Props) {
  const cantidadSeleccionadas = mesero.ventas.filter((v) => seleccionadas.has(v.id)).length;
  const todasMarcadas = cantidadSeleccionadas === mesero.ventas.length;
  const totalMesero = Number(mesero.totalEfectivo) + Number(mesero.totalTransferencia);
  const idTitulo = `mesero-${mesero.usuario}`;

  return (
    <section className="card p-4 md:p-6" aria-labelledby={idTitulo}>
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id={idTitulo} className="flex items-center gap-2 text-lg font-semibold text-pos-forest">
          {mesero.nombre}
          {mesero.temporal && <span className="badge-neutral">temporal</span>}
        </h2>
        <span className="badge-warning">
          {mesero.cantidadVentas} {mesero.cantidadVentas === 1 ? "venta por confirmar" : "ventas por confirmar"}
        </span>
      </header>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-pos-bg p-3">
          <p className="text-xs text-pos-muted">Efectivo a recibir</p>
          <p className="text-xl font-semibold tabular-nums text-pos-forest">{money.format(mesero.totalEfectivo)}</p>
        </div>
        <div className="rounded-xl bg-pos-infoSoft p-3">
          <p className="text-xs text-pos-info">Transferencias a verificar</p>
          <p className="text-xl font-semibold tabular-nums text-pos-info">{money.format(mesero.totalTransferencia)}</p>
        </div>
      </div>

      <label className="mt-4 flex min-h-[44px] cursor-pointer items-center gap-3 border-b border-pos-border text-sm font-semibold">
        <input
          type="checkbox"
          className="h-5 w-5 accent-pos-accent"
          checked={todasMarcadas}
          onChange={(e) => onToggleTodas(e.target.checked)}
          disabled={deshabilitado}
        />
        Seleccionar todas
      </label>

      <ul className="divide-y divide-pos-border">
        {mesero.ventas.map((venta) => (
          <li key={venta.id}>
            <label className="flex min-h-[44px] cursor-pointer items-center gap-3 py-2">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 accent-pos-accent"
                checked={seleccionadas.has(venta.id)}
                onChange={() => onToggle(venta.id)}
                disabled={deshabilitado}
                aria-label={`Venta #${venta.id} de ${money.format(venta.total)}`}
              />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <span className="text-sm">
                    <span className="font-semibold">#{venta.id}</span>{" "}
                    <span className="text-pos-muted">{horaVenta(venta.fecha)}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{money.format(venta.total)}</span>
                </span>
                <span className="mt-1 block">
                  <DesglosePago venta={venta} />
                </span>
              </span>
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <button
          className="btn-soft min-h-[44px]"
          onClick={onConfirmarSeleccionadas}
          disabled={deshabilitado || cantidadSeleccionadas === 0}
        >
          Confirmar seleccionadas{cantidadSeleccionadas > 0 ? ` (${cantidadSeleccionadas})` : ""}
        </button>
        <button className="btn-primary min-h-[44px]" onClick={onConfirmarTodo} disabled={deshabilitado}>
          Confirmar todo de {mesero.nombre} ({money.format(totalMesero)})
        </button>
      </div>
    </section>
  );
}

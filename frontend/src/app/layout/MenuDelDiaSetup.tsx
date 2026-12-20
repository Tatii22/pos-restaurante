import type { UseQueryResult } from "@tanstack/react-query";
import { ErrorState, FieldError, LoadingState } from "../../shared/EstadosVista";
import type { InventarioDiario, Producto } from "../../shared/types";
import { getErrorMessageExcept, getFieldError, money } from "../../shared/utils";
import type { ArranqueCajaState } from "./useArranqueCaja";

type Props = {
  arranque: ArranqueCajaState;
  inventarioQ: UseQueryResult<InventarioDiario[]>;
  productosQ: UseQueryResult<Producto[]>;
  onFinalizar: () => void;
};

/** Bloqueo de inicio de jornada: armar el menú del día con su stock inicial. */
export function MenuDelDiaSetup({ arranque, inventarioQ, productosQ, onFinalizar }: Props) {
  const { productoId, setProductoId, stockInicial, setStockInicial, addMenuItemM, productosDisponiblesMenu } = arranque;

  return (
    <div className="grid min-h-[70vh] place-items-center">
      <div className="card w-full max-w-3xl p-6">
        <p className="text-xs uppercase tracking-wide text-pos-muted">Inicio de jornada</p>
        <h2 className="mt-2 text-2xl font-bold">Configura el menu del dia</h2>
        <p className="mt-2 text-sm text-pos-muted">
          Agrega los platos de menu diario con su cantidad inicial. Luego se habilitan las opciones de caja.
        </p>

        <div className="mt-4 grid gap-2 md:grid-cols-[1fr_160px_140px] md:items-start">
          <div>
          <select
            className="input"
            aria-label="Producto del menú"
            aria-describedby="layout-producto-error"
            disabled={productosQ.isLoading}
            value={productoId}
            onChange={(e) => setProductoId(e.target.value ? Number(e.target.value) : "")}
          >
            <option value="">Selecciona producto...</option>
            {productosDisponiblesMenu.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre} - {money.format(Number(p.precio))}
              </option>
            ))}
          </select>
          <FieldError id="layout-producto-error" message={getFieldError(addMenuItemM.error, "productoId")} />
          </div>
          <div>
          <input
            className="input"
            inputMode="numeric"
            aria-label="Cantidad inicial"
            aria-describedby="layout-stock-error"
            value={stockInicial}
            onChange={(e) => setStockInicial(e.target.value)}
            placeholder="Cantidad"
          />
          <FieldError id="layout-stock-error" message={getFieldError(addMenuItemM.error, "stockInicial")} />
          </div>
          <button
            className="btn-primary"
            onClick={() => addMenuItemM.mutate()}
            disabled={!productoId || Number(stockInicial) <= 0 || addMenuItemM.isPending}
          >
            {addMenuItemM.isPending ? "Guardando…" : "Agregar"}
          </button>
        </div>

        {productosQ.isLoading && <LoadingState label="Cargando productos…" rows={2} className="mt-2" />}
        {!productosQ.isLoading && productosDisponiblesMenu.length === 0 && (
          <p className="mt-2 text-sm text-pos-muted">
            No hay mas productos activos para agregar al menu de hoy.
          </p>
        )}

        <div className="mt-4 grid gap-2 md:grid-cols-2">
          {(inventarioQ.data || []).map((i) => (
            <div key={i.id} className="rounded-xl border border-pos-border bg-pos-card p-3">
              <p className="font-semibold">{i.producto}</p>
              <p className="text-sm text-pos-muted">Inicial: {i.stockInicial}</p>
              <p className="text-sm text-pos-muted">Disponible: {i.stockActual}</p>
            </div>
          ))}
        </div>

        {(addMenuItemM.isError || inventarioQ.isError || productosQ.isError) && (
          <ErrorState
            className="mt-3"
            message={getErrorMessageExcept(addMenuItemM.error || inventarioQ.error || productosQ.error, ["productoId", "stockInicial"])}
          />
        )}

        <div className="mt-4 flex justify-end">
          <button
            className="btn-primary"
            disabled={(inventarioQ.data?.length || 0) === 0}
            onClick={onFinalizar}
          >
            Finalizar menu del dia
          </button>
        </div>
      </div>
    </div>
  );
}

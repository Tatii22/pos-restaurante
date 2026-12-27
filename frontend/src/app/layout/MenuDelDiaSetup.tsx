import type { UseQueryResult } from "@tanstack/react-query";
import { Plus, Utensils } from "lucide-react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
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
  const platos = inventarioQ.data ?? [];
  const guardando = addMenuItemM.isPending;
  const elegido = productosDisponiblesMenu.find((p) => p.id === productoId);
  // Sopas y demás platos sin conteo: solo se eligen
  const sinPorciones = elegido?.contarPorciones === false;
  const completo = !!productoId && (sinPorciones || Number(stockInicial) > 0);
  const grupos = agruparPorCategoria(productosDisponiblesMenu);
  const sinMasPlatos = productosQ.isSuccess && productosDisponiblesMenu.length === 0;
  const errorCarga = inventarioQ.error || productosQ.error;

  return (
    <div className="grid min-h-[70vh] place-items-center">
      <div className="card w-full max-w-xl animate-entrar p-5 sm:p-6">
        <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-xl bg-pos-accentSoft text-pos-forest">
          <Utensils size={24} />
        </span>
        <h1 className="mt-4 text-2xl font-semibold text-pos-forest">Arma el menú del día</h1>
        <p className="mt-1 text-sm text-pos-text/80">
          Agrega los platos de hoy y cuántas porciones hay de cada uno. La sopa solo se elige, sin cantidad.
        </p>

        {sinMasPlatos ? (
          <p className="mt-5 rounded-xl bg-pos-bg p-3 text-sm">
            {platos.length > 0
              ? "Ya agregaste todos los platos del menú diario."
              : "No hay platos de menú diario activos. Pídele al administrador que los cree en Productos."}
          </p>
        ) : (
          <form
            className="mt-5 grid gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_auto] sm:items-start"
            onSubmit={(e) => {
              e.preventDefault();
              if (completo && !guardando) addMenuItemM.mutate();
            }}
          >
            <div>
              <label className="label" htmlFor="layout-producto">
                Plato
              </label>
              <select
                id="layout-producto"
                className="input min-h-11"
                aria-describedby="layout-producto-error"
                disabled={productosQ.isLoading}
                value={productoId}
                onChange={(e) => setProductoId(e.target.value ? Number(e.target.value) : "")}
              >
                <option value="">{productosQ.isLoading ? "Cargando platos…" : "Elige un plato"}</option>
                {grupos.map(([categoria, productos]) => (
                  <optgroup key={categoria} label={categoria}>
                    {productos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nombre} · {money.format(Number(p.precio))}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <FieldError id="layout-producto-error" message={getFieldError(addMenuItemM.error, "productoId")} />
            </div>
            {sinPorciones ? (
              <div>
                <p className="label">Porciones</p>
                <p className="flex min-h-11 items-center text-sm text-pos-text/80">No se cuentan</p>
              </div>
            ) : (
            <div>
              <label className="label" htmlFor="layout-stock">
                Porciones
              </label>
              <input
                id="layout-stock"
                className="input min-h-11 tabular-nums"
                inputMode="numeric"
                autoComplete="off"
                aria-describedby="layout-stock-error"
                value={stockInicial}
                onChange={(e) => setStockInicial(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
              <FieldError id="layout-stock-error" message={getFieldError(addMenuItemM.error, "stockInicial")} />
            </div>
            )}
            {/* mt-6: a la altura de los campos, no de sus etiquetas */}
            <button type="submit" className="btn-soft min-h-11 text-pos-forest sm:mt-6" aria-busy={guardando} disabled={!completo || guardando}>
              <Plus size={18} aria-hidden="true" />
              {guardando ? "Agregando…" : "Agregar"}
            </button>
          </form>
        )}

        {addMenuItemM.isError && (
          <ErrorState className="mt-3" message={getErrorMessageExcept(addMenuItemM.error, ["productoId", "stockInicial"])} />
        )}
        {!!errorCarga && (
          <div className="mt-3 space-y-2">
            <ErrorState error={errorCarga} />
            <button
              type="button"
              className="btn-ghost min-h-11 w-full"
              onClick={() => {
                if (inventarioQ.isError) inventarioQ.refetch();
                if (productosQ.isError) productosQ.refetch();
              }}
            >
              Reintentar
            </button>
          </div>
        )}

        {platos.length > 0 && (
          <section className="mt-5" aria-labelledby="titulo-platos-hoy">
            <h2 id="titulo-platos-hoy" className="text-sm font-semibold">
              Platos de hoy ({platos.length})
            </h2>
            <ul className="mt-1 divide-y divide-pos-border border-y border-pos-border text-sm">
              {platos.map((i) => (
                <li key={i.id} className="flex animate-entrar items-baseline justify-between gap-3 py-2.5">
                  <span className="min-w-0 break-words font-medium">{i.producto}</span>
                  <span className="shrink-0 tabular-nums text-pos-text/80">
                    {i.contarPorciones === false ? "Sin contar porciones" : `${i.stockActual} ${i.stockActual === 1 ? "porción" : "porciones"}`}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {arranque.marcarListoM.isError && <ErrorState className="mt-3" error={arranque.marcarListoM.error} />}
        <button
          type="button"
          className="btn-primary mt-5 min-h-12 w-full text-base"
          aria-busy={arranque.marcarListoM.isPending}
          disabled={platos.length === 0 || arranque.marcarListoM.isPending}
          onClick={onFinalizar}
        >
          {arranque.marcarListoM.isPending ? "Abriendo ventas…" : "Empezar a vender"}
        </button>
        {platos.length === 0 && !sinMasPlatos && (
          <p className="mt-2 text-center text-xs text-pos-text/80">Agrega al menos un plato para continuar.</p>
        )}
      </div>
    </div>
  );
}

/** Platos agrupados por categoría (Almuerzos, Sopas…) para elegirlos más rápido. */
function agruparPorCategoria(productos: Producto[]): [string, Producto[]][] {
  const grupos = new Map<string, Producto[]>();
  for (const p of productos) {
    const categoria = p.categoriaNombre || "Sin categoría";
    grupos.set(categoria, [...(grupos.get(categoria) ?? []), p]);
  }
  return [...grupos.entries()].sort(([a], [b]) => a.localeCompare(b, "es"));
}

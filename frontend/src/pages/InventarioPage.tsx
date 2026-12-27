import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CircleCheck, PackageOpen } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { EmptyState, ErrorConReintento, LoadingState } from "../shared/EstadosVista";
import { FiltroChips } from "../shared/FiltroChips";
import type { InventarioDiario } from "../types";

type Estado = "AGOTADO" | "BAJO" | "DISPONIBLE";

const ESTADOS: Record<Estado, { etiqueta: string; badge: string; barra: string }> = {
  AGOTADO: { etiqueta: "Agotado", badge: "badge-danger", barra: "bg-pos-danger" },
  BAJO: { etiqueta: "Se acaba", badge: "badge-warning", barra: "bg-pos-warning" },
  DISPONIBLE: { etiqueta: "Disponible", badge: "badge-success", barra: "bg-pos-forest" }
};

function estadoDe(i: InventarioDiario): Estado {
  if (i.agotado || i.stockActual <= 0) return "AGOTADO";
  return i.stockActual <= i.stockMinimo ? "BAJO" : "DISPONIBLE";
}

/** Inventario del menú del día, solo lectura para el admin (la caja lo crea y reabastece). */
export function InventarioPage() {
  const inventarioQ = useQuery({ queryKey: ["inventario-admin"], queryFn: () => posApi.getInventarioDiario() });
  const [filtro, setFiltro] = useState<Estado | "TODOS">("TODOS");
  // Lo que se acaba, primero
  const items = [...(inventarioQ.data ?? [])].sort((a, b) => a.stockActual - b.stockActual || a.producto.localeCompare(b.producto, "es"));
  const visibles = items.filter((i) => filtro === "TODOS" || estadoDe(i) === filtro);
  const cuenta = (e: Estado) => items.filter((i) => estadoDe(i) === e).length;

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Inventario del día</h1>
        <p className="text-sm text-pos-text/80">Lo que queda del menú de hoy. La caja lo carga al abrir turno y lo reabastece.</p>
      </header>

      {inventarioQ.isLoading && <LoadingState label="Cargando inventario…" rows={5} />}
      {inventarioQ.isError && <ErrorConReintento error={inventarioQ.error} onReintentar={() => inventarioQ.refetch()} cargando={inventarioQ.isFetching} />}
      {inventarioQ.isSuccess && items.length === 0 && (
        <div className="card">
          <EmptyState icon={PackageOpen} message="Hoy todavía no hay menú del día. Se crea cuando la caja abre turno." />
        </div>
      )}

      {items.length > 0 && (
        <>
          <FiltroChips<Estado | "TODOS">
            etiqueta="Filtrar inventario"
            opciones={[
              { id: "TODOS", etiqueta: "Todos", cantidad: items.length },
              { id: "AGOTADO", etiqueta: "Agotados", cantidad: cuenta("AGOTADO") },
              { id: "BAJO", etiqueta: "Se acaban", cantidad: cuenta("BAJO") }
            ]}
            valor={filtro}
            onCambiar={setFiltro}
          />
          {visibles.length === 0 ? (
            <div className="card">
              <EmptyState icon={CircleCheck} message={filtro === "AGOTADO" ? "No hay nada agotado." : "Nada está por acabarse."} />
            </div>
          ) : (
            <ul className="card divide-y divide-pos-border overflow-hidden">
              {visibles.map((i) => {
                const { etiqueta, badge, barra } = ESTADOS[estadoDe(i)];
                const nivel = i.stockInicial > 0 ? Math.min(1, Math.max(0, i.stockActual / i.stockInicial)) : 0;
                return (
                  <li key={i.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_12rem_7rem]">
                    <div className="min-w-0">
                      <p className="break-words font-semibold">{i.producto}</p>
                      <p className="text-sm tabular-nums text-pos-text/80">Se cargaron {i.stockInicial} · avisa con {i.stockMinimo}</p>
                    </div>
                    <div className="order-last col-span-2 sm:order-none sm:col-span-1">
                      <p className="mb-1 text-sm tabular-nums">
                        <span className="text-lg font-bold">{i.stockActual}</span> {i.stockActual === 1 ? "queda" : "quedan"}
                      </p>
                      <div aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-pos-bg">
                        <div className={`h-full origin-left rounded-full transition-transform ${barra}`} style={{ transform: `scaleX(${nivel})` }} />
                      </div>
                    </div>
                    <span className={`${badge} justify-self-end`}>{etiqueta}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

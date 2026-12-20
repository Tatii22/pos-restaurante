import { X } from "lucide-react";
import { flushSync } from "react-dom";
import { EmptyState, ErrorState } from "../../shared/EstadosVista";
import type { AlertasStockState } from "./useAlertasStock";

/** Panel flotante con los productos del menú en stock mínimo y reabastecimiento rápido. */
export function AlertasStockPanel({ alertas }: { alertas: AlertasStockState }) {
  const {
    setShowAlerts,
    setDismissedAlerts,
    restockQtyByAlert,
    setRestockQtyByAlert,
    restockM,
    hideAlertNow,
    lowStockAlerts
  } = alertas;

  return (
    <div className="fixed right-4 top-20 z-40 w-[360px] max-w-[95vw] rounded-2xl border border-pos-border bg-pos-card p-4 shadow-pos">
      <div className="mb-2 flex items-center justify-between">
        <h4 className="font-semibold">Alertas de inventario</h4>
        <div className="flex gap-1">
          {lowStockAlerts.length > 0 && (
            <button
              className="btn-ghost px-2 py-1 text-xs"
              onClick={() =>
                flushSync(() =>
                  setDismissedAlerts((prev) => ({
                    ...prev,
                    ...Object.fromEntries(lowStockAlerts.map((a) => [a.id, a.stockActual]))
                  }))
                )
              }
            >
              Borrar
            </button>
          )}
          <button aria-label="Cerrar alertas" className="btn-ghost p-1" onClick={() => setShowAlerts(false)}>
            <X size={14} />
          </button>
        </div>
      </div>
      {restockM.isError && <ErrorState error={restockM.error} className="mb-2" />}
      {lowStockAlerts.length === 0 && (
        <EmptyState message="No hay productos en nivel minimo o agotados." className="py-4" />
      )}
      <div className="grid gap-2">
        {lowStockAlerts.map((a) => (
          <div key={a.id} className="rounded-xl border border-pos-danger/30 bg-pos-dangerSoft p-2">
            <p className="text-sm font-semibold">{a.producto}</p>
            <p className="text-xs text-pos-danger">Se esta acabando: {a.stockActual}/{a.stockInicial}</p>
            <div className="mt-2 flex items-center gap-2">
              <input
                className="input h-8"
                value={restockQtyByAlert[a.id] ?? "5"}
                aria-label={`Cantidad a reabastecer de ${a.producto}`}
                inputMode="numeric"
                onChange={(e) => setRestockQtyByAlert((prev) => ({ ...prev, [a.id]: e.target.value }))}
              />
              <button
                className="btn-soft h-8 px-2 text-xs"
                onClick={() => {
                  const cantidad = Number(restockQtyByAlert[a.id] ?? "5");
                  if (!Number.isFinite(cantidad) || cantidad <= 0) return;
                  hideAlertNow(a.id, a.stockActual + cantidad);
                  restockM.mutate({
                    id: a.id,
                    cantidad,
                    stockAntes: a.stockActual
                  });
                }}
                disabled={restockM.isPending || Number(restockQtyByAlert[a.id] ?? "5") <= 0}
              >
                {restockM.isPending && restockM.variables?.id === a.id ? "Guardando…" : "Agregar stock"}
              </button>
              <button
                className="btn-ghost h-8 px-2 text-xs"
                onClick={() => hideAlertNow(a.id, a.stockActual)}
              >
                Ocultar
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

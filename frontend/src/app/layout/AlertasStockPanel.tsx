import { CircleCheck, Minus, Plus, X } from "lucide-react";
import { flushSync } from "react-dom";
import { EmptyState, ErrorState } from "../../shared/EstadosVista";
import type { InventarioDiario } from "../../shared/types";
import type { AlertasStockState } from "./useAlertasStock";
import { usePanelFlotante } from "./usePanelFlotante";

const CANTIDAD_INICIAL = "5";

/** Panel flotante con los productos del menú en stock mínimo y reabastecimiento rápido. */
export function AlertasStockPanel({ alertas }: { alertas: AlertasStockState }) {
  const { setDismissedAlerts, restockM, lowStockAlerts, cerrar } = alertas;
  const ref = usePanelFlotante<HTMLDivElement>(cerrar);
  // Primero lo que ya no se puede vender
  const ordenadas = [...lowStockAlerts].sort((a, b) => a.stockActual - b.stockActual || a.producto.localeCompare(b.producto, "es"));

  function ocultarTodas() {
    flushSync(() =>
      setDismissedAlerts((prev) => ({
        ...prev,
        ...Object.fromEntries(lowStockAlerts.map((a) => [a.id, a.stockActual]))
      }))
    );
    cerrar();
  }

  return (
    <div ref={ref} role="dialog" aria-labelledby="titulo-alertas" className="panel-flotante w-[380px]">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 id="titulo-alertas" className="text-lg font-semibold text-pos-forest">
          Alertas de inventario
        </h2>
        <button type="button" aria-label="Cerrar alertas" className="btn -mr-2 h-11 w-11 shrink-0 p-0 hover:bg-pos-bg" onClick={cerrar}>
          <X size={18} />
        </button>
      </div>
      {restockM.isError && <ErrorState error={restockM.error} className="mb-2" />}
      {ordenadas.length === 0 && <EmptyState icon={CircleCheck} message="No hay productos agotados ni por acabarse." className="py-4" />}
      <ul className="grid grid-cols-1 gap-2">
        {ordenadas.map((a) => (
          <AlertaStock key={a.id} alerta={a} alertas={alertas} />
        ))}
      </ul>
      {ordenadas.length > 1 && (
        <button type="button" className="btn mt-2 min-h-11 w-full hover:bg-pos-bg" onClick={ocultarTodas}>
          Ocultar todas
        </button>
      )}
    </div>
  );
}

function AlertaStock({ alerta: a, alertas }: { alerta: InventarioDiario; alertas: AlertasStockState }) {
  const { restockQtyByAlert, setRestockQtyByAlert, restockM, hideAlertNow } = alertas;
  const texto = restockQtyByAlert[a.id] ?? CANTIDAD_INICIAL;
  const cantidad = Number(texto);
  const agotado = a.stockActual <= 0;

  const cambiar = (valor: string) => setRestockQtyByAlert((prev) => ({ ...prev, [a.id]: valor }));

  function agregar() {
    if (cantidad <= 0 || restockM.isPending) return;
    hideAlertNow(a.id, a.stockActual + cantidad);
    restockM.mutate({ id: a.id, cantidad, stockAntes: a.stockActual });
  }

  return (
    <li className="animate-entrar rounded-xl border border-pos-border p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm font-semibold">{a.producto}</p>
        <span className={agotado ? "badge-danger shrink-0" : "badge-warning shrink-0"}>{agotado ? "Agotado" : "Se acaba"}</span>
      </div>
      <p className="mt-0.5 text-xs tabular-nums text-pos-text/80">
        {a.stockActual === 1 ? "Queda" : "Quedan"} {a.stockActual} de {a.stockInicial}
      </p>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex shrink-0 items-center rounded-xl border border-pos-border focus-within:border-pos-forest">
          <button
            type="button"
            className="btn h-11 w-10 p-0 hover:bg-pos-bg"
            aria-label={`Quitar uno a la cantidad de ${a.producto}`}
            onClick={() => cambiar(String(cantidad - 1))}
            disabled={cantidad <= 1}
          >
            <Minus size={18} />
          </button>
          <input
            className="h-11 w-11 bg-transparent text-center text-sm font-semibold tabular-nums outline-none"
            value={texto}
            aria-label={`Cantidad a agregar de ${a.producto}`}
            inputMode="numeric"
            maxLength={4}
            onChange={(e) => cambiar(e.target.value.replace(/\D/g, ""))}
            onFocus={(e) => e.target.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") agregar();
            }}
          />
          <button
            type="button"
            className="btn h-11 w-10 p-0 hover:bg-pos-bg"
            aria-label={`Sumar uno a la cantidad de ${a.producto}`}
            onClick={() => cambiar(String(cantidad + 1))}
            disabled={cantidad >= 9999}
          >
            <Plus size={18} />
          </button>
        </div>
        <button type="button" className="btn-soft min-h-11 flex-1 px-2" onClick={agregar} disabled={restockM.isPending || cantidad <= 0}>
          Agregar
        </button>
        <button type="button" className="btn min-h-11 shrink-0 px-2 hover:bg-pos-bg" onClick={() => hideAlertNow(a.id, a.stockActual)}>
          Ocultar
        </button>
      </div>
    </li>
  );
}

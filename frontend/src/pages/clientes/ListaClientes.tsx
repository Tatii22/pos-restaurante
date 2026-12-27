import { ChevronRight } from "lucide-react";
import type { Cliente } from "../../shared/types";
import { money } from "../../shared/utils";
import { haceCuanto } from "./cuenta";

type Props = {
  clientes: Cliente[];
  seleccionadoId: number | null;
  onVer: (cliente: Cliente) => void;
};

/** Tocar un cliente abre su cuenta (al lado en escritorio, en un modal en el celular). */
export function ListaClientes({ clientes, seleccionadoId, onVer }: Props) {
  return (
    <ul className="card divide-y divide-pos-border overflow-hidden">
      {clientes.map((c) => {
        const seleccionado = c.id === seleccionadoId;
        const debe = c.deudaTotal > 0;
        return (
          <li key={c.id}>
            <button
              type="button"
              aria-pressed={seleccionado}
              className={`group flex w-full items-center gap-3 border-l-4 py-3 pl-3 pr-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pos-forest ${
                seleccionado ? "border-pos-forest bg-pos-accentSoft" : "border-transparent hover:bg-pos-bg active:bg-pos-accentSoft"
              }`}
              onClick={() => onVer(c)}
            >
              <span className="min-w-0 flex-1">
                <span className="block break-words font-semibold">{c.nombre}</span>
                <span className="block text-sm tabular-nums text-pos-text/80">{c.telefono}</span>
                {debe && (
                  <span className="block text-sm tabular-nums text-pos-text/80">
                    <span className="whitespace-nowrap">
                      {c.ventasPendientes} {c.ventasPendientes === 1 ? "pedido" : "pedidos"}
                      {c.deudaDesde && " ·"}
                    </span>{" "}
                    {/* `deudaDesde` falta si el backend aún no se ha actualizado */}
                    {c.deudaDesde && <span className="whitespace-nowrap">desde {haceCuanto(c.deudaDesde)}</span>}
                  </span>
                )}
              </span>
              {debe ? (
                <span className="shrink-0 text-lg font-bold tabular-nums text-pos-danger">{money.format(c.deudaTotal)}</span>
              ) : (
                <span className="shrink-0 text-sm font-semibold text-pos-forest">Al día</span>
              )}
              <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-pos-text/80 transition-transform group-hover:translate-x-0.5" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

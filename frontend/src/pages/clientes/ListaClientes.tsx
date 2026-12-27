import { ChevronRight, Wallet } from "lucide-react";
import type { Cliente } from "../../shared/types";
import { money } from "../../shared/utils";

type Props = {
  clientes: Cliente[];
  onVerCuenta: (cliente: Cliente) => void;
  onAbonar: (cliente: Cliente) => void;
};

export function ListaClientes({ clientes, onVerCuenta, onAbonar }: Props) {
  return (
    <ul className="card divide-y divide-pos-border overflow-hidden">
      {clientes.map((c) => (
        <li key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
          <div className="flex min-w-0 flex-1 items-start justify-between gap-3 sm:items-center">
            <div className="min-w-0">
              <p className="truncate font-semibold">{c.nombre}</p>
              <p className="text-sm tabular-nums text-pos-text/80">
                {c.telefono}
                {c.ventasPendientes > 0 && (
                  <span className="whitespace-nowrap">
                    {" · "}
                    {c.ventasPendientes === 1 ? "1 pedido sin pagar" : `${c.ventasPendientes} pedidos sin pagar`}
                  </span>
                )}
              </p>
            </div>
            {c.deudaTotal > 0 ? (
              <p className="shrink-0 text-lg font-bold tabular-nums text-pos-danger">{money.format(c.deudaTotal)}</p>
            ) : (
              <p className="shrink-0 text-sm font-semibold text-pos-forest">Al día</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:w-[19rem] sm:shrink-0">
            <button
              type="button"
              className={`btn-ghost min-h-11 px-3 ${c.deudaTotal > 0 ? "" : "col-span-2 sm:col-span-1 sm:col-start-2"}`}
              onClick={() => onVerCuenta(c)}
              aria-label={`Ver cuenta de ${c.nombre}`}
            >
              Ver cuenta
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            {c.deudaTotal > 0 && (
              <button type="button" className="btn-soft min-h-11 px-3" onClick={() => onAbonar(c)} aria-label={`Registrar abono de ${c.nombre}`}>
                <Wallet size={18} aria-hidden="true" />
                Abonar
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

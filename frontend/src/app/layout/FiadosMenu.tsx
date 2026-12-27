import type { LucideIcon } from "lucide-react";
import { BookUser, ChevronRight, HandCoins, Wallet, X } from "lucide-react";
import type { Cliente } from "../../shared/types";
import { money } from "../../shared/utils";
import { usePanelFlotante } from "./usePanelFlotante";

type Props = {
  onClose: () => void;
  onRegistrarVentaFiada: () => void;
  onPagarDeuda: () => void;
  onVerCuentas: () => void;
  /** Clientes con deuda; undefined mientras carga. */
  deudores: Cliente[] | undefined;
};

/** Menú flotante de fiados de la caja: registrar venta fiada, pagar una deuda o ver las cuentas. */
export function FiadosMenu({ onClose, onRegistrarVentaFiada, onPagarDeuda, onVerCuentas, deudores }: Props) {
  const ref = usePanelFlotante<HTMLDivElement>(onClose);
  const deudaTotal = (deudores ?? []).reduce((suma, c) => suma + c.deudaTotal, 0);
  const resumenDeuda = !deudores
    ? "Registrar el abono de un cliente"
    : deudores.length === 0
      ? "Nadie tiene deuda pendiente"
      : `${deudores.length} ${deudores.length === 1 ? "cliente debe" : "clientes deben"} ${money.format(deudaTotal)}`;

  return (
    <div ref={ref} role="dialog" aria-labelledby="titulo-fiados" className="panel-flotante w-[340px]">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="titulo-fiados" className="text-lg font-semibold text-pos-forest">
          Fiados
        </h2>
        <button type="button" aria-label="Cerrar menú de fiados" className="btn -mr-2 h-11 w-11 p-0 hover:bg-pos-bg" onClick={onClose}>
          <X size={18} />
        </button>
      </div>
      <div className="grid gap-2">
        <OpcionFiado icono={HandCoins} titulo="Registrar venta fiada" detalle="Vender ahora y cobrar después" onClick={onRegistrarVentaFiada} />
        <OpcionFiado icono={Wallet} titulo="Pagar deuda" detalle={resumenDeuda} onClick={onPagarDeuda} />
        <OpcionFiado icono={BookUser} titulo="Ver cuentas" detalle="Pedidos, abonos y anulaciones por cliente" onClick={onVerCuentas} />
      </div>
    </div>
  );
}

function OpcionFiado({ icono: Icono, titulo, detalle, onClick }: { icono: LucideIcon; titulo: string; detalle: string; onClick: () => void }) {
  return (
    <button type="button" className="btn-ghost group w-full justify-start gap-3 px-3 py-3 text-left" onClick={onClick}>
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-pos-accentSoft text-pos-forest">
        <Icono size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-xs font-normal tabular-nums text-pos-text/80">{detalle}</span>
      </span>
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-pos-text/80 transition-transform group-hover:translate-x-0.5" />
    </button>
  );
}

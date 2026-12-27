import { useState } from "react";
import { Banknote, Smartphone, X } from "lucide-react";
import { money } from "../../shared/utils";
import type { Cliente } from "../../types";
import type { CartItem } from "./tipos";
import type { MetodoPago, PagoRegistrado } from "./useCobro";

export const ETIQUETA_METODO: Record<MetodoPago, string> = { EFECTIVO: "Efectivo", TRANSFERENCIA: "Transferencia" };

export function IconoMetodo({ metodo }: { metodo: MetodoPago }) {
  return metodo === "EFECTIVO" ? <Banknote size={18} aria-hidden="true" /> : <Smartphone size={18} aria-hidden="true" />;
}

/** Pagos agregados; no muestra nada si la lista está vacía. */
export function ListaPagos({
  pagos,
  onQuitar,
  disabled,
  compacta = false
}: {
  pagos: PagoRegistrado[];
  onQuitar: (metodo: MetodoPago) => void;
  disabled: boolean;
  compacta?: boolean;
}) {
  if (pagos.length === 0) return null;
  return (
    <section aria-label="Pagos registrados">
      {!compacta && <h3 className="mb-2 text-sm font-semibold text-pos-muted">Pagos registrados</h3>}
      <ul className="space-y-2">
        {pagos.map((p) => (
          <li
            key={p.metodo}
            className={`flex animate-entrar items-center gap-3 rounded-xl border border-pos-border bg-pos-card px-3 ${compacta ? "py-1.5" : "py-2.5"} ${
              p.metodo === "TRANSFERENCIA" ? "text-pos-info" : "text-pos-text"
            }`}
          >
            <IconoMetodo metodo={p.metodo} />
            <span className="flex-1 text-sm font-semibold">{ETIQUETA_METODO[p.metodo]}</span>
            <span className="font-semibold tabular-nums">{money.format(p.monto)}</span>
            <button
              type="button"
              className="btn-ghost inline-flex min-h-9 min-w-9 items-center justify-center p-1"
              aria-label="Quitar pago"
              onClick={() => onQuitar(p.metodo)}
              disabled={disabled}
            >
              <X size={18} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function CifraPendiente({ pendiente, className = "" }: { pendiente: number; className?: string }) {
  return (
    <span className={`font-semibold tabular-nums ${pendiente > 0 ? "text-pos-warning" : "text-pos-forest"} ${className}`}>
      {money.format(pendiente)}
    </span>
  );
}

export function FranjaVueltos({ vueltos }: { vueltos: number }) {
  if (vueltos <= 0) return null;
  return (
    <div role="status" className="flex animate-entrar items-center justify-between gap-3 rounded-xl bg-pos-infoSoft px-4 py-3 text-pos-info">
      <span className="font-semibold">Vueltos</span>
      <span className="text-2xl font-bold tabular-nums">{money.format(vueltos)}</span>
    </div>
  );
}

/** Avisos del modo fiado (solo CAJA): cliente, deuda anterior y deuda total después. */
export function AvisoFiado({ cliente, total, pagado, pendiente }: { cliente: Cliente | null; total: number; pagado: number; pendiente: number }) {
  if (!cliente) return null;
  return (
    <div className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 text-sm">
      <p className="font-semibold text-pos-warning">Venta fiada para {cliente.nombre}</p>
      {cliente.telefono && <p className="text-xs text-pos-muted">{cliente.telefono}</p>}
      {cliente.deudaTotal > 0 && (
        <p className="mt-1 text-xs font-semibold text-pos-danger">Deuda anterior: {money.format(cliente.deudaTotal)}</p>
      )}
      <p className="mt-1 text-xs text-pos-muted">
        {pagado > 0
          ? `Se registrará con un abono de ${money.format(pagado)} y saldo pendiente de ${money.format(pendiente)}.`
          : `Se registrará SIN PAGO: el total de ${money.format(total)} quedará pendiente.`}
      </p>
      {cliente.deudaTotal > 0 && (
        <p className="mt-1 text-xs font-semibold text-pos-danger">
          Deuda total después: {money.format(cliente.deudaTotal + pendiente)}
        </p>
      )}
    </div>
  );
}

/**
 * Líneas del pedido en escritorio (siempre visibles). Ocupa el espacio libre de la
 * columna y hace scroll propio si el pedido es largo.
 */
export function ListaPedido({ cart, descuentoValor }: { cart: CartItem[]; descuentoValor: number }) {
  return (
    <section aria-label="Pedido" className="flex min-h-[4.5rem] flex-1 flex-col rounded-xl border border-pos-border bg-pos-card">
      <ul className="min-h-0 flex-1 divide-y divide-pos-border overflow-y-auto px-3 text-sm">
        {cart.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-1.5">
            <span className="min-w-0 truncate">
              {i.cantidad} × {i.nombre}
            </span>
            <span className="shrink-0 tabular-nums">{money.format(i.precio * i.cantidad)}</span>
          </li>
        ))}
      </ul>
      {descuentoValor > 0 && (
        <p className="flex shrink-0 justify-between border-t border-pos-border px-3 py-1.5 text-sm text-pos-danger">
          <span>Descuento</span>
          <span className="tabular-nums">−{money.format(descuentoValor)}</span>
        </p>
      )}
    </section>
  );
}

/** "Ver pedido (N ítems)": líneas, descuento (solo si hay) y quién cobra. Plegado si hay más de 4 ítems. */
export function DetallePedido({
  cart,
  descuentoValor,
  usuario
}: {
  cart: CartItem[];
  descuentoValor: number;
  usuario: string;
}) {
  const items = cart.reduce((n, i) => n + i.cantidad, 0);
  const [abierto, setAbierto] = useState(items <= 4);
  return (
    <div>
      <button
        type="button"
        className="min-h-11 text-sm font-semibold text-pos-forest underline-offset-2 hover:underline"
        aria-expanded={abierto}
        aria-controls="cobro-detalle-pedido"
        onClick={() => setAbierto((v) => !v)}
      >
        {abierto ? "Ocultar pedido" : `Ver pedido (${items} ${items === 1 ? "ítem" : "ítems"})`}
      </button>
      {abierto && (
        <div id="cobro-detalle-pedido" className="card mt-1 p-3 text-sm">
          <ul className="space-y-1">
            {cart.map((i) => (
              <li key={i.id} className="flex justify-between gap-3">
                <span className="min-w-0 truncate">
                  {i.cantidad} × {i.nombre}
                </span>
                <span className="shrink-0 tabular-nums">{money.format(i.precio * i.cantidad)}</span>
              </li>
            ))}
          </ul>
          {descuentoValor > 0 && (
            <p className="mt-2 flex justify-between border-t border-pos-border pt-2 text-pos-danger">
              <span>Descuento</span>
              <span className="tabular-nums">−{money.format(descuentoValor)}</span>
            </p>
          )}
          {usuario && <p className="mt-2 text-xs text-pos-muted">Cobra: {usuario}</p>}
        </div>
      )}
    </div>
  );
}

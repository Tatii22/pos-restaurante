import { useState } from "react";
import { Banknote, Smartphone, X } from "lucide-react";
import { money } from "../../shared/utils";
import type { Cliente } from "../../types";
import { contarItems, type CartItem } from "./tipos";
import type { MetodoPago, PagoRegistrado } from "./useCobro";

export const ETIQUETA_METODO: Record<MetodoPago, string> = { EFECTIVO: "Efectivo", TRANSFERENCIA: "Transferencia" };

export function IconoMetodo({ metodo }: { metodo: MetodoPago }) {
  return metodo === "EFECTIVO" ? <Banknote size={18} aria-hidden="true" className="shrink-0" /> : <Smartphone size={18} aria-hidden="true" className="shrink-0" />;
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
            className={`flex animate-entrar items-center gap-3 rounded-xl border border-pos-border bg-pos-card px-3 ${compacta ? "py-0.5 pr-0.5" : "py-2.5"} ${
              p.metodo === "TRANSFERENCIA" ? "text-pos-info" : "text-pos-text"
            }`}
          >
            <IconoMetodo metodo={p.metodo} />
            <span className="flex-1 text-sm font-semibold">{ETIQUETA_METODO[p.metodo]}</span>
            <span className="font-semibold tabular-nums">{money.format(p.monto)}</span>
            <button
              type="button"
              className="btn h-11 w-11 shrink-0 p-0 hover:bg-pos-bg"
              aria-label={`Quitar pago en ${ETIQUETA_METODO[p.metodo].toLowerCase()}`}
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

/** Cuenta de la venta fiada: lo que abona ahora, lo que queda del pedido y lo que deberá en total. */
export function CuentaFiado({ cliente, abono, queda }: { cliente: Cliente | null; abono: number; queda: number }) {
  if (!cliente) return null;
  const anterior = cliente.deudaTotal;
  return (
    <section aria-label="Cuenta del cliente" className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 text-sm">
      <p className="break-words font-semibold">{cliente.nombre}</p>
      <dl className="mt-1 space-y-0.5">
        <div className="flex justify-between gap-3">
          <dt>Abona ahora</dt>
          <dd className="tabular-nums">{money.format(abono)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Queda de este pedido</dt>
          <dd className="tabular-nums">{money.format(queda)}</dd>
        </div>
        {anterior > 0 && (
          <div className="flex justify-between gap-3">
            <dt>Ya debía</dt>
            <dd className="tabular-nums">{money.format(anterior)}</dd>
          </div>
        )}
        <div className="flex items-baseline justify-between gap-3 border-t border-pos-warning/30 pt-1 font-semibold">
          <dt>Quedará debiendo</dt>
          <dd className="text-lg font-bold tabular-nums text-pos-danger">{money.format(anterior + queda)}</dd>
        </div>
      </dl>
    </section>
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
  usuario,
  plegado = false
}: {
  cart: CartItem[];
  descuentoValor: number;
  usuario: string;
  /** Empieza cerrado aunque el pedido sea corto. */
  plegado?: boolean;
}) {
  const items = contarItems(cart);
  const [abierto, setAbierto] = useState(!plegado && items <= 4);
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
          {usuario && <p className="mt-2 text-xs text-pos-text/80">Cobra: {usuario}</p>}
        </div>
      )}
    </div>
  );
}

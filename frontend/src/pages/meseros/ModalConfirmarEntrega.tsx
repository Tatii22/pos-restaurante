import { useEffect } from "react";
import { ErrorState } from "../../shared/EstadosVista";
import { money } from "../../shared/utils";

export type ConfirmacionPendiente = {
  usuarioId: number;
  /** Nombre para mostrar del mesero. */
  nombre: string;
  /** Ventas a confirmar (las que la caja ve en pantalla). */
  ventaIds: number[];
  cantidad: number;
  efectivo: number;
  transferencia: number;
};

type Props = {
  confirmacion: ConfirmacionPendiente;
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onConfirmar: () => void;
};

/** Pide a la caja que revise el efectivo y las transferencias antes de marcarlas como recibidas. */
export function ModalConfirmarEntrega({ confirmacion, guardando, error, onCancelar, onConfirmar }: Props) {
  const { nombre, cantidad, efectivo, transferencia } = confirmacion;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !guardando) onCancelar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guardando, onCancelar]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-confirmar-entrega"
      onClick={(e) => {
        if (e.target === e.currentTarget && !guardando) onCancelar();
      }}
    >
      <div className="card max-h-[90vh] w-full max-w-md overflow-y-auto p-6">
        <h2 id="titulo-confirmar-entrega" className="text-lg font-semibold text-pos-forest">
          Confirmar {cantidad === 1 ? "1 venta" : `${cantidad} ventas`} de {nombre}
        </h2>
        <p className="mt-2 text-sm text-pos-muted">Antes de confirmar, verifica:</p>
        <ul className="mt-3 space-y-2 text-sm">
          {efectivo > 0 && (
            <li className="flex items-center justify-between gap-2 rounded-xl bg-pos-bg p-3">
              <span>Recibiste en efectivo</span>
              <span className="font-semibold tabular-nums text-pos-forest">{money.format(efectivo)}</span>
            </li>
          )}
          {transferencia > 0 && (
            <li className="flex items-center justify-between gap-2 rounded-xl bg-pos-infoSoft p-3 text-pos-info">
              <span>Llegaron las transferencias</span>
              <span className="font-semibold tabular-nums">{money.format(transferencia)}</span>
            </li>
          )}
          <li className="flex items-center justify-between gap-2 border-t border-pos-border px-3 pt-3">
            <span className="font-semibold">Total</span>
            <span className="text-lg font-semibold tabular-nums text-pos-forest">
              {money.format(efectivo + transferencia)}
            </span>
          </li>
        </ul>
        <p className="mt-3 text-xs text-pos-muted">
          Si una transferencia no llegó, no la confirmes: anúlala desde el historial.
        </p>

        {!!error && <ErrorState className="mt-3" error={error} />}

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button className="btn-ghost min-h-[44px]" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </button>
          <button className="btn-primary min-h-[44px]" onClick={onConfirmar} disabled={guardando}>
            {guardando ? "Guardando…" : "Sí, confirmar"}
          </button>
        </div>
      </div>
    </div>
  );
}

import { Link } from "react-router-dom";
import { Banknote, Smartphone } from "lucide-react";
import { ErrorState } from "../../shared/EstadosVista";
import { money } from "../../shared/utils";
import { ModalBase } from "../../shared/ModalBase";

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

  return (
    <ModalBase
      titulo={`Confirmar ${cantidad === 1 ? "1 venta" : `${cantidad} ventas`} de ${nombre}`}
      idTitulo="titulo-confirmar-entrega"
      onClose={guardando ? undefined : onCancelar}
    >
      <p className="mt-1 text-sm text-pos-text/80">Revisa que ya tienes este dinero:</p>
      <ul className="mt-4 space-y-2">
        {efectivo > 0 && (
          <li className="flex items-center gap-3 rounded-xl bg-pos-bg p-3">
            <Banknote size={18} aria-hidden="true" className="shrink-0" />
            <span className="flex-1 text-sm">Efectivo en tu mano</span>
            <span className="text-xl font-bold tabular-nums">{money.format(efectivo)}</span>
          </li>
        )}
        {transferencia > 0 && (
          <li className="rounded-xl bg-pos-infoSoft p-3 text-pos-info">
            <div className="flex items-center gap-3">
              <Smartphone size={18} aria-hidden="true" className="shrink-0" />
              <span className="flex-1 text-sm">Transferencias en la cuenta</span>
              <span className="text-xl font-bold tabular-nums">{money.format(transferencia)}</span>
            </div>
            <p className="mt-2 text-xs text-pos-text">
              ¿Alguna no llegó? No la confirmes: anúlala desde el{" "}
              <Link to="/historial" className="font-semibold underline">
                historial
              </Link>
              .
            </p>
          </li>
        )}
        {efectivo > 0 && transferencia > 0 && (
          <li className="flex items-center justify-between px-3 pt-1">
            <span className="font-semibold">Total</span>
            <span className="text-xl font-bold tabular-nums text-pos-forest">{money.format(efectivo + transferencia)}</span>
          </li>
        )}
      </ul>

      {!!error && <ErrorState className="mt-3" error={error} />}

      <div className="acciones-modal">
        <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </button>
        <button type="button" className="btn-primary min-h-11" onClick={onConfirmar} aria-busy={guardando} disabled={guardando}>
          {guardando ? "Guardando…" : "Sí, lo recibí"}
        </button>
      </div>
    </ModalBase>
  );
}

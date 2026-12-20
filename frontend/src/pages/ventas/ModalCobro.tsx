import { X } from "lucide-react";
import { ErrorState } from "../../shared/EstadosVista";
import { TecladoMonto } from "../../shared/TecladoMonto";
import { formatCurrencyInput, getErrorMessageExcept, money } from "../../shared/utils";
import type { Cliente } from "../../types";
import { handleCurrencyChange, type CampoPago } from "./tipos";

type Props = {
  modoFiado: boolean;
  selectedCliente: Cliente | null;
  esDomi: boolean;
  datosDomicilioValidos: boolean;
  total: number;
  paid: number;
  remaining: number;
  change: number;
  activeCalcField: CampoPago;
  setActiveCalcField: (campo: CampoPago) => void;
  transferAmount: string;
  setTransferAmount: (value: string) => void;
  cashAmount: string;
  setCashAmount: (value: string) => void;
  pushCalcValue: (tecla: string) => void;
  setExactPayment: () => void;
  registerSale: () => void;
  onClose: () => void;
  guardando: boolean;
  huboError: boolean;
  error: unknown;
};

export function ModalCobro({
  modoFiado,
  selectedCliente,
  esDomi,
  datosDomicilioValidos,
  total,
  paid,
  remaining,
  change,
  activeCalcField,
  setActiveCalcField,
  transferAmount,
  setTransferAmount,
  cashAmount,
  setCashAmount,
  pushCalcValue,
  setExactPayment,
  registerSale,
  onClose,
  guardando,
  huboError,
  error,
}: Props) {
  return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
        <div className="card w-full max-w-lg p-5">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="font-semibold">{modoFiado ? "Confirmar venta fiada" : "Cobro de la venta"}</h4>
            <button aria-label="Cerrar" className="btn-ghost p-1" onClick={onClose}>
              <X size={18} />
            </button>
          </div>

          {modoFiado && selectedCliente && (
            <div className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 mb-3">
              <p className="text-sm font-semibold text-pos-warning">Venta fiada para {selectedCliente.nombre}</p>
              <p className="text-xs text-pos-muted">{selectedCliente.telefono}</p>
              {selectedCliente.deudaTotal > 0 && (
                <p className="text-xs font-semibold text-pos-danger mt-1">
                  Deuda anterior: ${selectedCliente.deudaTotal.toLocaleString("es-CO")}
                </p>
              )}
              <p className="text-xs text-pos-muted mt-1">
                Nueva venta: {money.format(total)} {paid > 0 ? `(abonando ${money.format(paid)})` : "(sin pago, quedará pendiente)"}
              </p>
            </div>
          )}
          <div className="grid gap-2 rounded-xl border border-pos-border bg-pos-bg p-3 text-sm">
            <p>Total venta: <span className="font-semibold">{money.format(total)}</span></p>
            <p>Pagado ahora: <span className="font-semibold text-pos-forest">{money.format(paid)}</span></p>
            <p>Saldo pendiente: <span className="font-semibold text-pos-warning">{money.format(remaining)}</span></p>
            {change > 0 && <p>Vueltos: <span className="font-semibold text-pos-forest">{money.format(change)}</span></p>}
            {modoFiado && selectedCliente && selectedCliente.deudaTotal > 0 && (
              <div className="border-t border-pos-border pt-2 mt-2">
                <p className="text-xs font-semibold text-pos-danger">
                  Deuda total después: ${(selectedCliente.deudaTotal + remaining).toLocaleString("es-CO")}
                </p>
              </div>
            )}
          </div>

          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <div>
              <button
                className={activeCalcField === "TRANSFERENCIA" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                onClick={() => setActiveCalcField("TRANSFERENCIA")}
              >
                Transferencia
              </button>
              <input
                className="input mt-2"
                value={formatCurrencyInput(transferAmount)}
                onChange={(e) => handleCurrencyChange(e.target.value, setTransferAmount)}
                inputMode="numeric"
                maxLength={9}
              />
            </div>
            <div>
              <button
                className={activeCalcField === "EFECTIVO" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                onClick={() => setActiveCalcField("EFECTIVO")}
              >
                Efectivo
              </button>
              <input
                className="input mt-2"
                value={formatCurrencyInput(cashAmount)}
                onChange={(e) => handleCurrencyChange(e.target.value, setCashAmount)}
                inputMode="numeric"
                maxLength={9}
              />
            </div>
          </div>

          <TecladoMonto faltante={remaining} onPagarExacto={setExactPayment} onTecla={pushCalcValue} />

          <div className="mt-3 flex gap-2">
            <button className="btn-ghost flex-1" onClick={onClose} disabled={guardando}>
              Cancelar
            </button>
            <button
              className="btn-primary flex-1"
              disabled={guardando || (esDomi && !datosDomicilioValidos)}
              onClick={registerSale}
            >
              {guardando ? "Guardando…" : modoFiado ? "Confirmar fiado" : remaining > 0 ? "Pagar parcial" : "Confirmar cobro"}
            </button>
          </div>
          {huboError && <ErrorState className="mt-2" message={getErrorMessageExcept(error, [])} />}
          {modoFiado && (
            <div className="mt-2 rounded-lg bg-pos-infoSoft p-2 text-xs text-pos-info">
              {paid > 0 ? (
                <p>Se registrará una venta fiada con abono de {money.format(paid)} y saldo pendiente de {money.format(remaining)}.</p>
              ) : (
                <p>Se registrará una venta fiada SIN PAGO. El total de {money.format(total)} quedará pendiente.</p>
              )}
            </div>
          )}
          {esDomi && !datosDomicilioValidos && (
            <p className="mt-2 text-xs text-pos-warning">Revisa telefono, direccion y valor de domicilio antes de continuar.</p>
          )}
      </div>
    </div>
  );
}

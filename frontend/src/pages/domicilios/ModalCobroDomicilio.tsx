import { X } from "lucide-react";
import { TecladoMonto } from "../../shared/TecladoMonto";
import { money } from "../../shared/utils";
import { cleanDigits } from "./estadoDomicilio";

type Props = {
  numero: number | string;
  montoTotal: number;
  totalPagado: number;
  faltante: number;
  vueltas: number;
  activeCalcField: "TRANSFERENCIA" | "EFECTIVO";
  setActiveCalcField: (campo: "TRANSFERENCIA" | "EFECTIVO") => void;
  pagoTransferencia: string;
  setPagoTransferencia: (value: string) => void;
  pagoEfectivo: string;
  setPagoEfectivo: (value: string) => void;
  pushCalcValue: (tecla: string) => void;
  pagarExacto: () => void;
  despachando: boolean;
  onClose: () => void;
  onConfirmar: () => void;
};

/** Cobro al despachar un domicilio (solo CAJA). */
export function ModalCobroDomicilio({
  numero,
  montoTotal,
  totalPagado,
  faltante,
  vueltas,
  activeCalcField,
  setActiveCalcField,
  pagoTransferencia,
  setPagoTransferencia,
  pagoEfectivo,
  setPagoEfectivo,
  pushCalcValue,
  pagarExacto,
  despachando,
  onClose,
  onConfirmar,
}: Props) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="card w-full max-w-lg p-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="font-semibold">Cobro de domicilio #{numero}</h4>
          <button aria-label="Cerrar" className="btn-ghost p-1" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="grid gap-2 rounded-xl border border-pos-border bg-pos-bg p-3 text-sm">
          <p>Total: <span className="font-semibold">{money.format(montoTotal)}</span></p>
          <p>Pagado: <span className="font-semibold">{money.format(totalPagado)}</span></p>
          <p>Falta: <span className="font-semibold text-pos-warning">{money.format(faltante)}</span></p>
          <p>Vueltos: <span className="font-semibold text-pos-forest">{money.format(vueltas)}</span></p>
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
              className="input mt-1"
              value={pagoTransferencia}
              onChange={(e) => setPagoTransferencia(cleanDigits(e.target.value, 9))}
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
              value={pagoEfectivo}
              onChange={(e) => setPagoEfectivo(cleanDigits(e.target.value, 9))}
              inputMode="numeric"
              maxLength={9}
            />
          </div>
        </div>

        <TecladoMonto faltante={faltante} onPagarExacto={pagarExacto} pagarExactoDisabled={despachando} onTecla={pushCalcValue} />

        <div className="mt-3 flex gap-2">
          <button className="btn-ghost flex-1" onClick={onClose}>
            Cancelar
          </button>
          <button
            className="btn-primary flex-1"
            disabled={faltante > 0 || despachando}
            onClick={onConfirmar}
          >
            {despachando ? "Despachando…" : "Confirmar despacho"}
          </button>
        </div>
        {faltante > 0 && (
          <p className="mt-2 text-xs text-pos-warning">Aun falta dinero por registrar para completar el pago.</p>
        )}
      </div>
    </div>
  );
}

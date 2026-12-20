import { X } from "lucide-react";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../../shared/EstadosVista";
import type { Cliente } from "../../shared/types";
import { formatCurrencyInput, getErrorMessageExcept, getFieldError, money } from "../../shared/utils";
import type { PagoDeudaState } from "./usePagoDeuda";

/** Abono a la deuda de un cliente fiado: elegir cliente y registrar el pago. */
export function ModalPagarDeuda({ pago }: { pago: PagoDeudaState }) {
  const {
    selectedClienteId,
    setSelectedClienteId,
    abonoEfectivo,
    setAbonoEfectivo,
    abonoTransferencia,
    setAbonoTransferencia,
    abonoObservacion,
    setAbonoObservacion,
    activeDebtField,
    setActiveDebtField,
    clientesQ,
    clienteDetalleQ,
    abonoM,
    totalAbono,
    pushDebtCalcValue,
    cerrar
  } = pago;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
      <div className="card w-full max-w-lg p-5">
        <div className="mb-3 flex items-center justify-between">
          <h4 className="font-semibold">Pagar deuda</h4>
          <button aria-label="Cerrar" className="btn-ghost p-1" onClick={cerrar}>
            <X size={14} />
          </button>
        </div>

        {!selectedClienteId ? (
          <div className="max-h-[60vh] overflow-auto">
            {clientesQ.isLoading && <LoadingState label="Cargando clientes con deuda…" />}
            {clientesQ.isError && <ErrorState error={clientesQ.error} />}
            {clientesQ.data && clientesQ.data.length === 0 && (
              <EmptyState message="Ningún cliente tiene deuda pendiente." />
            )}
            {clientesQ.data?.map((cliente: Cliente) => (
              <button
                key={cliente.id}
                className="w-full rounded-lg border border-pos-border p-3 text-left hover:bg-pos-bg"
                onClick={() => setSelectedClienteId(cliente.id)}
              >
                <p className="font-semibold">{cliente.nombre}</p>
                <p className="text-xs text-pos-muted">{cliente.telefono}</p>
                <p className="text-sm font-bold text-pos-danger">{money.format(cliente.deudaTotal)}</p>
              </button>
            ))}
          </div>
        ) : (
          <>
            {clienteDetalleQ.isLoading && <LoadingState label="Cargando detalle…" />}
            {clienteDetalleQ.isError && <ErrorState error={clienteDetalleQ.error} />}
            {clienteDetalleQ.data && (
              <>
                <div className="mb-3 rounded-lg border border-pos-border bg-pos-bg p-3">
                  <p className="font-semibold">{clienteDetalleQ.data.nombre}</p>
                  <p className="text-xs text-pos-muted">{clienteDetalleQ.data.telefono}</p>
                  <p className="mt-2 text-xl font-bold text-pos-danger">
                    Deuda: {money.format(clienteDetalleQ.data.deudaTotal)}
                  </p>
                </div>

                <div className="grid gap-2 md:grid-cols-2">
                  <div>
                    <button
                      className={activeDebtField === "EFECTIVO" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                      onClick={() => setActiveDebtField("EFECTIVO")}
                    >
                      Efectivo
                    </button>
                    <input
                      className="input mt-1"
                      value={formatCurrencyInput(abonoEfectivo)}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^\d]/g, "");
                        setAbonoEfectivo(cleaned || "0");
                      }}
                      inputMode="numeric"
                      aria-label="Abono en efectivo"
                      aria-describedby="deuda-efectivo-error"
                    />
                    <FieldError id="deuda-efectivo-error" message={getFieldError(abonoM.error, "montoEfectivo")} />
                  </div>
                  <div>
                    <button
                      className={activeDebtField === "TRANSFERENCIA" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                      onClick={() => setActiveDebtField("TRANSFERENCIA")}
                    >
                      Transferencia
                    </button>
                    <input
                      className="input mt-1"
                      value={formatCurrencyInput(abonoTransferencia)}
                      onChange={(e) => {
                        const cleaned = e.target.value.replace(/[^\d]/g, "");
                        setAbonoTransferencia(cleaned || "0");
                      }}
                      inputMode="numeric"
                      aria-label="Abono por transferencia"
                      aria-describedby="deuda-transferencia-error"
                    />
                    <FieldError id="deuda-transferencia-error" message={getFieldError(abonoM.error, "montoTransferencia")} />
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-3 gap-1">
                  {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "<"].map((k) => (
                    <button key={k} className="btn-ghost text-sm" onClick={() => pushDebtCalcValue(k)}>
                      {k}
                    </button>
                  ))}
                </div>

                <div className="mt-2">
                  <input
                    className="input w-full"
                    placeholder="Observación (opcional)"
                    aria-label="Observación del abono"
                    aria-describedby="deuda-observacion-error"
                    value={abonoObservacion}
                    onChange={(e) => setAbonoObservacion(e.target.value)}
                  />
                  <FieldError id="deuda-observacion-error" message={getFieldError(abonoM.error, "observacion")} />
                </div>

                <div className="mt-3 flex items-center justify-between rounded-lg bg-pos-bg p-2">
                  <span className="text-sm text-pos-muted">Total abono:</span>
                  <span className="font-semibold text-pos-forest">{money.format(totalAbono)}</span>
                </div>

                {abonoM.isError && (
                  <ErrorState
                    className="mt-3"
                    message={getErrorMessageExcept(abonoM.error, ["montoEfectivo", "montoTransferencia", "observacion"])}
                  />
                )}

                <div className="mt-3 flex gap-2">
                  <button className="btn-ghost flex-1" onClick={() => setSelectedClienteId(null)} disabled={abonoM.isPending}>
                    Atrás
                  </button>
                  <button
                    className="btn-primary flex-1"
                    disabled={totalAbono <= 0 || abonoM.isPending}
                    onClick={() => abonoM.mutate()}
                  >
                    {abonoM.isPending ? "Guardando…" : "Registrar abono"}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}

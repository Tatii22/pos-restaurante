import { useEffect, useMemo, useState } from "react";
import { Banknote, CheckCircle2, ChevronLeft, ChevronRight, Smartphone, X, type LucideIcon } from "lucide-react";
import { Buscador } from "../../shared/Buscador";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../../shared/EstadosVista";
import { TecladoMonto } from "../../shared/TecladoMonto";
import type { Cliente, ClienteDetalle } from "../../types";
import { formatCurrencyInput, getErrorMessageExcept, getFieldError, money, normalizarTexto } from "../../shared/utils";
import type { PagoDeudaState } from "./usePagoDeuda";

const MAX_DIGITOS = 9;

/** Abono a la deuda de un cliente fiado: elegir cliente y registrar el pago. */
export function ModalPagarDeuda({ pago }: { pago: PagoDeudaState }) {
  const { resultado, selectedClienteId, elegirCliente, clientesQ, clienteDetalleQ, abonoM, cerrar } = pago;
  const guardando = abonoM.isPending;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !guardando) cerrar();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guardando, cerrar]);

  return (
    <div
      className="fixed inset-0 z-50 !mt-0 flex animate-aparecer items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-pagar-deuda"
    >
      <div className="card flex max-h-[calc(100dvh-2rem)] w-full max-w-md animate-entrar flex-col overflow-hidden">
        <header className="flex shrink-0 items-center gap-1 border-b border-pos-border px-3 py-2">
          {selectedClienteId && !resultado && (
            <button
              type="button"
              aria-label="Volver a la lista de clientes"
              className="btn h-11 w-11 p-0 hover:bg-pos-bg"
              onClick={() => elegirCliente(null)}
              disabled={guardando}
            >
              <ChevronLeft size={18} />
            </button>
          )}
          <h2 id="titulo-pagar-deuda" className="px-1 text-lg font-semibold text-pos-forest">
            {resultado ? "Abono registrado" : "Pagar deuda"}
          </h2>
          <button type="button" aria-label="Cerrar" className="btn ml-auto h-11 w-11 p-0 hover:bg-pos-bg" onClick={cerrar} disabled={guardando}>
            <X size={18} />
          </button>
        </header>

        {resultado ? (
          <AbonoRegistrado resultado={resultado} onListo={cerrar} />
        ) : !selectedClienteId ? (
          <ListaDeudores clientes={clientesQ.data} cargando={clientesQ.isLoading} error={clientesQ.error} onReintentar={() => clientesQ.refetch()} onElegir={elegirCliente} />
        ) : clienteDetalleQ.data ? (
          <FormularioAbono cliente={clienteDetalleQ.data} pago={pago} />
        ) : (
          <div className="p-4">
            {clienteDetalleQ.isError ? <ErrorConReintento error={clienteDetalleQ.error} onReintentar={() => clienteDetalleQ.refetch()} /> : <LoadingState label="Cargando detalle…" />}
          </div>
        )}
      </div>
    </div>
  );
}

function ErrorConReintento({ error, onReintentar }: { error: unknown; onReintentar: () => void }) {
  return (
    <div className="space-y-2">
      <ErrorState error={error} />
      <button type="button" className="btn-ghost min-h-11 w-full" onClick={onReintentar}>
        Reintentar
      </button>
    </div>
  );
}

function AbonoRegistrado({ resultado, onListo }: { resultado: NonNullable<PagoDeudaState["resultado"]>; onListo: () => void }) {
  const { abono, cliente, quedaDebiendo } = resultado;
  const vueltos = Number(abono.cambioEfectivo ?? 0);
  return (
    <div className="animate-entrar space-y-4 p-4" role="status">
      <p className="flex items-center gap-3 rounded-xl bg-pos-accentSoft p-3 text-sm font-semibold text-pos-forest">
        <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
        <span className="min-w-0 break-words">
          {cliente} abonó <span className="whitespace-nowrap tabular-nums">{money.format(abono.monto)}</span>
        </span>
      </p>
      {vueltos > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl bg-pos-infoSoft px-3 py-3 text-pos-info">
          <span className="font-semibold">Entrega de vueltos</span>
          <span className="whitespace-nowrap text-2xl font-bold tabular-nums">{money.format(vueltos)}</span>
        </div>
      )}
      <div className="flex items-center justify-between px-3">
        <span className="text-sm">{quedaDebiendo > 0 ? "Queda debiendo" : "Quedó a paz y salvo"}</span>
        {quedaDebiendo > 0 && <span className="text-xl font-bold tabular-nums text-pos-danger">{money.format(quedaDebiendo)}</span>}
      </div>
      <button type="button" className="btn-primary min-h-12 w-full text-base" onClick={onListo} autoFocus>
        Listo
      </button>
    </div>
  );
}

function ListaDeudores({
  clientes,
  cargando,
  error,
  onReintentar,
  onElegir
}: {
  clientes: Cliente[] | undefined;
  cargando: boolean;
  error: unknown;
  onReintentar: () => void;
  onElegir: (id: number) => void;
}) {
  const [busqueda, setBusqueda] = useState("");
  const visibles = useMemo(() => {
    const q = normalizarTexto(busqueda.trim());
    return (clientes ?? [])
      .filter((c) => !q || normalizarTexto(c.nombre).includes(q) || c.telefono.includes(q))
      .sort((a, b) => b.deudaTotal - a.deudaTotal);
  }, [clientes, busqueda]);

  return (
    <>
      {!!clientes?.length && (
        <Buscador className="mx-4 mt-4 shrink-0" valor={busqueda} onCambiar={setBusqueda} etiqueta="Buscar cliente con deuda" placeholder="Nombre o teléfono" autoFocus />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {cargando && <LoadingState label="Cargando clientes con deuda…" />}
        {!!error && <ErrorConReintento error={error} onReintentar={onReintentar} />}
        {clientes && visibles.length === 0 && (
          <EmptyState message={clientes.length === 0 ? "Ningún cliente tiene deuda pendiente." : "Ningún cliente coincide con la búsqueda."} />
        )}
        <ul className="grid grid-cols-1 gap-2">
          {visibles.map((c) => (
            <li key={c.id}>
              <button type="button" className="btn-ghost group w-full justify-start gap-3 px-3 py-2 text-left" onClick={() => onElegir(c.id)}>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-semibold">{c.nombre}</span>
                  <span className="block text-xs font-normal text-pos-text/80">{c.telefono}</span>
                </span>
                <span className="shrink-0 font-semibold tabular-nums text-pos-danger">{money.format(c.deudaTotal)}</span>
                <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-pos-text/80 transition-transform group-hover:translate-x-0.5" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function FormularioAbono({ cliente, pago }: { cliente: ClienteDetalle; pago: PagoDeudaState }) {
  const {
    montoEfectivo,
    montoTransferencia,
    setAbonoEfectivo,
    setAbonoTransferencia,
    abonoObservacion,
    setAbonoObservacion,
    activeDebtField,
    setActiveDebtField,
    abonoM,
    totalAbono,
    pushDebtCalcValue
  } = pago;
  const guardando = abonoM.isPending;
  const deuda = cliente.deudaTotal;
  // Mismo cálculo que FiadoService: solo el efectivo da vueltos; la transferencia no puede pasar de la deuda
  const transferenciaDeMas = montoTransferencia > deuda;
  const vueltos = transferenciaDeMas ? 0 : Math.max(0, totalAbono - deuda);
  const quedaDebiendo = Math.max(0, deuda - totalAbono);

  function pagarTodo() {
    if (activeDebtField === "EFECTIVO") setAbonoEfectivo(String(Math.max(0, deuda - montoTransferencia)));
    else setAbonoTransferencia(String(Math.max(0, deuda - montoEfectivo)));
  }

  return (
    <>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        <div className="flex items-end justify-between gap-3 rounded-xl bg-pos-bg p-3">
          <div className="min-w-0">
            <p className="break-words font-semibold">{cliente.nombre}</p>
            <p className="text-xs text-pos-text/80">{cliente.telefono}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-xs text-pos-text/80">Debe</p>
            <p className="text-xl font-bold tabular-nums text-pos-danger">{money.format(deuda)}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <CampoAbono
            id="deuda-efectivo"
            icono={Banknote}
            etiqueta="Efectivo"
            valor={montoEfectivo}
            onCambiar={setAbonoEfectivo}
            activo={activeDebtField === "EFECTIVO"}
            onActivar={() => setActiveDebtField("EFECTIVO")}
            disabled={guardando}
            error={getFieldError(abonoM.error, "montoEfectivo")}
            autoFocus
          />
          <CampoAbono
            id="deuda-transferencia"
            icono={Smartphone}
            etiqueta="Transferencia"
            valor={montoTransferencia}
            onCambiar={setAbonoTransferencia}
            activo={activeDebtField === "TRANSFERENCIA"}
            onActivar={() => setActiveDebtField("TRANSFERENCIA")}
            disabled={guardando}
            error={transferenciaDeMas ? "No puede superar la deuda." : getFieldError(abonoM.error, "montoTransferencia")}
          />
        </div>

        {/* No le quitan el foco al campo activo */}
        <div onMouseDown={(e) => e.preventDefault()}>
          <button type="button" className="btn-soft min-h-11 w-full" onClick={pagarTodo} disabled={guardando}>
            Pagar todo en {activeDebtField === "EFECTIVO" ? "efectivo" : "transferencia"}
          </button>
          {/* En el celular se usa el teclado del teléfono */}
          <TecladoMonto onTecla={pushDebtCalcValue} mostrarLimpiar={false} disabled={guardando} className="mt-2 hidden sm:grid" claseTecla="h-11" />
        </div>

        <div>
          <input
            className="input min-h-11"
            placeholder="Observación (opcional)"
            aria-label="Observación del abono"
            aria-describedby="deuda-observacion-error"
            value={abonoObservacion}
            onChange={(e) => setAbonoObservacion(e.target.value)}
            disabled={guardando}
          />
          <FieldError id="deuda-observacion-error" message={getFieldError(abonoM.error, "observacion")} />
        </div>
      </div>

      <footer className="shrink-0 space-y-2 border-t border-pos-border p-4">
        {vueltos > 0 ? (
          <div role="status" className="flex animate-entrar items-center justify-between rounded-xl bg-pos-infoSoft px-3 py-2 text-pos-info">
            <span className="font-semibold">Vueltos</span>
            <span className="text-xl font-bold tabular-nums">{money.format(vueltos)}</span>
          </div>
        ) : (
          <div className="flex items-center justify-between px-3 py-2">
            <span className="text-sm">Queda debiendo</span>
            <span className={`text-xl font-bold tabular-nums ${quedaDebiendo > 0 ? "text-pos-danger" : "text-pos-forest"}`}>
              {money.format(quedaDebiendo)}
            </span>
          </div>
        )}
        {abonoM.isError && (
          <ErrorState message={getErrorMessageExcept(abonoM.error, ["montoEfectivo", "montoTransferencia", "observacion"])} />
        )}
        <button
          type="button"
          className="btn-primary min-h-12 w-full text-base font-semibold tabular-nums"
          aria-busy={guardando}
          disabled={totalAbono <= 0 || transferenciaDeMas || guardando}
          onClick={() => abonoM.mutate()}
        >
          {guardando ? "Guardando…" : totalAbono > 0 ? `Registrar abono · ${money.format(Math.min(totalAbono, deuda))}` : "Registrar abono"}
        </button>
      </footer>
    </>
  );
}

function CampoAbono({
  id,
  icono: Icono,
  etiqueta,
  valor,
  onCambiar,
  activo,
  onActivar,
  disabled,
  error,
  autoFocus
}: {
  id: string;
  icono: LucideIcon;
  etiqueta: string;
  valor: number;
  onCambiar: (valor: string) => void;
  activo: boolean;
  onActivar: () => void;
  disabled: boolean;
  error?: string | null;
  autoFocus?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="label flex items-center gap-1.5">
        <Icono size={18} aria-hidden="true" />
        {etiqueta}
      </label>
      <input
        id={id}
        className={`input h-12 text-right text-lg font-semibold tabular-nums ${activo ? "border-pos-forest" : ""}`}
        placeholder="$ 0"
        value={formatCurrencyInput(valor)}
        onChange={(e) => onCambiar(e.target.value.replace(/\D/g, "").slice(0, MAX_DIGITOS) || "0")}
        onFocus={onActivar}
        inputMode="numeric"
        autoComplete="off"
        aria-describedby={`${id}-error`}
        disabled={disabled}
        autoFocus={autoFocus}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

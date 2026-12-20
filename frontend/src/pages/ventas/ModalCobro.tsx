import { useEffect, useState } from "react";
import { ChevronLeft, X } from "lucide-react";
import { ErrorState } from "../../shared/EstadosVista";
import { getErrorMessageExcept, money } from "../../shared/utils";
import type { Cliente } from "../../types";
import { BotonAgregarPago, BotonCobro } from "./BotonCobro";
import { PanelPago } from "./PanelPago";
import { AvisoFiado, CifraPendiente, DetallePedido, FranjaVueltos, ListaPagos, ListaPedido } from "./ResumenCobro";
import type { CartItem } from "./tipos";
import { useCobro } from "./useCobro";

const MEDIA_MOVIL = "(max-width: 767px)";

/** true por debajo de md (768 px): el cobro pasa a pantalla completa. */
function useEsMovil(): boolean {
  const [movil, setMovil] = useState(() => window.matchMedia(MEDIA_MOVIL).matches);
  useEffect(() => {
    const mq = window.matchMedia(MEDIA_MOVIL);
    const onChange = () => setMovil(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return movil;
}

type Props = {
  total: number;
  cart: CartItem[];
  descuentoValor: number;
  /** Quien cobra (nombre para mostrar). */
  usuario: string;
  modoFiado: boolean;
  selectedCliente: Cliente | null;
  esDomi: boolean;
  datosDomicilioValidos: boolean;
  guardando: boolean;
  error: unknown;
  onClose: () => void;
  /** Registra la venta con el efectivo recibido (incluye vueltos) y la transferencia. */
  onFinalizar: (efectivo: number, transferencia: number) => void;
};

/**
 * Cobro de la venta (CAJA y MESERO). Escritorio/tablet: modal de dos columnas con
 * teclado en pantalla. Móvil: pantalla completa con el teclado del celular y el botón
 * principal fijo abajo. El estado vive en useCobro.
 */
export function ModalCobro({
  total,
  cart,
  descuentoValor,
  usuario,
  modoFiado,
  selectedCliente,
  esDomi,
  datosDomicilioValidos,
  guardando,
  error,
  onClose,
  onFinalizar
}: Props) {
  const movil = useEsMovil();
  const cobro = useCobro({ total, modoFiado, onFinalizar });
  const items = cart.reduce((n, i) => n + i.cantidad, 0);
  const bloqueado = esDomi && !datosDomicilioValidos;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !guardando) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [guardando, onClose]);

  const avisos = (
    <>
      {bloqueado && (
        <p className="text-xs text-pos-warning">Revisa telefono, direccion y valor de domicilio antes de continuar.</p>
      )}
      {!!error && <ErrorState message={getErrorMessageExcept(error, [])} />}
    </>
  );

  // En fiado "Confirmar fiado" abona también lo escrito: el aviso ya lo cuenta
  const abonoFiado = Math.min(total, cobro.pagado + cobro.monto);
  const fiado = modoFiado && (
    <AvisoFiado cliente={selectedCliente} total={total} pagado={abonoFiado} pendiente={Math.max(0, total - abonoFiado)} />
  );

  if (movil) {
    return (
      <div className="fixed inset-0 z-50 flex flex-col bg-pos-card" role="dialog" aria-modal="true" aria-labelledby="titulo-cobro">
        <div className="flex-1 overflow-y-auto">
          <div className="space-y-3 bg-pos-bg p-4">
            <header className="flex items-center gap-2">
              <button
                type="button"
                className="btn-ghost inline-flex min-h-11 min-w-11 items-center justify-center p-1"
                aria-label="Volver al pedido"
                onClick={onClose}
                disabled={guardando}
              >
                <ChevronLeft size={18} />
              </button>
              <h2 id="titulo-cobro" className="text-lg font-semibold text-pos-forest">
                Cobrar pedido
              </h2>
            </header>

            <DetallePedido cart={cart} descuentoValor={descuentoValor} usuario={usuario} />

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-pos-muted">Total</p>
                <p className="text-3xl font-bold tabular-nums text-pos-forest">{money.format(total)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-pos-muted">Pendiente</p>
                <CifraPendiente pendiente={cobro.pendiente} className="text-xl" />
              </div>
            </div>

            <FranjaVueltos vueltos={cobro.vueltos} />
            {fiado}
            <ListaPagos pagos={cobro.pagos} onQuitar={cobro.quitarPago} disabled={guardando} compacta />
          </div>

          <div className="space-y-3 p-4">
            <PanelPago cobro={cobro} disabled={guardando} conTeclado={false} />
            {avisos}
          </div>
        </div>

        <div className="border-t border-pos-border bg-pos-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="space-y-2">
            <BotonAgregarPago boton={cobro.agregar} onClick={cobro.agregarPago} guardando={guardando} />
            <BotonCobro boton={cobro.finalizar} onClick={cobro.finalizarVenta} guardando={guardando} bloqueado={bloqueado} />
          </div>
        </div>
      </div>
    );
  }

  // Escritorio/tablet: el modal nunca supera el viewport. Cada columna es flex-col con
  // min-h-0: el centro hace scroll si hace falta y las acciones quedan siempre visibles.
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-cobro"
    >
      <div className="card flex max-h-[calc(100dvh-2rem)] w-full max-w-4xl overflow-hidden p-0">
        {/* Izquierda: resumen */}
        <div className="flex min-h-0 w-1/2 flex-col bg-pos-bg">
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5 pb-3">
            <header className="shrink-0">
              <h2 id="titulo-cobro" className="text-xl font-semibold text-pos-forest">
                Cobrar pedido
              </h2>
              <p className="text-sm text-pos-muted">
                {items} {items === 1 ? "ítem" : "ítems"}
                {usuario ? ` · ${usuario}` : ""}
              </p>
            </header>

            <div className="shrink-0">
              <p className="text-sm text-pos-muted">Total</p>
              <p className="text-3xl font-bold tabular-nums text-pos-forest">{money.format(total)}</p>
            </div>

            <ListaPedido cart={cart} descuentoValor={descuentoValor} />
            {fiado && <div className="shrink-0">{fiado}</div>}
            <div className="shrink-0">
              <ListaPagos pagos={cobro.pagos} onQuitar={cobro.quitarPago} disabled={guardando} compacta />
            </div>
          </div>

          <div className="shrink-0 space-y-3 border-t border-pos-border p-5 pt-3">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-pos-muted">Pagado</dt>
                <dd className="font-semibold tabular-nums">{money.format(cobro.pagado)}</dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-pos-muted">Pendiente</dt>
                <dd>
                  <CifraPendiente pendiente={cobro.pendiente} className="text-lg" />
                </dd>
              </div>
            </dl>
            <FranjaVueltos vueltos={cobro.vueltos} />
            {avisos}
            <div className="grid grid-cols-3 items-start gap-2">
              <button type="button" className="btn-ghost min-h-12" onClick={onClose} disabled={guardando}>
                Cancelar
              </button>
              <BotonCobro
                boton={cobro.finalizar}
                onClick={cobro.finalizarVenta}
                guardando={guardando}
                bloqueado={bloqueado}
                className="col-span-2"
              />
            </div>
          </div>
        </div>

        {/* Derecha: agregar un pago */}
        <div className="flex min-h-0 w-1/2 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-3">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold [@media(max-height:700px)]:sr-only">Agregar un pago</h3>
              <button
                type="button"
                className="btn-ghost ml-auto inline-flex h-10 w-10 items-center justify-center p-0"
                aria-label="Cerrar"
                onClick={onClose}
                disabled={guardando}
              >
                <X size={18} />
              </button>
            </div>
            <PanelPago cobro={cobro} disabled={guardando} conTeclado />
          </div>
          <div className="shrink-0 border-t border-pos-border p-5 pt-3">
            <BotonAgregarPago boton={cobro.agregar} onClick={cobro.agregarPago} guardando={guardando} />
          </div>
        </div>
      </div>
    </div>
  );
}

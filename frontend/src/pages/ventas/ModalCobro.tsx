import { useEffect } from "react";
import { ChevronLeft } from "lucide-react";
import { ErrorState } from "../../shared/EstadosVista";
import { useMediaQuery } from "../../shared/hooks/useMediaQuery";
import { getErrorMessageExcept, money } from "../../shared/utils";
import type { Cliente } from "../../types";
import { BotonAgregarPago, BotonCobro } from "./BotonCobro";
import { PanelPago } from "./PanelPago";
import { CuentaFiado, CifraPendiente, DetallePedido, FranjaVueltos, ListaPagos, ListaPedido } from "./ResumenCobro";
import { contarItems, type CartItem } from "./tipos";
import { useCobro } from "./useCobro";

/** true por debajo de md (768 px): el cobro pasa a pantalla completa. */
const useEsMovil = () => useMediaQuery("(max-width: 767px)");

type Props = {
  titulo?: string;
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
  titulo = "Cobrar pedido",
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
  const items = contarItems(cart);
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
        <p className="text-xs font-semibold text-pos-danger">Revisa teléfono, dirección y valor de domicilio antes de continuar.</p>
      )}
      {!!error && <ErrorState message={getErrorMessageExcept(error, [])} />}
    </>
  );

  // En fiado no hay "pendiente por pagar": lo reemplaza la cuenta del cliente
  const fiado = modoFiado && <CuentaFiado cliente={selectedCliente} abono={cobro.pagadoVista} queda={cobro.pendienteVista} />;

  if (movil) {
    return (
      <div className="fixed inset-0 z-50 !mt-0 flex animate-entrar flex-col bg-pos-card" role="dialog" aria-modal="true" aria-labelledby="titulo-cobro">
        <div className="flex-1 overflow-y-auto">
          <div className="space-y-3 bg-pos-bg p-4">
            <header className="flex items-center gap-2">
              <button
                type="button"
                className="btn-ghost h-11 w-11 p-0"
                aria-label="Volver al pedido"
                onClick={onClose}
                disabled={guardando}
              >
                <ChevronLeft size={18} />
              </button>
              <h2 id="titulo-cobro" className="text-lg font-semibold text-pos-forest">
                {titulo}
              </h2>
            </header>

            <DetallePedido cart={cart} descuentoValor={descuentoValor} usuario={usuario} plegado={modoFiado} />

            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-pos-text/80">Total</p>
                <p className="text-3xl font-bold tabular-nums text-pos-forest">{money.format(total)}</p>
              </div>
              {!modoFiado && (
                <div className="text-right">
                  <p className="text-xs text-pos-text/80">Pendiente</p>
                  <CifraPendiente pendiente={cobro.pendienteVista} className="text-xl" />
                </div>
              )}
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
      className="fixed inset-0 z-50 !mt-0 flex animate-aparecer items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-cobro"
    >
      <div className="card flex animate-entrar max-h-[calc(100dvh-2rem)] w-full max-w-4xl overflow-hidden p-0">
        {/* Izquierda: resumen */}
        <div className="flex min-h-0 w-1/2 flex-col bg-pos-bg">
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-5 pb-3">
            <header className="shrink-0">
              <h2 id="titulo-cobro" className="text-lg font-semibold text-pos-forest">
                {titulo}
              </h2>
              <p className="text-sm text-pos-text/80">
                {items} {items === 1 ? "ítem" : "ítems"}
                {usuario ? ` · ${usuario}` : ""}
              </p>
            </header>

            <div className="shrink-0">
              <p className="text-sm text-pos-text/80">Total</p>
              <p className="text-3xl font-bold tabular-nums text-pos-forest">{money.format(total)}</p>
            </div>

            <ListaPedido cart={cart} descuentoValor={descuentoValor} />
            {fiado && <div className="shrink-0">{fiado}</div>}
            <div className="shrink-0">
              <ListaPagos pagos={cobro.pagos} onQuitar={cobro.quitarPago} disabled={guardando} compacta />
            </div>
          </div>

          <div className="shrink-0 space-y-3 border-t border-pos-border p-5 pt-3">
            {!modoFiado && (
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt>Pagado</dt>
                  <dd className="font-semibold tabular-nums">{money.format(cobro.pagadoVista)}</dd>
                </div>
                <div className="flex items-baseline justify-between">
                  <dt>Pendiente</dt>
                  <dd>
                    <CifraPendiente pendiente={cobro.pendienteVista} className="text-lg" />
                  </dd>
                </div>
              </dl>
            )}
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
                conAyuda={false}
                className="col-span-2"
              />
            </div>
          </div>
        </div>

        {/* Derecha: agregar un pago */}
        <div className="flex min-h-0 w-1/2 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto p-5 pb-3">
            <h3 className="mb-3 text-lg font-semibold [@media(max-height:700px)]:sr-only">{modoFiado ? "Abono (opcional)" : "Agregar un pago"}</h3>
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

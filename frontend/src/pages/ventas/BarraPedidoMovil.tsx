import { useEffect, useRef, type ReactNode } from "react";
import { ChevronUp } from "lucide-react";
import { useSalida } from "../../shared/hooks";
import { money } from "../../shared/utils";

type Props = {
  totalItems: number;
  total: number;
  abierto: boolean;
  onAbrir: () => void;
  onCerrar: () => void;
  /** Si se pasa, la barra muestra "Cobrar" directo (caja y mesero en salón). */
  onCobrar?: () => void;
  cobrando?: boolean;
  /** Hay un modal sobre la hoja: Escape lo cierra a él, no a la hoja. */
  modalEncima: boolean;
  /** El resumen del pedido que se muestra en la hoja inferior. */
  children: ReactNode;
};

/** Celular/tablet: barra fija con ítems y total; abre el resumen como hoja inferior. */
export function BarraPedidoMovil({ totalItems, total, abierto, onAbrir, onCerrar, onCobrar, cobrando, modalEncima, children }: Props) {
  const { montado, saliendo } = useSalida(abierto);
  const botonAbrirRef = useRef<HTMLButtonElement>(null);
  const hojaRef = useRef<HTMLDivElement>(null);

  // El foco entra a la hoja al abrirla y vuelve al botón al cerrarla
  useEffect(() => {
    if (!abierto) return;
    const boton = botonAbrirRef.current;
    hojaRef.current?.focus();
    return () => boton?.focus();
  }, [abierto]);

  useEffect(() => {
    if (!abierto || modalEncima) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCerrar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, modalEncima, onCerrar]);

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-pos-border bg-pos-card px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-pos">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <button
            ref={botonAbrirRef}
            type="button"
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl px-2 text-left transition hover:bg-pos-bg active:bg-pos-accentSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest"
            onClick={onAbrir}
            aria-haspopup="dialog"
            aria-expanded={abierto}
          >
            <ChevronUp size={18} className="shrink-0 text-pos-muted" />
            <span className="min-w-0">
              <span className="block text-xs text-pos-text/80 tabular-nums">
                {totalItems} {totalItems === 1 ? "ítem" : "ítems"} · Ver pedido
              </span>
              <span className="block text-lg font-bold tabular-nums text-pos-forest">{money.format(total)}</span>
            </span>
          </button>
          {onCobrar && (
            <button type="button" className="btn-primary min-h-11 shrink-0 px-6" onClick={onCobrar} aria-busy={cobrando} disabled={cobrando || totalItems === 0}>
              {cobrando ? "Enviando…" : "Cobrar"}
            </button>
          )}
        </div>
      </div>

      {montado && (
        <div
          className={`fixed inset-0 z-40 flex items-end bg-black/40 ${
            saliendo ? "pointer-events-none animate-desvanecer" : "animate-aparecer"
          }`}
          onClick={onCerrar}
        >
          <div
            ref={hojaRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-resumen-pedido"
            className={`flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-2xl bg-pos-card shadow-pos outline-none ${
              saliendo ? "animate-bajar" : "animate-subir"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {children}
          </div>
        </div>
      )}
    </>
  );
}

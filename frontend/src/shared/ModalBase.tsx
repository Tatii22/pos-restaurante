import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type Props = {
  titulo: string;
  idTitulo: string;
  children: ReactNode;
  /** Si se pasa, el modal se cierra con Escape y al tocar el fondo. */
  onClose?: () => void;
  /** Ancho máximo (clase de Tailwind). */
  ancho?: string;
  /** Muestra la X arriba a la derecha (necesita onClose). */
  conBotonCerrar?: boolean;
};

/** Contenedor de modales (patrón de diseno-pos): toma el foco al abrir y lo devuelve al cerrar. */
export function ModalBase({ titulo, idTitulo, children, onClose, ancho = "max-w-md", conBotonCerrar = false }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Se lee al pintar: en el efecto, un hijo con autoFocus ya se habría quedado con el foco
  const focoPrevio = useRef(document.activeElement);

  useEffect(() => {
    const previo = focoPrevio.current;
    if (!panelRef.current?.contains(document.activeElement)) panelRef.current?.focus();
    return () => {
      if (previo instanceof HTMLElement && previo.isConnected) previo.focus();
    };
  }, []);

  useEffect(() => {
    if (!onClose) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      // !mt-0: dentro de un space-y-* el margen dejaría una franja sin oscurecer arriba
      className="fixed inset-0 z-50 !mt-0 flex animate-aparecer items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitulo}
      onClick={(e) => {
        if (onClose && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`card max-h-[calc(100dvh-2rem)] w-full animate-entrar overflow-y-auto p-5 outline-none sm:p-6 ${ancho}`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={idTitulo} className="text-lg font-semibold text-pos-forest">
            {titulo}
          </h2>
          {conBotonCerrar && onClose && (
            <button type="button" aria-label="Cerrar" className="btn -mr-2 -mt-2 h-11 w-11 shrink-0 p-0 hover:bg-pos-bg" onClick={onClose}>
              <X size={18} />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

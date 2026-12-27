import { useEffect, type ReactNode } from "react";

type Props = {
  titulo: string;
  idTitulo: string;
  children: ReactNode;
  /** Si se pasa, el modal se cierra con Escape y al tocar el fondo. */
  onClose?: () => void;
};

/** Contenedor de los modales de la página Meseros (patrón de diseno-pos). */
export function ModalBase({ titulo, idTitulo, children, onClose }: Props) {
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
      className="fixed inset-0 z-50 flex animate-aparecer items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={idTitulo}
      onClick={(e) => {
        if (onClose && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="card max-h-[calc(100dvh-2rem)] w-full max-w-md animate-entrar overflow-y-auto p-5 sm:p-6">
        <h2 id={idTitulo} className="text-lg font-semibold text-pos-forest">
          {titulo}
        </h2>
        {children}
      </div>
    </div>
  );
}

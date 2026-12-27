import { Plus } from "lucide-react";
import type { BotonAgregar, BotonFinalizar } from "./useCobro";

type PropsFinalizar = {
  boton: BotonFinalizar;
  onClick: () => void;
  guardando: boolean;
  /** Bloqueo externo (p. ej. datos de domicilio inválidos). */
  bloqueado?: boolean;
  /** Muestra bajo el botón por qué está deshabilitado. */
  conAyuda?: boolean;
  className?: string;
};

/** "Finalizar venta" / "Confirmar fiado": el único .btn-primary del cobro. */
export function BotonCobro({ boton, onClick, guardando, bloqueado = false, conAyuda = true, className = "" }: PropsFinalizar) {
  const ayudaId = "cobro-ayuda-finalizar";
  return (
    <div className={className}>
      <button
        type="button"
        className="btn-primary min-h-12 w-full whitespace-nowrap px-4 text-base font-semibold"
        onClick={onClick}
        aria-busy={guardando}
        disabled={guardando || bloqueado || !boton.habilitado}
        aria-describedby={boton.ayuda ? ayudaId : undefined}
      >
        {guardando ? "Guardando…" : boton.etiqueta}
      </button>
      {boton.ayuda && (
        <p id={ayudaId} className={conAyuda ? "mt-1 text-center text-xs font-semibold tabular-nums text-pos-text" : "sr-only"}>
          {boton.ayuda}
        </p>
      )}
    </div>
  );
}

/** "Agregar efectivo · $X" / "Pago completo": siempre visible, estilo suave. */
export function BotonAgregarPago({
  boton,
  onClick,
  guardando,
  className = ""
}: {
  boton: BotonAgregar;
  onClick: () => void;
  guardando: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`btn-soft inline-flex min-h-11 w-full items-center justify-center gap-2 whitespace-nowrap px-3 font-semibold tabular-nums text-pos-forest ${className}`}
      onClick={onClick}
      disabled={guardando || !boton.habilitado}
    >
      <Plus size={18} aria-hidden="true" />
      {boton.etiqueta}
    </button>
  );
}

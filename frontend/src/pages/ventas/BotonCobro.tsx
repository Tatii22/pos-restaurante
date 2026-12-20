import type { AccionCobro } from "./useCobro";

type Props = {
  accion: AccionCobro;
  onClick: () => void;
  guardando: boolean;
  /** Bloqueo externo (p. ej. datos de domicilio inválidos o fiado sin cliente). */
  bloqueado?: boolean;
  className?: string;
};

/** Botón principal del cobro: su texto y efecto dependen del estado (ver useCobro). */
export function BotonCobro({ accion, onClick, guardando, bloqueado = false, className = "" }: Props) {
  return (
    <button
      type="button"
      className={`btn-primary min-h-12 whitespace-nowrap px-4 text-base font-semibold tabular-nums ${className}`}
      onClick={onClick}
      disabled={guardando || bloqueado || accion.tipo === "FALTA"}
    >
      {guardando ? "Guardando…" : accion.etiqueta}
    </button>
  );
}

import { Delete } from "lucide-react";
import { money } from "./utils";

const TECLAS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "000", "0", "<"];

/** Aplica una tecla del teclado ("C" limpia, "<" borra) a un monto escrito como texto. */
export function aplicarTeclaMonto(actual: string, tecla: string): string {
  if (tecla === "C") return "0";
  if (tecla === "<") return actual.length <= 1 ? "0" : actual.slice(0, -1);
  if (actual === "0") return tecla;
  return actual + tecla;
}

type Props = {
  onTecla: (tecla: string) => void;
  /** Si se pasa, muestra arriba el botón "Pagar exacto (faltante)". */
  faltante?: number;
  onPagarExacto?: () => void;
  pagarExactoDisabled?: boolean;
  /** Muestra la fila "Limpiar" debajo (por defecto sí). */
  mostrarLimpiar?: boolean;
  disabled?: boolean;
  className?: string;
  /** Alto de las teclas (por defecto min-h-12, 48 px). */
  claseTecla?: string;
};

/** Teclado numérico de los modales de cobro (ventas y domicilios). */
export function TecladoMonto({
  onTecla,
  faltante,
  onPagarExacto,
  pagarExactoDisabled,
  mostrarLimpiar = true,
  disabled,
  className = "mt-3",
  claseTecla = "min-h-12"
}: Props) {
  return (
    <div className={`grid grid-cols-3 gap-2 ${className}`}>
      {onPagarExacto && (
        <button className="btn-soft col-span-3" onClick={onPagarExacto} disabled={pagarExactoDisabled || disabled}>
          Pagar exacto ({money.format(faltante ?? 0)})
        </button>
      )}
      {TECLAS.map((k) => (
        <button
          key={k}
          type="button"
          className={`btn-ghost inline-flex items-center justify-center py-0 text-lg font-semibold tabular-nums ${claseTecla}`}
          onClick={() => onTecla(k)}
          disabled={disabled}
          aria-label={k === "<" ? "Borrar" : undefined}
        >
          {k === "<" ? <Delete size={18} /> : k}
        </button>
      ))}
      {mostrarLimpiar && (
        <button className="btn-ghost col-span-3" onClick={() => onTecla("C")} disabled={disabled}>
          Limpiar
        </button>
      )}
    </div>
  );
}

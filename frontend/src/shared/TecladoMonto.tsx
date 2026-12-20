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
  /** Monto que falta por pagar; se muestra en el botón "Pagar exacto". */
  faltante: number;
  onPagarExacto: () => void;
  pagarExactoDisabled?: boolean;
  onTecla: (tecla: string) => void;
};

/** Teclado numérico de los modales de cobro (ventas y domicilios). */
export function TecladoMonto({ faltante, onPagarExacto, pagarExactoDisabled, onTecla }: Props) {
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      <button className="btn-soft col-span-3" onClick={onPagarExacto} disabled={pagarExactoDisabled}>
        Pagar exacto ({money.format(faltante)})
      </button>
      {TECLAS.map((k) => (
        <button key={k} className="btn-ghost" onClick={() => onTecla(k)}>
          {k}
        </button>
      ))}
      <button className="btn-ghost col-span-3" onClick={() => onTecla("C")}>
        Limpiar
      </button>
    </div>
  );
}

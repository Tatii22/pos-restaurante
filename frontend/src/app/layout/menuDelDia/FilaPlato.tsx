import { Check, Minus, Plus } from "lucide-react";
import type { Producto } from "../../../shared/types";
import { money } from "../../../shared/utils";

type Props = {
  plato: Producto;
  /** undefined: no está elegido. */
  porciones: string | undefined;
  /** Se intentó empezar a vender sin ponerle porciones. */
  marcarFaltante: boolean;
  disabled: boolean;
  onElegir: () => void;
  onQuitar: () => void;
  onPorciones: (porciones: string) => void;
};

/** Id del campo de porciones de un plato, para poder enfocarlo. */
export const idPorciones = (platoId: number) => `porciones-${platoId}`;

/** Un plato: tocarlo lo elige o lo quita; elegido, muestra sus porciones al lado. */
export function FilaPlato({ plato, porciones, marcarFaltante, disabled, onElegir, onQuitar, onPorciones }: Props) {
  const elegido = porciones !== undefined;
  const cantidad = Number(porciones) || 0;
  const faltan = marcarFaltante && cantidad === 0;

  return (
    <li
      className={`flex min-h-[4.25rem] items-stretch rounded-xl border transition-colors ${
        elegido ? "border-pos-forest bg-pos-accentSoft/50" : "border-pos-border bg-pos-card"
      }`}
    >
      <button
        type="button"
        aria-pressed={elegido}
        disabled={disabled}
        className={`pulsable flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest disabled:cursor-not-allowed ${
          elegido ? "" : "hover:bg-pos-bg"
        }`}
        onClick={elegido ? onQuitar : onElegir}
      >
        <span
          aria-hidden="true"
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 transition-colors ${
            elegido ? "border-pos-forest bg-pos-forest text-white" : "border-pos-text/50 bg-pos-card"
          }`}
        >
          {elegido && <Check size={16} strokeWidth={3} />}
        </span>
        <span className="min-w-0">
          <span className="block break-words text-sm font-medium leading-snug">{plato.nombre}</span>
          <span className="block text-xs tabular-nums text-pos-text/80">{money.format(Number(plato.precio))}</span>
        </span>
      </button>

      {elegido && plato.contarPorciones === false && (
        <span className="flex shrink-0 items-center pr-3 text-xs text-pos-text/80">Sin contar</span>
      )}
      {elegido && plato.contarPorciones !== false && (
        <div role="group" aria-label={`Porciones de ${plato.nombre}`} className="flex shrink-0 flex-col items-center justify-center pr-1">
          <div className="flex items-center">
            <button
              type="button"
              className="btn h-11 w-11 p-0 hover:bg-pos-card"
              aria-label={`Una porción menos de ${plato.nombre}`}
              disabled={disabled || cantidad <= 1}
              onClick={() => onPorciones(String(cantidad - 1))}
            >
              <Minus size={18} />
            </button>
            <input
              id={idPorciones(plato.id)}
              className={`input h-11 w-14 px-1 text-center font-semibold tabular-nums ${faltan ? "border-pos-danger" : ""}`}
              inputMode="numeric"
              autoComplete="off"
              aria-label={`Porciones de ${plato.nombre}`}
              aria-invalid={faltan}
              disabled={disabled}
              value={porciones}
              // Al tocarlo se escribe encima, sin borrar antes
              onFocus={(e) => e.target.select()}
              onChange={(e) => onPorciones(e.target.value)}
            />
            <button
              type="button"
              className="btn h-11 w-11 p-0 hover:bg-pos-card"
              aria-label={`Una porción más de ${plato.nombre}`}
              disabled={disabled || cantidad >= 9999}
              onClick={() => onPorciones(String(cantidad + 1))}
            >
              <Plus size={18} />
            </button>
          </div>
          <span aria-hidden="true" className={`pb-1 text-xs ${faltan ? "font-medium text-pos-danger" : "text-pos-text/80"}`}>
            {faltan ? "Falta la cantidad" : "porciones"}
          </span>
        </div>
      )}
    </li>
  );
}

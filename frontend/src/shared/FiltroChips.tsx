import type { ReactNode } from "react";

type Props<T extends string> = {
  /** Nombre accesible del grupo, p. ej. "Filtrar por estado". */
  etiqueta: string;
  opciones: { id: T; etiqueta: string; cantidad: number }[];
  valor: T;
  onCambiar: (valor: T) => void;
  /** Botones extra al final (p. ej. "Limpiar filtros"). */
  children?: ReactNode;
};

/** Filtro de una opción con la cantidad de cada una. */
export function FiltroChips<T extends string>({ etiqueta, opciones, valor, onCambiar, children }: Props<T>) {
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={valor === o.id}
          className={`min-h-11 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest sm:px-4 ${
            valor === o.id
              ? "border-pos-forest bg-pos-accentSoft text-pos-forest"
              : "border-pos-border bg-pos-card text-pos-text hover:bg-pos-bg"
          }`}
          onClick={() => onCambiar(o.id)}
        >
          {o.etiqueta} <span className="tabular-nums">({o.cantidad})</span>
        </button>
      ))}
      {children}
    </div>
  );
}

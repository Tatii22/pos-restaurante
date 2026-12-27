type Props<T extends string> = {
  etiqueta: string;
  opciones: readonly { id: T; etiqueta: string }[];
  valor: T;
  onCambiar: (valor: T) => void;
};

/** Pestañas en una sola barra; en el celular se reparten el ancho. */
export function Pestanas<T extends string>({ etiqueta, opciones, valor, onCambiar }: Props<T>) {
  return (
    <div className="flex w-full flex-wrap rounded-xl border border-pos-border bg-pos-card p-1 sm:inline-flex sm:w-auto" role="tablist" aria-label={etiqueta}>
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={valor === o.id}
          className={`pulsable min-h-11 flex-1 whitespace-nowrap rounded-lg px-2 sm:px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest sm:flex-none ${
            valor === o.id ? "bg-pos-accentSoft text-pos-text" : "text-pos-text/80 hover:bg-pos-bg"
          }`}
          onClick={() => onCambiar(o.id)}
        >
          {o.etiqueta}
        </button>
      ))}
    </div>
  );
}

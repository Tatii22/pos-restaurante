import { Search, X } from "lucide-react";

type Props = {
  valor: string;
  onCambiar: (valor: string) => void;
  /** Nombre accesible del campo. */
  etiqueta: string;
  placeholder: string;
  className?: string;
  autoFocus?: boolean;
};

/** Campo de búsqueda con botón para borrar; la lista la filtra quien lo usa. */
export function Buscador({ valor, onCambiar, etiqueta, placeholder, className = "", autoFocus }: Props) {
  return (
    <div className={`relative ${className}`}>
      <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pos-muted" />
      <input
        className="input min-h-11 pl-10 pr-11"
        placeholder={placeholder}
        aria-label={etiqueta}
        value={valor}
        onChange={(e) => onCambiar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onCambiar("");
        }}
        maxLength={60}
        autoComplete="off"
        autoFocus={autoFocus}
      />
      {valor && (
        <button
          type="button"
          aria-label="Borrar búsqueda"
          className="btn absolute right-0 top-0 h-11 w-11 p-0"
          onClick={() => onCambiar("")}
        >
          <X size={18} />
        </button>
      )}
    </div>
  );
}

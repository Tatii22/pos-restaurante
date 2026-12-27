type Props = {
  activo: boolean;
  onCambiar: (activo: boolean) => void;
  /** Nombre accesible: qué se prende o apaga. */
  etiqueta: string;
  disabled?: boolean;
};

/** Interruptor de sí/no con área táctil de 44 px. */
export function Interruptor({ activo, onCambiar, etiqueta, disabled }: Props) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      title={etiqueta}
      className="group inline-flex h-11 w-14 shrink-0 items-center justify-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest disabled:cursor-not-allowed"
      onClick={() => onCambiar(!activo)}
      disabled={disabled}
    >
      <span aria-hidden="true" className="flex h-6 w-11 items-center rounded-full bg-pos-text/50 p-0.5 transition-colors group-aria-checked:bg-pos-forest">
        <span className="h-5 w-5 rounded-full bg-white shadow-sm transition-transform group-active:scale-90 group-aria-checked:translate-x-5" />
      </span>
    </button>
  );
}

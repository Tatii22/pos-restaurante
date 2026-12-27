import { useEffect, useRef } from "react";
import { TecladoMonto } from "../../shared/TecladoMonto";
import { formatCurrencyInput, money } from "../../shared/utils";
import { ETIQUETA_METODO, IconoMetodo } from "./ResumenCobro";
import type { EstadoCobro, MetodoPago } from "./useCobro";

const METODOS: MetodoPago[] = ["EFECTIVO", "TRANSFERENCIA"];

/** En pantallas bajas (< 700 px de alto) las teclas bajan a 44 px. */
const ALTO_TECLA = "h-12 [@media(max-height:700px)]:h-11";

type Props = {
  cobro: EstadoCobro;
  disabled: boolean;
  /** Escritorio: teclado en pantalla. Móvil: el teclado del celular. */
  conTeclado: boolean;
};

/**
 * Método, monto (teclado físico, del celular o en pantalla), montos rápidos y teclado.
 * El botón de agregar pago lo pone ModalCobro, fijo abajo.
 */
export function PanelPago({ cobro, disabled, conTeclado }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Foco en el monto al abrir, al cambiar de método y tras agregar un pago (sin seleccionar texto)
  useEffect(() => {
    if (!disabled) inputRef.current?.focus();
  }, [cobro.foco, disabled]);

  const etiqueta = cobro.metodo === "EFECTIVO" ? "Recibido en efectivo" : "Monto de la transferencia";
  const exacto = cobro.pendiente;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Método de pago">
        {METODOS.map((m) => {
          const activo = cobro.metodo === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={activo}
              className={`pulsable inline-flex h-12 items-center justify-center gap-2 rounded-xl px-3 font-semibold ${
                activo
                  ? "border border-pos-forest bg-pos-accentSoft text-pos-forest ring-1 ring-pos-forest"
                  : "border border-pos-border bg-pos-card text-pos-text hover:bg-pos-bg"
              }`}
              onClick={() => cobro.setMetodo(m)}
              disabled={disabled}
            >
              <IconoMetodo metodo={m} />
              {ETIQUETA_METODO[m]}
            </button>
          );
        })}
      </div>

      <div>
        <label htmlFor="cobro-monto" className="label">
          {etiqueta}
        </label>
        <input
          id="cobro-monto"
          ref={inputRef}
          className="input mt-1 h-14 text-right text-3xl font-semibold tabular-nums placeholder:text-pos-muted"
          inputMode="numeric"
          autoComplete="off"
          placeholder="$ 0"
          value={formatCurrencyInput(cobro.montoTexto)}
          onChange={(e) => cobro.escribir(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              cobro.enter();
            }
          }}
          disabled={disabled}
          aria-describedby={cobro.avisoRecorte ? "cobro-aviso-recorte" : undefined}
        />
        {cobro.avisoRecorte && (
          <p id="cobro-aviso-recorte" className="mt-1 text-xs text-pos-warning">
            {cobro.avisoRecorte}
          </p>
        )}
      </div>

      {/* Montos rápidos y teclado no le quitan el foco al campo: Enter sigue funcionando */}
      {exacto > 0 && (
        <div className="grid grid-cols-4 gap-2" onMouseDown={(e) => e.preventDefault()}>
          <button
            type="button"
            className="btn-soft h-11 whitespace-nowrap px-1 py-0 text-sm font-semibold"
            onClick={() => cobro.usarMonto(exacto)}
            disabled={disabled}
          >
            Exacto
          </button>
          {cobro.rapidos.map((m) => (
            <button
              key={m}
              type="button"
              className="btn-ghost h-11 whitespace-nowrap px-1 py-0 text-sm font-semibold tabular-nums"
              onClick={() => cobro.usarMonto(m)}
              disabled={disabled}
            >
              {money.format(m)}
            </button>
          ))}
        </div>
      )}

      {conTeclado && (
        <div onMouseDown={(e) => e.preventDefault()}>
          <TecladoMonto
            onTecla={cobro.tecla}
            mostrarLimpiar={false}
            disabled={disabled}
            className=""
            claseTecla={ALTO_TECLA}
          />
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef } from "react";
import { TecladoMonto } from "../../shared/TecladoMonto";
import { formatCurrencyInput, money } from "../../shared/utils";
import { BotonAgregarPago } from "./BotonCobro";
import { ETIQUETA_METODO, IconoMetodo } from "./ResumenCobro";
import type { EstadoCobro, MetodoPago } from "./useCobro";

const METODOS: MetodoPago[] = ["EFECTIVO", "TRANSFERENCIA"];

type Props = {
  cobro: EstadoCobro;
  disabled: boolean;
  /** Escritorio: teclado en pantalla. Móvil: el teclado del celular. */
  conTeclado: boolean;
};

/** Método, monto (teclado físico, del celular o en pantalla), montos rápidos y teclado. */
export function PanelPago({ cobro, disabled, conTeclado }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Foco inicial en el monto con el texto seleccionado, y de nuevo en cada precarga
  useEffect(() => {
    const input = inputRef.current;
    if (!input || disabled) return;
    input.focus();
    input.select();
  }, [cobro.seleccion, disabled]);

  const etiqueta = cobro.metodo === "EFECTIVO" ? "Recibido en efectivo" : "Monto de la transferencia";
  const exacto = cobro.pendiente;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Método de pago">
        {METODOS.map((m) => {
          const activo = cobro.metodo === m;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={activo}
              className={`inline-flex min-h-14 items-center justify-center gap-2 rounded-xl px-3 font-semibold ${
                activo
                  ? "border-2 border-pos-forest bg-pos-accentSoft text-pos-forest"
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
          className="input mt-1 h-16 text-right text-3xl font-semibold tabular-nums"
          inputMode="numeric"
          autoComplete="off"
          placeholder="$ 0"
          value={formatCurrencyInput(cobro.montoTexto)}
          onChange={(e) => cobro.escribir(e.target.value)}
          onFocus={(e) => e.target.select()}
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

      {/* Montos rápidos y teclado no le quitan el foco al campo: Enter sigue cobrando */}
      {exacto > 0 && (
        <div className="grid grid-cols-4 gap-2" onMouseDown={(e) => e.preventDefault()}>
          <button
            type="button"
            className="btn-soft min-h-11 whitespace-nowrap px-1 text-sm font-semibold"
            onClick={() => cobro.usarMonto(exacto)}
            disabled={disabled}
          >
            Exacto
          </button>
          {cobro.rapidos.map((m) => (
            <button
              key={m}
              type="button"
              className="btn-ghost min-h-11 whitespace-nowrap px-1 text-sm font-semibold tabular-nums"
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
          <TecladoMonto onTecla={cobro.tecla} mostrarLimpiar={false} disabled={disabled} className="" />
        </div>
      )}

      {/* Escritorio: debajo del teclado. En móvil va en la barra fija. */}
      {conTeclado && <BotonAgregarPago boton={cobro.agregar} onClick={cobro.agregarPago} guardando={disabled} />}
    </div>
  );
}

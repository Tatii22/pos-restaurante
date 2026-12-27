import { useState } from "react";
import { ModalBase } from "../../shared/ModalBase";
import { aplicarDescuento, money } from "../../shared/utils";
import { cleanDigits } from "./tipos";

const PORCENTAJES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

type Props = {
  /** Descuento que ya tiene el pedido. */
  descuento: number;
  subtotal: number;
  onAplicar: (porcentaje: number) => void;
  onClose: () => void;
};

/** Elige el descuento del pedido y muestra cuánto queda antes de aplicarlo. */
export function ModalDescuento({ descuento, subtotal, onAplicar, onClose }: Props) {
  const [texto, setTexto] = useState(descuento > 0 ? String(descuento) : "");
  const porcentaje = Number(texto || 0);
  const { rebaja, total } = aplicarDescuento(subtotal, porcentaje);

  return (
    <ModalBase titulo="Descuento del pedido" idTitulo="titulo-descuento" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onAplicar(porcentaje);
        }}
      >
        <label className="label mt-4" htmlFor="descuento-porcentaje">
          Porcentaje
        </label>
        <div className="relative">
          <input
            id="descuento-porcentaje"
            autoFocus
            className="input min-h-12 pr-9 text-right text-xl font-semibold tabular-nums"
            value={texto}
            onChange={(e) => {
              const n = cleanDigits(e.target.value, 3);
              setTexto(n === "" ? "" : String(Math.min(100, Number(n))));
            }}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
          />
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-lg text-pos-text/80">
            %
          </span>
        </div>
        <div className="mt-2 grid grid-cols-5 gap-2" role="group" aria-label="Porcentajes rápidos">
          {PORCENTAJES.map((v) => {
            const activo = porcentaje === v;
            return (
              <button
                key={v}
                type="button"
                aria-pressed={activo}
                className={`btn min-h-11 border px-1 tabular-nums ${
                  activo ? "border-pos-forest bg-pos-accentSoft font-semibold text-pos-forest" : "border-pos-border bg-pos-card hover:bg-pos-bg"
                }`}
                onClick={() => setTexto(String(v))}
              >
                {v}%
              </button>
            );
          })}
        </div>

        {subtotal > 0 && (
          <dl className="mt-4 space-y-1 rounded-xl bg-pos-bg p-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt>Se descuenta</dt>
              <dd className="tabular-nums">{money.format(rebaja)}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-4 font-semibold">
              <dt>Total a pagar</dt>
              <dd className="text-xl font-bold tabular-nums text-pos-forest">{money.format(total)}</dd>
            </div>
          </dl>
        )}

        <div className="acciones-modal">
          {descuento > 0 && (
            <button type="button" className="btn min-h-11 text-pos-danger hover:bg-pos-dangerSoft sm:mr-auto" onClick={() => onAplicar(0)}>
              Quitar descuento
            </button>
          )}
          <button type="button" className="btn-ghost min-h-11" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary min-h-11">
            Aplicar
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

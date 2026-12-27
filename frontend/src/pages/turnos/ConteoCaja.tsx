import type { ReactNode } from "react";
import { Banknote, Smartphone, type LucideIcon } from "lucide-react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { useCurrencyInput } from "../../shared/hooks";
import { getErrorMessageExcept, getFieldError, money } from "../../shared/utils";
import { dineroConSigno } from "../../shared/utils";
import { describirDiferencia } from "./cierre";

type CampoDinero = ReturnType<typeof useCurrencyInput>;

type Props = {
  efectivo: CampoDinero;
  transferencias: CampoDinero;
  esperadoEfectivo: number;
  esperadoTransferencias: number;
  /** Los montos siguen siendo los del sistema: la caja aún no escribió los suyos. */
  sinTocar: boolean;
  onTocar: (campo: "efectivo" | "transferencias") => void;
  revisando: boolean;
  bloqueado: boolean;
  error: unknown;
  onRevisar: () => void;
};

/** Paso 1 del cierre: la caja escribe lo que contó y ve al momento si cuadra. */
export function ConteoCaja(p: Props) {
  const total = p.efectivo.numericValue + p.transferencias.numericValue;
  const esperado = p.esperadoEfectivo + p.esperadoTransferencias;
  const diferencia = describirDiferencia(total - esperado);

  return (
    <form
      aria-labelledby="titulo-conteo"
      className="card space-y-4 p-4 md:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!p.revisando && !p.bloqueado && p.efectivo.isValid) p.onRevisar();
      }}
    >
      <div>
        <h2 id="titulo-conteo" className="text-lg font-semibold text-pos-forest">
          Cuenta la caja
        </h2>
        <p className="text-sm text-pos-text/80">
          {p.sinTocar
            ? "Los montos vienen con lo que dice el sistema. Cámbialos por lo que contaste."
            : "Compara lo que contaste con lo que dice el sistema."}
        </p>
      </div>

      <Medio
        id="cierre-efectivo"
        icono={Banknote}
        claseIcono="bg-pos-accentSoft text-pos-forest"
        etiqueta="Efectivo contado"
        ayuda="Todo el efectivo del cajón, con la base"
        campo={p.efectivo}
        esperado={p.esperadoEfectivo}
        onTocar={() => p.onTocar("efectivo")}
        error={p.efectivo.error || getFieldError(p.error, "efectivoContado")}
      />
      <Medio
        id="cierre-transferencias"
        icono={Smartphone}
        claseIcono="bg-pos-infoSoft text-pos-info"
        etiqueta="Transferencias verificadas"
        ayuda={
          p.esperadoTransferencias < 0
            ? "Se pagó más por transferencia de lo que entró: déjalo en 0"
            : "Lo que llegó a la cuenta, menos los gastos pagados por transferencia"
        }
        campo={p.transferencias}
        esperado={p.esperadoTransferencias}
        onTocar={() => p.onTocar("transferencias")}
        error={p.transferencias.error || getFieldError(p.error, "transferenciasVerificadas")}
      />

      <dl className="space-y-1 rounded-xl bg-pos-bg p-3 text-sm md:p-4">
        <Fila titulo="Total contado">{money.format(total)}</Fila>
        <Fila titulo="Total del sistema">{dineroConSigno(esperado)}</Fila>
        <div className="flex items-baseline justify-between gap-3 border-t border-pos-border pt-2">
          <dt className="font-semibold">Diferencia total</dt>
          <dd className={`text-xl font-bold tabular-nums ${diferencia.clase}`}>{diferencia.texto}</dd>
        </div>
      </dl>

      {!!p.error && (
        <ErrorState message={getErrorMessageExcept(p.error, ["efectivoContado", "transferenciasVerificadas"])} />
      )}
      <button type="submit" className="btn-primary min-h-12 w-full text-base" aria-busy={p.revisando} disabled={p.revisando || p.bloqueado || !p.efectivo.isValid}>
        {p.revisando ? "Revisando…" : "Revisar cierre"}
      </button>
    </form>
  );
}

function Fila({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-pos-text/80">{titulo}</dt>
      <dd className="font-semibold tabular-nums">{children}</dd>
    </div>
  );
}

function Medio({ id, icono: Icono, claseIcono, etiqueta, ayuda, campo, esperado, onTocar, error }: {
  id: string;
  icono: LucideIcon;
  claseIcono: string;
  etiqueta: string;
  ayuda: string;
  campo: CampoDinero;
  esperado: number;
  onTocar: () => void;
  error?: string | null;
}) {
  const diferencia = describirDiferencia(campo.numericValue - esperado);
  return (
    <div className="rounded-xl border border-pos-border p-3 md:p-4">
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${claseIcono}`}>
          <Icono size={18} />
        </span>
        <div className="min-w-0">
          <label htmlFor={id} className="block font-semibold">
            {etiqueta}
          </label>
          <p id={`${id}-ayuda`} className="text-xs text-pos-text/80">
            {ayuda}
          </p>
        </div>
      </div>
      <div className="relative mt-3">
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-lg text-pos-text/80">
          $
        </span>
        <input
          id={id}
          ref={campo.inputRef}
          className="input min-h-12 pl-8 text-xl font-semibold tabular-nums"
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          value={campo.displayValue}
          onChange={(e) => {
            onTocar();
            campo.handleChange(e);
          }}
          onFocus={(e) => e.target.select()}
          aria-invalid={!!error}
          aria-describedby={`${id}-ayuda ${id}-error`}
        />
      </div>
      <FieldError id={`${id}-error`} message={error} />
      <p className="mt-2 flex flex-wrap justify-between gap-x-3 text-sm">
        <span className="text-pos-text/80">
          Sistema: <span className="font-semibold tabular-nums text-pos-text">{dineroConSigno(esperado)}</span>
        </span>
        <span className={`font-semibold tabular-nums ${diferencia.clase}`}>{diferencia.texto}</span>
      </p>
    </div>
  );
}

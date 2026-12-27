import { Wallet } from "lucide-react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { formatCurrencyInput, getErrorMessageExcept, getFieldError } from "../../shared/utils";
import type { ArranqueCajaState } from "./useArranqueCaja";

/** Bloqueo de inicio de jornada: la caja debe abrir turno para continuar. */
export function AperturaTurnoGate({ arranque }: { arranque: ArranqueCajaState }) {
  const { montoInicial, setMontoInicial, montoInicialValido, openTurnoM } = arranque;

  return (
    <div className="grid min-h-[70vh] place-items-center">
      <form
        className="card w-full max-w-md animate-entrar p-5 sm:p-6"
        onSubmit={(e) => {
          e.preventDefault();
          if (montoInicialValido && !openTurnoM.isPending) openTurnoM.mutate();
        }}
      >
        <span aria-hidden="true" className="grid h-12 w-12 place-items-center rounded-xl bg-pos-accentSoft text-pos-forest">
          <Wallet size={24} />
        </span>
        <h1 className="mt-4 text-2xl font-semibold text-pos-forest">Abre el turno de caja</h1>
        <p className="mt-1 text-sm text-pos-text/80">Cuenta el efectivo con el que empiezas. Al abrir podrás vender.</p>
        <label className="label mt-5" htmlFor="layout-monto">
          Base de caja en efectivo
        </label>
        <div className="relative">
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-lg text-pos-text/80">
            $
          </span>
          <input
            id="layout-monto"
            className="input min-h-12 pl-8 text-xl font-semibold tabular-nums"
            value={formatCurrencyInput(montoInicial)}
            onChange={(e) => setMontoInicial(e.target.value.replace(/\D/g, "").slice(0, 9))}
            inputMode="numeric"
            autoComplete="off"
            placeholder="0"
            aria-describedby="layout-monto-error"
          />
        </div>
        <FieldError
          id="layout-monto-error"
          message={
            montoInicial && !montoInicialValido
              ? "El monto inicial debe ser mayor a 0."
              : getFieldError(openTurnoM.error, "montoInicial")
          }
        />
        <button type="submit" className="btn-primary mt-4 min-h-12 w-full text-base" aria-busy={openTurnoM.isPending} disabled={openTurnoM.isPending || !montoInicialValido}>
          {openTurnoM.isPending ? "Abriendo…" : "Abrir turno"}
        </button>
        {openTurnoM.isError && <ErrorState className="mt-3" message={getErrorMessageExcept(openTurnoM.error, ["montoInicial"])} />}
      </form>
    </div>
  );
}

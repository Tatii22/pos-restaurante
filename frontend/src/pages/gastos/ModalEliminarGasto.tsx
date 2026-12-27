import { ErrorState } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import { money } from "../../shared/utils";
import { diaLargo, type Gasto } from "./gasto";

type Props = {
  gasto: Gasto;
  eliminando: boolean;
  error: unknown;
  onCancelar: () => void;
  onEliminar: () => void;
};

export function ModalEliminarGasto({ gasto, eliminando, error, onCancelar, onEliminar }: Props) {
  return (
    <ModalBase titulo="Eliminar gasto" idTitulo="titulo-eliminar-gasto" onClose={eliminando ? undefined : onCancelar}>
      <div className="mt-3 flex items-start justify-between gap-3 rounded-xl bg-pos-bg p-3 text-sm">
        <div className="min-w-0">
          <p className="break-words font-semibold">{gasto.descripcion}</p>
          <p className="text-pos-text/80">
            {gasto.origen === "CAJA" ? "Caja" : "Administrativo"} · {diaLargo(gasto.dia)}
          </p>
        </div>
        <span className="shrink-0 font-bold tabular-nums">{money.format(gasto.monto)}</span>
      </div>
      <p className="mt-3 text-sm text-pos-text/80">
        {gasto.origen === "CAJA" ? "También se descontará de los gastos de su turno. " : ""}No se puede deshacer.
      </p>
      {!!error && <ErrorState className="mt-3" error={error} />}
      <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={eliminando}>
          Conservar
        </button>
        <button type="button" className="btn-danger min-h-11" onClick={onEliminar} disabled={eliminando}>
          {eliminando ? "Eliminando…" : "Eliminar gasto"}
        </button>
      </div>
    </ModalBase>
  );
}

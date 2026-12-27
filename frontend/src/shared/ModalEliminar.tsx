import { ErrorState } from "./EstadosVista";
import { ModalBase } from "./ModalBase";

type Props = {
  /** Qué se elimina, p. ej. "producto". */
  que: string;
  nombre: string;
  explicacion: string;
  /** Se sabe que no se puede eliminar: el modal solo explica por qué. */
  bloqueado?: boolean;
  eliminando: boolean;
  error: unknown;
  onCancelar: () => void;
  onEliminar: () => void;
};

export function ModalEliminar({ que, nombre, explicacion, bloqueado = false, eliminando, error, onCancelar, onEliminar }: Props) {
  return (
    <ModalBase titulo={bloqueado ? "No se puede eliminar" : `Eliminar ${que}`} idTitulo="titulo-eliminar" onClose={eliminando ? undefined : onCancelar}>
      <p className="mt-3 break-words rounded-xl bg-pos-bg p-3 font-semibold">{nombre}</p>
      <p className="mt-3 text-sm text-pos-text/80">{explicacion}</p>
      {!!error && <ErrorState className="mt-3" error={error} />}
      <div className="acciones-modal">
        <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={eliminando}>
          {bloqueado ? "Entendido" : "Conservar"}
        </button>
        {!bloqueado && (
          <button type="button" className="btn-danger min-h-11" onClick={onEliminar} aria-busy={eliminando} disabled={eliminando}>
            {eliminando ? "Eliminando…" : `Eliminar ${que}`}
          </button>
        )}
      </div>
    </ModalBase>
  );
}

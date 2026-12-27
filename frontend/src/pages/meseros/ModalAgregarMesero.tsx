import { FormEvent, useState } from "react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { getErrorMessageExcept, getFieldError } from "../../shared/utils";
import { ModalBase } from "../../shared/ModalBase";

type Props = {
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onAgregar: (nombre: string) => void;
};

/** Pide solo el nombre del mesero del día. */
export function ModalAgregarMesero({ guardando, error, onCancelar, onAgregar }: Props) {
  const [nombre, setNombre] = useState("");
  const errorNombre = getFieldError(error, "nombre");
  const errorGeneral = error ? getErrorMessageExcept(error, ["nombre"]) : "";

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!nombre.trim() || guardando) return;
    onAgregar(nombre.trim());
  }

  return (
    <ModalBase titulo="Agregar mesero del día" idTitulo="titulo-agregar-mesero" onClose={guardando ? undefined : onCancelar}>
      <form onSubmit={onSubmit} className="mt-4">
        <label className="label" htmlFor="mesero-nombre">
          Nombre
        </label>
        <input
          id="mesero-nombre"
          className="input min-h-11"
          value={nombre}
          maxLength={60}
          placeholder="Ej: Juan"
          autoFocus
          aria-describedby="mesero-nombre-error"
          onChange={(e) => setNombre(e.target.value)}
        />
        <FieldError id="mesero-nombre-error" message={errorNombre} />
        <p className="mt-1 text-xs text-pos-text/80">Se genera un PIN de 4 dígitos para que entre desde su celular.</p>
        {!!error && !errorNombre && <ErrorState className="mt-3" message={errorGeneral} />}
        <div className="acciones-modal">
          <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary min-h-11" aria-busy={guardando} disabled={guardando || !nombre.trim()}>
            {guardando ? "Guardando…" : "Agregar mesero"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

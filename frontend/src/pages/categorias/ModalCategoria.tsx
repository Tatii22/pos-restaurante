import { useState } from "react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import { getErrorMessageExcept, getFieldError } from "../../shared/utils";
import type { Categoria } from "../../types";
import { estiloCategoria } from "../ventas/iconosCategoria";

type Props = {
  /** Sin categoría se crea una nueva. */
  categoria?: Categoria;
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onGuardar: (nombre: string) => void;
};

export function ModalCategoria({ categoria, guardando, error, onCancelar, onGuardar }: Props) {
  const [nombre, setNombre] = useState(categoria?.nombre ?? "");
  const limpio = nombre.trim();
  const { icono: Icono, suave } = estiloCategoria(limpio);

  return (
    <ModalBase titulo={categoria ? "Editar categoría" : "Nueva categoría"} idTitulo="titulo-categoria" onClose={guardando ? undefined : onCancelar}>
      <form
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (limpio && !guardando) onGuardar(limpio);
        }}
      >
        <label className="label" htmlFor="categoria-nombre">Nombre</label>
        <div className="flex items-center gap-3">
          <input
            id="categoria-nombre"
            className="input min-h-11"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={60}
            autoComplete="off"
            autoFocus
            aria-describedby="categoria-ayuda categoria-nombre-error"
          />
          <span aria-hidden="true" className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg ${suave}`}>
            <Icono size={18} />
          </span>
        </div>
        <p id="categoria-ayuda" className="mt-1 text-xs text-pos-text/80">El ícono y el color salen del nombre: almuerzos, sopas, bebidas, postres…</p>
        <FieldError id="categoria-nombre-error" message={getFieldError(error, "nombre")} />
        {!!error && <ErrorState className="mt-3" message={getErrorMessageExcept(error, ["nombre"])} />}
        <div className="acciones-modal">
          <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary min-h-11" aria-busy={guardando} disabled={!limpio || guardando}>
            {guardando ? "Guardando…" : categoria ? "Guardar cambios" : "Crear categoría"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

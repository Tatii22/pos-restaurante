import { SquarePen, Trash2 } from "lucide-react";
import { Interruptor } from "./Interruptor";

type Props = {
  /** Nombre de lo que se administra, para los lectores de pantalla. */
  nombre: string;
  activo: boolean;
  onCambiarActivo: (activo: boolean) => void;
  onEditar: () => void;
  onEliminar: () => void;
  disabled?: boolean;
};

/** Activar, editar y eliminar una fila de Productos, Categorías o Usuarios. */
export function AccionesFila({ nombre, activo, onCambiarActivo, onEditar, onEliminar, disabled }: Props) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Interruptor activo={activo} etiqueta={`${activo ? "Desactivar" : "Activar"} ${nombre}`} onCambiar={onCambiarActivo} disabled={disabled} />
      <button type="button" className="btn h-11 w-11 p-0 hover:bg-pos-bg" aria-label={`Editar ${nombre}`} title="Editar" onClick={onEditar}>
        <SquarePen size={18} />
      </button>
      <button
        type="button"
        className="btn h-11 w-11 p-0 text-pos-danger hover:bg-pos-dangerSoft"
        aria-label={`Eliminar ${nombre}`}
        title="Eliminar"
        onClick={onEliminar}
      >
        <Trash2 size={18} />
      </button>
    </div>
  );
}

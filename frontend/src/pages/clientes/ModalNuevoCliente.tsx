import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import type { Cliente } from "../../shared/types";
import { getErrorMessageExcept, getFieldError } from "../../shared/utils";

type Props = {
  nombreInicial?: string;
  telefonoInicial?: string;
  onClose: () => void;
  onCreado: (cliente: Cliente) => void;
};

export function ModalNuevoCliente({ nombreInicial = "", telefonoInicial = "", onClose, onCreado }: Props) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [telefono, setTelefono] = useState(telefonoInicial.slice(0, 15));
  const crearM = useMutation({
    mutationFn: () => posApi.crearCliente({ nombre: nombre.trim(), telefono }),
    onSuccess: onCreado
  });
  const completo = !!nombre.trim() && telefono.length >= 7;

  return (
    <ModalBase titulo="Nuevo cliente" idTitulo="titulo-nuevo-cliente" onClose={crearM.isPending ? undefined : onClose}>
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (completo && !crearM.isPending) crearM.mutate();
        }}
      >
        <div>
          <label className="label" htmlFor="cliente-nombre">
            Nombre
          </label>
          <input
            id="cliente-nombre"
            className="input min-h-11"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={100}
            autoComplete="off"
            autoFocus
            aria-describedby="cliente-nombre-error"
          />
          <FieldError id="cliente-nombre-error" message={getFieldError(crearM.error, "nombre")} />
        </div>
        <div>
          <label className="label" htmlFor="cliente-telefono">
            Teléfono
          </label>
          <input
            id="cliente-telefono"
            className="input min-h-11 tabular-nums"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value.replace(/\D/g, "").slice(0, 15))}
            inputMode="tel"
            autoComplete="off"
            aria-describedby="cliente-telefono-ayuda cliente-telefono-error"
          />
          <p id="cliente-telefono-ayuda" className="mt-1 text-xs text-pos-text/80">
            Mínimo 7 números. Con él se reconoce al cliente.
          </p>
          <FieldError id="cliente-telefono-error" message={getFieldError(crearM.error, "telefono")} />
        </div>
        {crearM.isError && <ErrorState message={getErrorMessageExcept(crearM.error, ["nombre", "telefono"])} />}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn-ghost min-h-11" onClick={onClose} disabled={crearM.isPending}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary min-h-11" disabled={!completo || crearM.isPending}>
            {crearM.isPending ? "Guardando…" : "Crear cliente"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

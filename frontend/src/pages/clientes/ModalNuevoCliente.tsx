import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import type { Cliente } from "../../shared/types";
import { getErrorMessageExcept, getFieldError, money } from "../../shared/utils";

type Props = {
  nombreInicial?: string;
  telefonoInicial?: string;
  onClose: () => void;
  onCreado: (cliente: Cliente) => void;
  /** El teléfono ya era de un cliente y se decide seguir con él. */
  onUsarExistente: (cliente: Cliente) => void;
  textoUsarExistente: string;
};

export function ModalNuevoCliente({ nombreInicial = "", telefonoInicial = "", onClose, onCreado, onUsarExistente, textoUsarExistente }: Props) {
  const [nombre, setNombre] = useState(nombreInicial);
  const [telefono, setTelefono] = useState(telefonoInicial.slice(0, 15));
  const [existente, setExistente] = useState<Cliente | null>(null);
  const crearM = useMutation({
    mutationFn: async () => {
      try {
        return await posApi.crearCliente({ nombre: nombre.trim(), telefono });
      } catch (error) {
        if (getFieldError(error, "telefono")) {
          const parecidos = await posApi.buscarClientes(telefono).catch(() => []);
          setExistente(parecidos.find((c) => c.telefono === telefono) ?? null);
        }
        throw error;
      }
    },
    onSuccess: onCreado
  });

  function cambiarTelefono(texto: string) {
    setTelefono(texto.replace(/\D/g, "").slice(0, 15));
    setExistente(null);
    if (crearM.isError) crearM.reset();
  }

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
            onChange={(e) => setNombre(e.target.value)} disabled={crearM.isPending}
            maxLength={60}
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
            onChange={(e) => cambiarTelefono(e.target.value)}
            disabled={crearM.isPending}
            inputMode="tel"
            autoComplete="off"
            aria-describedby="cliente-telefono-ayuda cliente-telefono-error"
          />
          <p id="cliente-telefono-ayuda" className="mt-1 text-xs text-pos-text/80">
            Mínimo 7 números. Con él se reconoce al cliente.
          </p>
          <FieldError id="cliente-telefono-error" message={getFieldError(crearM.error, "telefono")} />
        </div>
        {crearM.isError && existente && (
          <div className="animate-aparecer space-y-3 rounded-xl border border-pos-border bg-pos-bg p-3">
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 break-words font-medium">{existente.nombre}</p>
              <p className={`shrink-0 text-sm font-medium tabular-nums ${existente.deudaTotal > 0 ? "text-pos-danger" : "text-pos-text/80"}`}>
                {existente.deudaTotal > 0 ? `Debe ${money.format(existente.deudaTotal)}` : "Sin deuda"}
              </p>
            </div>
            <button type="button" className="btn-soft min-h-11 w-full" onClick={() => onUsarExistente(existente)}>
              {textoUsarExistente}
            </button>
          </div>
        )}
        {crearM.isError && !existente && <ErrorState message={getErrorMessageExcept(crearM.error, ["nombre", "telefono"])} />}
        <div className="acciones-modal">
          <button type="button" className="btn-ghost min-h-11" onClick={onClose} disabled={crearM.isPending}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary min-h-11" aria-busy={crearM.isPending} disabled={!completo || crearM.isPending}>
            {crearM.isPending ? "Guardando…" : "Crear cliente"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

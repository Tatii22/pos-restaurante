import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { Buscador } from "../../shared/Buscador";
import { ErrorState } from "../../shared/EstadosVista";
import { ModalBase } from "../../shared/ModalBase";
import { getErrorMessage, money } from "../../shared/utils";
import type { Cliente } from "../../types";
import { ModalNuevoCliente } from "../clientes/ModalNuevoCliente";

type Props = {
  /** Nombre ya escrito en el pedido, para no volver a teclearlo. */
  busquedaInicial?: string;
  onElegir: (cliente: Cliente) => void;
  onClose: () => void;
};

/** Busca por nombre o teléfono a quién se le fía, o lo crea si aún no existe. */
export function ModalElegirCliente({ busquedaInicial = "", onElegir, onClose }: Props) {
  const [texto, setTexto] = useState(busquedaInicial);
  const [creando, setCreando] = useState(false);
  const q = texto.trim();
  const [consulta, setConsulta] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setConsulta(q), 250);
    return () => clearTimeout(t);
  }, [q]);

  const clientesQ = useQuery({
    queryKey: ["clientes-busqueda", consulta],
    queryFn: () => posApi.buscarClientesLigero(consulta),
    enabled: !!consulta,
    retry: false
  });
  const buscando = !!q && (q !== consulta || clientesQ.isFetching);
  const clientes = q ? clientesQ.data ?? [] : [];

  if (creando) {
    const esTelefono = /^[\d\s+-]+$/.test(q);
    return (
      <ModalNuevoCliente
        nombreInicial={esTelefono ? "" : q}
        telefonoInicial={esTelefono ? q.replace(/\D/g, "") : ""}
        onClose={() => setCreando(false)}
        onCreado={onElegir}
        onUsarExistente={onElegir}
        textoUsarExistente="Fiarle a este cliente"
      />
    );
  }

  return (
    <ModalBase titulo="¿A quién se le fía?" idTitulo="titulo-elegir-cliente" onClose={onClose} conBotonCerrar>
      <Buscador className="mt-4" valor={texto} onCambiar={setTexto} etiqueta="Buscar cliente" placeholder="Nombre o teléfono" autoFocus />

      {/* Alto fijo: el modal no salta mientras cambian los resultados */}
      <div className="mt-3 h-60 overflow-y-auto" aria-busy={buscando}>
        {clientesQ.isError && !buscando && q ? (
          <div className="space-y-2">
            <ErrorState message={getErrorMessage(clientesQ.error)} />
            <button type="button" className="btn-ghost min-h-11" onClick={() => clientesQ.refetch()}>
              Reintentar
            </button>
          </div>
        ) : clientes.length > 0 ? (
          <ul className="divide-y divide-pos-border">
            {clientes.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-pos-bg active:bg-pos-accentSoft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pos-forest"
                  onClick={() =>
                    onElegir({
                      id: c.id,
                      nombre: c.nombre,
                      telefono: c.telefono,
                      activo: true,
                      deudaTotal: c.deudaActual ?? 0,
                      ventasPendientes: 0,
                      direccionPredeterminada: c.direccionPredeterminada ?? undefined
                    })
                  }
                >
                  <span className="min-w-0">
                    <span className="block break-words font-medium text-pos-text">{c.nombre}</span>
                    <span className="block text-sm tabular-nums text-pos-text/80">{c.telefono}</span>
                  </span>
                  {c.deudaActual > 0 && (
                    <span className="shrink-0 text-sm font-medium tabular-nums text-pos-danger">Debe {money.format(c.deudaActual)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-3 py-8 text-center text-sm text-pos-text/80" role="status">
            {!q ? "Escribe el nombre o el teléfono del cliente." : buscando ? "Buscando…" : `No hay clientes con “${q}”.`}
          </p>
        )}
      </div>

      <button type="button" className="btn-ghost mt-3 min-h-11 w-full" onClick={() => setCreando(true)}>
        <UserPlus size={18} />
        Cliente nuevo
      </button>
    </ModalBase>
  );
}

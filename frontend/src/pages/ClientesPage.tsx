import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, UserRound } from "lucide-react";
import { ModalPagarDeuda } from "../app/layout/ModalPagarDeuda";
import { usePagoDeuda } from "../app/layout/usePagoDeuda";
import { posApi } from "../shared/api/posApi";
import { Aviso } from "../shared/Aviso";
import { Buscador } from "../shared/Buscador";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { FiltroChips } from "../shared/FiltroChips";
import { useAuthStore } from "../shared/store/authStore";
import type { Cliente } from "../shared/types";
import { money, normalizarTexto, numeroPedido } from "../shared/utils";
import type { RegistroFiado } from "./clientes/cuenta";
import { ListaClientes } from "./clientes/ListaClientes";
import { ModalAnularFiado } from "./clientes/ModalAnularFiado";
import { ModalCuentaCliente } from "./clientes/ModalCuentaCliente";
import { ModalNuevoCliente } from "./clientes/ModalNuevoCliente";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";

/** Lo que cambia al anular un fiado: cuentas, turno, historial e inventario. */
const CONSULTAS_AFECTADAS = [
  "clientes-page",
  "cliente-detalle",
  "fiados-clientes-menu",
  "fiado-cliente-detalle-layout",
  "historial-turno-ventas",
  "historial-turno-venta-detalle",
  "historial-abonos-cliente",
  "turno-activo-layout",
  "inventario-ventas",
  "catalogo-hoy"
];

type Filtro = "DEUDA" | "TODOS";

/** Clientes y sus fiados: cuánto deben, abonar y anular lo que se registró mal. */
export function ClientesPage() {
  const qc = useQueryClient();
  const role = useAuthStore((s) => s.role);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("DEUDA");
  const [creando, setCreando] = useState(false);
  const [cuenta, setCuenta] = useState<Cliente | null>(null);
  const [anulando, setAnulando] = useState<RegistroFiado | null>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);
  const pago = usePagoDeuda({ fiadosEnabled: true, showFiadosMenu: false, resolvedRole: role });

  const clientesQ = useQuery({ queryKey: ["clientes-page"], queryFn: () => posApi.getClientes() });
  const clientes = useMemo(
    () => [...(clientesQ.data ?? [])].sort((a, b) => b.deudaTotal - a.deudaTotal || a.nombre.localeCompare(b.nombre, "es")),
    [clientesQ.data]
  );
  const deudores = clientes.filter((c) => c.deudaTotal > 0);
  const cartera = deudores.reduce((s, c) => s + Number(c.deudaTotal), 0);
  const q = normalizarTexto(busqueda.trim());
  const visibles = (filtro === "DEUDA" ? deudores : clientes).filter((c) => !q || normalizarTexto(c.nombre).includes(q) || c.telefono.includes(q));

  const anularM = useMutation({
    mutationFn: async ({ registro, motivo }: { registro: RegistroFiado; motivo: string }) => {
      if (registro.tipo === "venta") await posApi.anular(registro.venta.id, { motivo });
      else await posApi.anularAbonoFiado(registro.abono.id, motivo);
    },
    onSuccess: async (_, { registro }) => {
      await Promise.all(CONSULTAS_AFECTADAS.map((clave) => qc.invalidateQueries({ queryKey: [clave] })));
      setAnulando(null);
      aviso.mostrar(
        registro.tipo === "venta"
          ? `Se anuló el pedido fiado #${numeroPedido(registro.venta)}.`
          : `Se anuló el abono de ${money.format(registro.abono.monto)}.`
      );
    }
  });

  function abonar(cliente: Cliente) {
    setCuenta(null);
    aviso.setValor(null);
    pago.abrir(cliente.id);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Clientes y fiados</h1>
          <p className="text-sm text-pos-text/80">Cuánto debe cada cliente, sus pedidos y sus abonos.</p>
        </div>
        <button type="button" className="btn-primary min-h-11 w-full sm:w-auto" onClick={() => setCreando(true)}>
          <Plus size={18} aria-hidden="true" />
          Nuevo cliente
        </button>
      </header>

      {aviso.valor && !cuenta && <Aviso mensaje={aviso.valor} />}

      {clientesQ.isLoading && <LoadingState label="Cargando clientes…" rows={5} />}
      {clientesQ.isError && (
        <div className="space-y-2">
          <ErrorState error={clientesQ.error} />
          <button type="button" className="btn-soft min-h-11" onClick={() => clientesQ.refetch()} disabled={clientesQ.isFetching}>
            {clientesQ.isFetching ? "Cargando…" : "Reintentar"}
          </button>
        </div>
      )}

      {clientesQ.data && clientes.length === 0 && (
        <div className="card">
          <EmptyState icon={UserRound} message="Aún no hay clientes. Se crean aquí o al fiar una venta." />
        </div>
      )}

      {clientes.length > 0 && (
        <>
          <section aria-label="Total por cobrar" className="card flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 p-4">
            <p className="font-semibold">Total por cobrar</p>
            <p className="text-3xl font-bold tabular-nums text-pos-danger">{money.format(cartera)}</p>
          </section>

          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <Buscador
              valor={busqueda}
              onCambiar={setBusqueda}
              etiqueta="Buscar cliente"
              placeholder="Buscar por nombre o teléfono…"
              className="md:flex-1"
            />
            <FiltroChips<Filtro>
              etiqueta="Filtrar clientes"
              opciones={[
                { id: "DEUDA", etiqueta: "Con deuda", cantidad: deudores.length },
                { id: "TODOS", etiqueta: "Todos", cantidad: clientes.length }
              ]}
              valor={filtro}
              onCambiar={setFiltro}
            />
          </div>

          {visibles.length > 0 ? (
            <ListaClientes clientes={visibles} onVerCuenta={(c) => { aviso.setValor(null); setCuenta(c); }} onAbonar={abonar} />
          ) : (
            <div className="card">
              <EmptyState
                icon={q ? Search : UserRound}
                message={q ? `Ningún cliente coincide con “${busqueda.trim()}”.` : "Nadie tiene deudas pendientes."}
                action={
                  filtro === "DEUDA" ? (
                    <button type="button" className="btn-soft min-h-11" onClick={() => setFiltro("TODOS")}>
                      {q ? "Buscar en todos" : "Ver todos los clientes"}
                    </button>
                  ) : undefined
                }
              />
            </div>
          )}
        </>
      )}

      {/* Un modal a la vez: anular reemplaza a la cuenta y luego se vuelve a ella */}
      {cuenta && !anulando && (
        <ModalCuentaCliente
          cliente={cuenta}
          aviso={aviso.valor}
          onClose={() => setCuenta(null)}
          onAbonar={() => abonar(cuenta)}
          onAnular={(registro) => {
            anularM.reset();
            aviso.setValor(null);
            setAnulando(registro);
          }}
        />
      )}
      {cuenta && anulando && (
        <ModalAnularFiado
          registro={anulando}
          cliente={cuenta.nombre}
          guardando={anularM.isPending}
          error={anularM.error}
          onCancelar={() => setAnulando(null)}
          onAnular={(motivo) => anularM.mutate({ registro: anulando, motivo })}
        />
      )}
      {creando && (
        <ModalNuevoCliente
          onClose={() => setCreando(false)}
          onCreado={(c) => {
            qc.invalidateQueries({ queryKey: ["clientes-page"] });
            setCreando(false);
            aviso.mostrar(`${c.nombre} quedó guardado.`);
          }}
        />
      )}
      {pago.showPagoDeuda && <ModalPagarDeuda pago={pago} />}
    </div>
  );
}

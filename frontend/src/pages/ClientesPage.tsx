import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MousePointerClick, Plus, Search, UserRound } from "lucide-react";
import { ModalPagarDeuda } from "../app/layout/ModalPagarDeuda";
import { usePagoDeuda } from "../app/layout/usePagoDeuda";
import { posApi } from "../shared/api/posApi";
import { Aviso } from "../shared/Aviso";
import { Buscador } from "../shared/Buscador";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { FiltroChips } from "../shared/FiltroChips";
import { MEDIA_ESCRITORIO, useMediaQuery } from "../shared/hooks/useMediaQuery";
import { useAuthStore } from "../shared/store/authStore";
import type { Cliente } from "../shared/types";
import { money, normalizarTexto, numeroPedido } from "../shared/utils";
import { haceCuanto, ordenarClientes, type OrdenClientes, type RegistroFiado } from "./clientes/cuenta";
import { CuentaCliente, type PropsCuenta } from "./clientes/CuentaCliente";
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

const ORDENES: { id: OrdenClientes; etiqueta: string }[] = [
  { id: "DEUDA", etiqueta: "Mayor deuda" },
  { id: "ANTIGUEDAD", etiqueta: "Deuda más antigua" },
  { id: "NOMBRE", etiqueta: "Nombre" }
];

/** Clientes y sus fiados: cuánto deben, abonar y anular lo que se registró mal. */
export function ClientesPage() {
  const qc = useQueryClient();
  const role = useAuthStore((s) => s.role);
  const escritorio = useMediaQuery(MEDIA_ESCRITORIO);
  const [busqueda, setBusqueda] = useState("");
  const [orden, setOrden] = useState<OrdenClientes>("DEUDA");
  const [filtro, setFiltro] = useState<Filtro>("DEUDA");
  const [creando, setCreando] = useState(false);
  const [elegidoId, setElegidoId] = useState<number | null>(null);
  const [anulando, setAnulando] = useState<RegistroFiado | null>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);
  const pago = usePagoDeuda({ fiadosEnabled: true, showFiadosMenu: false, resolvedRole: role });

  const clientesQ = useQuery({ queryKey: ["clientes-page"], queryFn: () => posApi.getClientes() });
  const clientes = useMemo(() => ordenarClientes(clientesQ.data ?? [], orden), [clientesQ.data, orden]);
  const deudores = clientes.filter((c) => c.deudaTotal > 0);
  const cartera = deudores.reduce((s, c) => s + Number(c.deudaTotal), 0);
  const masAntigua = deudores.reduce<string | null>((min, c) => (c.deudaDesde && (!min || c.deudaDesde < min) ? c.deudaDesde : min), null);
  const q = normalizarTexto(busqueda.trim());
  const visibles = (filtro === "DEUDA" ? deudores : clientes).filter((c) => !q || normalizarTexto(c.nombre).includes(q) || c.telefono.includes(q));
  // En escritorio siempre hay una cuenta a la vista: la elegida o la primera de la lista
  const cuenta = clientes.find((c) => c.id === elegidoId) ?? (escritorio ? visibles[0] : undefined) ?? null;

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

  function verCuenta(cliente: Cliente | null) {
    aviso.setValor(null);
    setElegidoId(cliente?.id ?? null);
  }

  /** Al buscar o filtrar, el panel vuelve a seguir a la lista. */
  function buscar(texto: string) {
    setBusqueda(texto);
    setElegidoId(null);
  }

  function filtrar(nuevo: Filtro) {
    setFiltro(nuevo);
    setElegidoId(null);
  }

  const propsCuenta: PropsCuenta | null = cuenta && {
    cliente: cuenta,
    aviso: aviso.valor,
    onAbonar: () => {
      // En el celular se cierra la cuenta para no apilar modales
      verCuenta(escritorio ? cuenta : null);
      pago.abrir(cuenta.id);
    },
    onAnular: (registro) => {
      anularM.reset();
      verCuenta(cuenta);
      setAnulando(registro);
    }
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Clientes y fiados</h1>
          <p className="text-sm text-pos-text/80">Toca un cliente para ver qué debe, abonar o anular.</p>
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
          <button type="button" className="btn-soft min-h-11" onClick={() => clientesQ.refetch()} aria-busy={clientesQ.isFetching} disabled={clientesQ.isFetching}>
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
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            <section aria-label="Total por cobrar" className="card flex items-center justify-between gap-3 p-4">
              <div>
                <p className="font-semibold">Total por cobrar</p>
                {deudores.length > 0 && (
                  <p className="text-sm text-pos-text/80">
                    {deudores.length === 1 ? "1 cliente debe" : `${deudores.length} clientes deben`}
                    {masAntigua && <span className="hidden sm:inline">, desde {haceCuanto(masAntigua)}</span>}
                  </p>
                )}
              </div>
              <p className={`shrink-0 text-2xl font-bold tabular-nums sm:text-3xl ${cartera > 0 ? "text-pos-danger" : "text-pos-forest"}`}>{money.format(cartera)}</p>
            </section>

            <div className="space-y-3">
              <Buscador valor={busqueda} onCambiar={buscar} etiqueta="Buscar cliente" placeholder="Nombre o teléfono" />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <FiltroChips<Filtro>
                  etiqueta="Filtrar clientes"
                  opciones={[
                    { id: "DEUDA", etiqueta: "Con deuda", cantidad: deudores.length },
                    { id: "TODOS", etiqueta: "Todos", cantidad: clientes.length }
                  ]}
                  valor={filtro}
                  onCambiar={filtrar}
                />
                <select
                  aria-label="Ordenar clientes"
                  className="input min-h-11 w-auto min-w-[8.5rem] flex-1 sm:flex-none"
                  value={orden}
                  onChange={(e) => setOrden(e.target.value as OrdenClientes)}
                >
                  {ORDENES.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.etiqueta}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {visibles.length > 0 ? (
              <ListaClientes clientes={visibles} seleccionadoId={escritorio ? cuenta?.id ?? null : null} onVer={verCuenta} />
            ) : (
              <div className="card">
                <EmptyState
                  icon={q ? Search : UserRound}
                  message={q ? `Ningún cliente coincide con “${busqueda.trim()}”.` : "Nadie tiene deudas pendientes."}
                  action={
                    filtro === "DEUDA" ? (
                      <button type="button" className="btn-soft min-h-11" onClick={() => filtrar("TODOS")}>
                        {q ? "Buscar en todos" : "Ver todos los clientes"}
                      </button>
                    ) : undefined
                  }
                />
              </div>
            )}
          </div>

          {escritorio && (
            <section
              aria-label="Cuenta del cliente"
              className="card sticky top-[calc(var(--header-h,4rem)+1rem)] max-h-[calc(100dvh-var(--header-h,4rem)-2rem)] overflow-y-auto p-5"
            >
              {cuenta && propsCuenta ? (
                <div key={cuenta.id} className="animate-aparecer">
                  <h2 className="break-words text-lg font-semibold text-pos-forest">{cuenta.nombre}</h2>
                  <CuentaCliente {...propsCuenta} />
                </div>
              ) : (
                <EmptyState icon={MousePointerClick} message="Elige un cliente de la lista para ver su cuenta." />
              )}
            </section>
          )}
        </div>
      )}

      {/* Un modal a la vez: anular reemplaza a la cuenta y luego se vuelve a ella */}
      {!escritorio && propsCuenta && !anulando && <ModalCuentaCliente {...propsCuenta} onClose={() => verCuenta(null)} />}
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
            filtrar("TODOS");
            setBusqueda("");
            if (escritorio) setElegidoId(c.id);
            aviso.mostrar(`${c.nombre} quedó guardado.`);
          }}
          textoUsarExistente="Ver su cuenta"
          onUsarExistente={(c) => {
            qc.invalidateQueries({ queryKey: ["clientes-page"] });
            setCreando(false);
            filtrar("TODOS");
            setBusqueda("");
            verCuenta(c);
          }}
        />
      )}
      {pago.showPagoDeuda && <ModalPagarDeuda pago={pago} />}
    </div>
  );
}

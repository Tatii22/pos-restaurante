import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Bike, CheckCircle2, MousePointerClick, Plus, Search } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { cargarVentasTurno } from "../shared/api/ventasTurno";
import { Buscador } from "../shared/Buscador";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { MEDIA_ESCRITORIO, useMediaQuery } from "../shared/hooks/useMediaQuery";
import { ModalBase } from "../shared/ModalBase";
import { useAuthStore } from "../shared/store/authStore";
import { useTurnoStore } from "../shared/store/turnoStore";
import { getErrorMessageExcept, numeroPedido, resolverFormaPago } from "../shared/utils";
import type { Venta } from "../types";
import { coincideDomicilio, FILTROS_DOMICILIO, pasaFiltro, type FiltroDomicilio } from "./domicilios/filtroDomicilio";
import { GestionDomicilio, useDetalleDomicilio } from "./domicilios/GestionDomicilio";
import { ListaDomicilios } from "./domicilios/ListaDomicilios";
import { ModalConfirmarAccion } from "./domicilios/ModalConfirmarAccion";
import { ModalPasarAFiado } from "./domicilios/ModalPasarAFiado";
import { useDomicilioMutations } from "./domicilios/useDomicilioMutations";
import { ModalAnularVenta } from "./historial/ModalAnularVenta";
import { ModalCobro } from "./ventas/ModalCobro";
import { ID_CARGO, type CartItem } from "./ventas/tipos";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";

/** Paso abierto sobre el pedido seleccionado (uno a la vez). */
type Paso = "cobrar" | "despachar-fiado" | "cancelar" | "anular" | "fiado";

/** Domicilios del turno: la caja cobra y despacha; el domiciliario ajusta el valor, imprime o pasa a fiado. */
export function DomiciliosPage() {
  const { role, username } = useAuthStore();
  const { turno, isAbierto } = useTurnoStore();
  const escritorio = useMediaQuery(MEDIA_ESCRITORIO);
  const [filtro, setFiltro] = useState<FiltroDomicilio>("EN_PROCESO");
  const [busqueda, setBusqueda] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [paso, setPaso] = useState<Paso | null>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);

  const turnoActivoDomiQ = useQuery({
    queryKey: ["turno-activo-domi-domicilios", role],
    queryFn: () => posApi.getTurnoActivo(),
    enabled: role === "DOMI",
    retry: false
  });
  const turnoId = role === "CAJA" ? (isAbierto() ? turno?.id : undefined) : turnoActivoDomiQ.data?.id;

  const listQ = useQuery({
    queryKey: ["domicilios-list", role, turnoId],
    enabled: !!turnoId,
    queryFn: () => cargarVentasTurno(turnoId as number, "DOMICILIO"),
    // Los domicilios los registra otra persona desde otro equipo: aparecen solos
    refetchInterval: 30_000
  });

  const { dispatchM, cancelM, anularM, domicilioM, printCocinaM, printFacturaM, marcarFiadoM } = useDomicilioMutations(role);

  const pedidos = useMemo(() => listQ.data ?? [], [listQ.data]);
  const encontrados = useMemo(() => pedidos.filter((v) => coincideDomicilio(v, busqueda)), [pedidos, busqueda]);
  const visibles = useMemo(() => {
    const lista = encontrados.filter((v) => pasaFiltro(v, filtro));
    // En proceso: primero el que más lleva esperando. En lo demás, lo más reciente arriba.
    return filtro === "EN_PROCESO" ? lista.reverse() : lista;
  }, [encontrados, filtro]);

  const selected = pedidos.find((v) => v.id === selectedId) ?? null;
  const detalleQ = useDetalleDomicilio(selected?.id ?? null);

  if (role === "DOMI" && turnoActivoDomiQ.isLoading) return <LoadingState label="Cargando turno…" />;
  if (turnoActivoDomiQ.isError) {
    return <ErrorConReintento error={turnoActivoDomiQ.error} cargando={turnoActivoDomiQ.isFetching} onReintentar={() => turnoActivoDomiQ.refetch()} />;
  }
  if (!turnoId) {
    return (
      <section className="card p-4 md:p-6">
        <EmptyState icon={Bike} message="No hay un turno abierto. Aquí verás los domicilios cuando la caja abra turno." />
      </section>
    );
  }

  const ocupado =
    dispatchM.isPending || cancelM.isPending || anularM.isPending || domicilioM.isPending || printCocinaM.isPending || printFacturaM.isPending || marcarFiadoM.isPending;
  // Los errores de cobrar, cancelar, anular y fiado se ven en su modal
  const errorGestion = domicilioM.error || printCocinaM.error || printFacturaM.error;
  const mensajeErrorGestion = errorGestion && getErrorMessageExcept(errorGestion, ["valorDomicilio"]);

  function limpiarMensajes() {
    aviso.setValor(null);
    [dispatchM, cancelM, anularM, domicilioM, printCocinaM, printFacturaM, marcarFiadoM].forEach((m) => m.reset());
  }

  function verPedido(v: Venta | null) {
    limpiarMensajes();
    setPaso(null);
    setSelectedId(v?.id ?? null);
  }

  function abrirPaso(nuevo: Paso) {
    limpiarMensajes();
    setPaso(nuevo);
  }

  /** El pedido salió de la lista de trabajo: se cierra y se avisa. */
  function terminar(mensaje: string) {
    setPaso(null);
    setSelectedId(null);
    aviso.mostrar(mensaje);
  }

  function despachar(venta: Venta, efectivo: number, transferencia: number) {
    if (dispatchM.isPending) return;
    dispatchM.mutate(
      { id: venta.id, pagoEfectivo: efectivo, pagoTransferencia: transferencia, formaPago: resolverFormaPago(efectivo, transferencia) },
      { onSuccess: () => terminar(`Domicilio #${numeroPedido(venta)} despachado.`) }
    );
  }

  const carrito: CartItem[] = (detalleQ.data?.detalles ?? []).map((d, i) => ({
    id: d.productoId || -(i + 1),
    nombre: d.productoNombre,
    precio: d.precioUnitario,
    cantidad: d.cantidad,
    observacion: d.observacion ?? ""
  }));
  if (selected && Number(selected.valorDomicilio) > 0) {
    carrito.push({ id: ID_CARGO, nombre: "Domicilio", precio: Number(selected.valorDomicilio), cantidad: 1, observacion: "" });
  }

  const gestion = selected && (
    <div className="space-y-4">
      {aviso.valor && <Aviso mensaje={aviso.valor} className="top-0" />}
      {mensajeErrorGestion && <ErrorState message={mensajeErrorGestion} />}
      <GestionDomicilio
        venta={selected}
        role={role}
        ocupado={ocupado}
        onActualizarValor={(valor) => {
          limpiarMensajes();
          domicilioM.mutate({ id: selected.id, valor }, { onSuccess: () => aviso.mostrar("Se actualizó el valor del domicilio.") });
        }}
        guardandoValor={domicilioM.isPending}
        errorValor={domicilioM.error}
        onPasarAFiado={() => abrirPaso("fiado")}
        onImprimirCocina={() => {
          limpiarMensajes();
          printCocinaM.mutate(selected.id, { onSuccess: () => aviso.mostrar("Comanda enviada a la impresora.") });
        }}
        imprimiendoCocina={printCocinaM.isPending}
        onImprimirFactura={() => {
          limpiarMensajes();
          printFacturaM.mutate(selected.id, { onSuccess: () => aviso.mostrar("Factura enviada a la impresora.") });
        }}
        imprimiendoFactura={printFacturaM.isPending}
        onDespachar={() => abrirPaso(selected.condicionPago === "FIADO" ? "despachar-fiado" : "cobrar")}
        onCancelar={() => abrirPaso("cancelar")}
        onAnular={() => abrirPaso("anular")}
      />
    </div>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Domicilios</h1>
          <p className="text-sm text-pos-text/80">
            {role === "CAJA" ? "Toca un pedido para cobrarlo y despacharlo." : "Toca un pedido para ver la dirección y gestionarlo."}
          </p>
        </div>
        {role === "DOMI" && (
          <Link to="/ventas" className="btn-primary min-h-11">
            <Plus size={18} aria-hidden="true" />
            Nuevo domicilio
          </Link>
        )}
      </header>

      {!selected && aviso.valor && <Aviso mensaje={aviso.valor} className="top-[calc(var(--header-h,4rem)+0.5rem)]" />}
      {listQ.isLoading && <LoadingState label="Cargando domicilios…" rows={4} />}
      {listQ.isError && <ErrorConReintento error={listQ.error} cargando={listQ.isFetching} onReintentar={() => listQ.refetch()} />}

      {listQ.isSuccess && pedidos.length === 0 && (
        <section className="card p-4">
          <EmptyState
            icon={Bike}
            message={
              role === "CAJA"
                ? "Aún no hay domicilios en este turno. Aparecerán aquí cuando el domiciliario los registre."
                : "Aún no hay domicilios en este turno."
            }
          />
        </section>
      )}

      {pedidos.length > 0 && (
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="min-w-0 space-y-4">
            <div className="space-y-3">
              <Buscador
                etiqueta="Buscar domicilio"
                placeholder="N.º, cliente, teléfono o dirección…"
                valor={busqueda}
                onCambiar={setBusqueda}
              />
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por estado">
                {FILTROS_DOMICILIO.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={filtro === f.id}
                    className={`min-h-11 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest sm:px-4 ${
                      filtro === f.id
                        ? "border-pos-forest bg-pos-accentSoft text-pos-forest"
                        : "border-pos-border bg-pos-card text-pos-text hover:bg-pos-bg"
                    }`}
                    onClick={() => setFiltro(f.id)}
                  >
                    {f.etiqueta} <span className="tabular-nums">({encontrados.filter((v) => pasaFiltro(v, f.id)).length})</span>
                  </button>
                ))}
              </div>
            </div>

            {visibles.length > 0 ? (
              <ListaDomicilios pedidos={visibles} seleccionadoId={selected?.id ?? null} onVer={verPedido} />
            ) : (
              <section className="card p-4">
                {busqueda.trim() ? (
                  <EmptyState
                    icon={Search}
                    message={`Ningún domicilio de esta lista coincide con “${busqueda.trim()}”.`}
                    action={
                      <button type="button" className="btn-soft mt-2 min-h-11" onClick={() => setBusqueda("")}>
                        Borrar búsqueda
                      </button>
                    }
                  />
                ) : (
                  <EmptyState icon={Bike} message={FILTROS_DOMICILIO.find((f) => f.id === filtro)!.vacio} />
                )}
              </section>
            )}
          </div>

          {escritorio && (
            <section
              aria-label="Pedido seleccionado"
              className="card sticky top-[calc(var(--header-h,4rem)+1rem)] max-h-[calc(100dvh-var(--header-h,4rem)-2rem)] overflow-y-auto p-5"
            >
              {selected ? (
                <div key={selected.id} className="animate-aparecer">
                  <h2 className="mb-1 text-lg font-semibold text-pos-forest">Domicilio #{numeroPedido(selected)}</h2>
                  {gestion}
                </div>
              ) : (
                <EmptyState icon={MousePointerClick} message="Elige un pedido de la lista para verlo aquí." />
              )}
            </section>
          )}
        </div>
      )}

      {/* Mientras hay un paso abierto se quita el modal del pedido: no se apilan dos */}
      {!escritorio && selected && !paso && (
        <ModalBase titulo={`Domicilio #${numeroPedido(selected)}`} idTitulo="titulo-domicilio" onClose={() => verPedido(null)} ancho="max-w-lg" conBotonCerrar>
          {gestion}
        </ModalBase>
      )}

      {selected && paso === "cobrar" && role === "CAJA" && (
        <ModalCobro
          titulo={`Cobrar domicilio #${numeroPedido(selected)}`}
          total={Number(selected.total)}
          cart={carrito}
          descuentoValor={Number(selected.descuentoValor ?? 0)}
          usuario={username ?? ""}
          modoFiado={false}
          selectedCliente={null}
          esDomi={false}
          datosDomicilioValidos
          guardando={dispatchM.isPending}
          error={dispatchM.error}
          onClose={() => setPaso(null)}
          onFinalizar={(efectivo, transferencia) => despachar(selected, efectivo, transferencia)}
        />
      )}
      {selected && (paso === "cancelar" || paso === "despachar-fiado") && (
        <ModalConfirmarAccion
          venta={selected}
          accion={paso}
          guardando={cancelM.isPending || dispatchM.isPending}
          error={cancelM.error || dispatchM.error}
          onNo={() => setPaso(null)}
          onSi={() => {
            if (paso === "despachar-fiado") despachar(selected, 0, 0);
            else cancelM.mutate(selected.id, { onSuccess: () => terminar(`Pedido #${numeroPedido(selected)} cancelado.`) });
          }}
        />
      )}
      {selected && paso === "anular" && (
        <ModalAnularVenta
          venta={selected}
          guardando={anularM.isPending}
          error={anularM.error}
          onCancelar={() => setPaso(null)}
          onAnular={(motivo) =>
            anularM.mutate({ id: selected.id, motivo }, { onSuccess: () => terminar(`La venta #${numeroPedido(selected)} quedó anulada.`) })
          }
        />
      )}
      {selected && paso === "fiado" && (
        <ModalPasarAFiado
          venta={selected}
          guardando={marcarFiadoM.isPending}
          error={marcarFiadoM.error}
          onCancelar={() => setPaso(null)}
          onConfirmar={(pagoEfectivo, pagoTransferencia) =>
            marcarFiadoM.mutate(
              {
                id: selected.id,
                clienteId: selected.clienteId ?? undefined,
                clienteNombre: selected.clienteNombre || "",
                clienteTelefono: selected.telefono || "",
                pagoEfectivo,
                pagoTransferencia
              },
              { onSuccess: () => terminar(`El pedido #${numeroPedido(selected)} quedó fiado y despachado.`) }
            )
          }
        />
      )}
    </div>
  );
}

/** Se queda fijo arriba al bajar; `className` da la distancia (bajo el encabezado o dentro del panel). */
function Aviso({ mensaje, className }: { mensaje: string; className: string }) {
  return (
    <p
      role="status"
      className={`sticky z-10 flex animate-entrar items-center gap-3 rounded-xl border border-pos-accent/50 bg-pos-accentSoft px-4 py-3 text-sm font-semibold text-pos-forest ${className}`}
    >
      <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
      {mensaje}
    </p>
  );
}

function ErrorConReintento({ error, cargando, onReintentar }: { error: unknown; cargando: boolean; onReintentar: () => void }) {
  return (
    <div className="space-y-2">
      <ErrorState error={error} />
      <button type="button" className="btn-ghost min-h-11" onClick={onReintentar} disabled={cargando}>
        {cargando ? "Cargando…" : "Reintentar"}
      </button>
    </div>
  );
}

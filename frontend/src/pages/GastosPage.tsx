import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Receipt, Search } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { Aviso } from "../shared/Aviso";
import { Buscador } from "../shared/Buscador";
import { DateRangePicker } from "../shared/DateRangePicker";
import { startOfMonth, today } from "../shared/dateUtils";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { FiltroChips } from "../shared/FiltroChips";
import { useAuthStore } from "../shared/store/authStore";
import { useTurnoStore } from "../shared/store/turnoStore";
import { money } from "../shared/utils";
import { FormularioGasto, type NuevoGasto } from "./gastos/FormularioGasto";
import { coincideGasto, desdeAdmin, desdeCaja, ordenarGastos, sumarGastos, type Gasto, type OrigenGasto } from "./gastos/gasto";
import { ListaGastos } from "./gastos/ListaGastos";
import { ModalEliminarGasto } from "./gastos/ModalEliminarGasto";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";

type FiltroOrigen = "TODOS" | OrigenGasto;

/** Consultas que cambian al registrar o eliminar un gasto. */
const CLAVES_GASTOS = [
  "gastos-admin-rango",
  "gastos-caja-rango",
  "gastos-caja-turno-activo",
  "turno-activo-layout",
  "historial-turno-ventas",
  "dashboard-rent-month",
  "reportes-rentabilidad",
  "reportes-rentabilidad-mes"
];

/** CAJA: gastos del turno abierto. ADMIN: gastos administrativos y de caja por rango de fechas. */
export function GastosPage() {
  const qc = useQueryClient();
  const { role } = useAuthStore();
  const { isActivo, setTurno } = useTurnoStore();
  const esAdmin = role === "ADMIN";
  const habilitado = esAdmin || isActivo();
  const [inicio, setInicio] = useState(startOfMonth);
  const [fin, setFin] = useState(today);
  const [origen, setOrigen] = useState<FiltroOrigen>("TODOS");
  const [busqueda, setBusqueda] = useState("");
  const [porEliminar, setPorEliminar] = useState<Gasto | null>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);

  const tiposQ = useQuery({ queryKey: ["tipos-gasto"], queryFn: () => posApi.getTiposGasto(), enabled: habilitado });
  const cajaQ = useQuery({
    queryKey: esAdmin ? ["gastos-caja-rango", inicio, fin] : ["gastos-caja-turno-activo"],
    queryFn: () => (esAdmin ? posApi.getGastosCajaByRango(inicio, fin) : posApi.getGastosCaja()),
    enabled: habilitado
  });
  const adminQ = useQuery({
    queryKey: ["gastos-admin-rango", inicio, fin],
    queryFn: () => posApi.getGastosAdminByRango(inicio, fin),
    enabled: esAdmin
  });

  function refrescar() {
    CLAVES_GASTOS.forEach((clave) => qc.invalidateQueries({ queryKey: [clave] }));
    if (!esAdmin) posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
  }

  const registrarM = useMutation({
    mutationFn: async ({ fecha, ...gasto }: NuevoGasto) => {
      if (esAdmin) await posApi.registrarGastoAdmin({ fecha, ...gasto });
      else await posApi.registrarGastoCaja(gasto);
    },
    onSuccess: (_, gasto) => {
      aviso.mostrar(`Se registró “${gasto.descripcion}” por ${money.format(gasto.montoEfectivo + gasto.montoTransferencia)}.`);
      refrescar();
    }
  });

  const eliminarM = useMutation({
    mutationFn: (g: Gasto) => (g.origen === "CAJA" ? posApi.eliminarGastoCaja(g.id) : posApi.eliminarGastoAdmin(g.id)),
    onSuccess: (_, g) => {
      setPorEliminar(null);
      aviso.mostrar(`Se eliminó “${g.descripcion}”.`);
      refrescar();
    }
  });

  const gastos = useMemo(
    () => ordenarGastos([...(cajaQ.data ?? []).map(desdeCaja), ...(esAdmin ? (adminQ.data ?? []).map(desdeAdmin) : [])]),
    [cajaQ.data, adminQ.data, esAdmin]
  );
  const encontrados = useMemo(() => gastos.filter((g) => coincideGasto(g, busqueda)), [gastos, busqueda]);
  const visibles = origen === "TODOS" ? encontrados : encontrados.filter((g) => g.origen === origen);
  const total = sumarGastos(visibles);

  const cargando = cajaQ.isLoading || adminQ.isLoading;
  // Si falla una de las dos listas no se muestra un total incompleto
  const error = cajaQ.error || (esAdmin && adminQ.error);
  const cuantos = (o: OrigenGasto) => encontrados.filter((g) => g.origen === o).length;

  const encabezado = (
    <header>
      <h1 className="text-2xl font-semibold text-pos-forest">Gastos</h1>
      <p className="text-sm text-pos-text/80">
        {esAdmin ? "Registra los gastos del restaurante y revisa también los de la caja." : "Registra lo que sale de la caja en este turno."}
      </p>
    </header>
  );

  if (!habilitado) {
    return (
      <div className="space-y-4">
        {encabezado}
        <section className="card p-4 md:p-6">
          <EmptyState icon={Receipt} message="No hay un turno abierto. Abre el turno para registrar gastos de caja." />
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {encabezado}
      {aviso.valor && <Aviso mensaje={aviso.valor} />}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-6">
        <section aria-labelledby="titulo-nuevo-gasto" className="card p-4 md:p-5 lg:sticky lg:top-[calc(var(--header-h,4rem)+1rem)]">
          <h2 id="titulo-nuevo-gasto" className="mb-4 text-lg font-semibold text-pos-forest">
            {esAdmin ? "Nuevo gasto administrativo" : "Nuevo gasto"}
          </h2>
          <FormularioGasto
            conFecha={esAdmin}
            tipos={tiposQ.data ?? []}
            cargandoTipos={tiposQ.isLoading}
            errorTipos={tiposQ.isError}
            onReintentarTipos={() => tiposQ.refetch()}
            guardando={registrarM.isPending}
            error={registrarM.error}
            onRegistrar={(gasto, limpiar) => registrarM.mutate(gasto, { onSuccess: limpiar })}
          />
        </section>

        <section aria-labelledby="titulo-lista-gastos" className="min-w-0 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 id="titulo-lista-gastos" className="text-lg font-semibold text-pos-forest">
              {esAdmin ? "Gastos registrados" : "Gastos de este turno"}
            </h2>
            {!cargando && !error && visibles.length > 0 && (
              <p className="text-sm tabular-nums text-pos-text/80 sm:text-right">
                <span className="block text-2xl font-bold text-pos-text">{money.format(total.monto)}</span>
                Efectivo {money.format(total.efectivo)} · Transferencia {money.format(total.transferencia)}
              </p>
            )}
          </div>

          {esAdmin && (
            <DateRangePicker
              fi={inicio}
              ff={fin}
              onRangeChange={(desde, hasta) => {
                setInicio(desde);
                setFin(hasta);
              }}
            />
          )}
          {!error && gastos.length > 5 && (
            <Buscador etiqueta="Buscar gasto" placeholder="Descripción o tipo…" valor={busqueda} onCambiar={setBusqueda} />
          )}
          {esAdmin && !error && gastos.length > 0 && (
            <FiltroChips<FiltroOrigen>
              etiqueta="Filtrar por origen"
              opciones={[
                { id: "TODOS", etiqueta: "Todos", cantidad: encontrados.length },
                { id: "ADMIN", etiqueta: "Administrativos", cantidad: cuantos("ADMIN") },
                { id: "CAJA", etiqueta: "De caja", cantidad: cuantos("CAJA") }
              ]}
              valor={origen}
              onCambiar={setOrigen}
            />
          )}

          {cargando && <LoadingState label="Cargando gastos…" rows={4} />}
          {!cargando && !!error && (
            <div className="space-y-2">
              <ErrorState error={error} />
              <button
                type="button"
                className="btn-ghost min-h-11"
                aria-busy={cajaQ.isFetching || adminQ.isFetching}
                disabled={cajaQ.isFetching || adminQ.isFetching}
                onClick={() => {
                  cajaQ.refetch();
                  if (esAdmin) adminQ.refetch();
                }}
              >
                {cajaQ.isFetching || adminQ.isFetching ? "Cargando…" : "Reintentar"}
              </button>
            </div>
          )}
          {!cargando && !error && visibles.length === 0 && (
            <div className="card p-4">
              {gastos.length === 0 ? (
                <EmptyState icon={Receipt} message={esAdmin ? "No hay gastos en esas fechas." : "Aún no hay gastos en este turno."} />
              ) : (
                <EmptyState
                  icon={Search}
                  message="Ningún gasto coincide con lo que buscas."
                  action={
                    <button
                      type="button"
                      className="btn-soft mt-2 min-h-11"
                      onClick={() => {
                        setBusqueda("");
                        setOrigen("TODOS");
                      }}
                    >
                      Ver todos
                    </button>
                  }
                />
              )}
            </div>
          )}
          {!cargando && !error && visibles.length > 0 && (
            <ListaGastos
              gastos={visibles}
              porDia={esAdmin}
              onEliminar={
                esAdmin
                  ? (g) => {
                      eliminarM.reset();
                      setPorEliminar(g);
                    }
                  : undefined
              }
            />
          )}
        </section>
      </div>

      {porEliminar && (
        <ModalEliminarGasto
          gasto={porEliminar}
          eliminando={eliminarM.isPending}
          error={eliminarM.error}
          onCancelar={() => setPorEliminar(null)}
          onEliminar={() => eliminarM.mutate(porEliminar)}
        />
      )}
    </div>
  );
}

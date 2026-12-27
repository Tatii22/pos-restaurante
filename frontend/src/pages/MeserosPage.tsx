import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, UserPlus, Users, X } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import type { FiltroPagoMesero, MeseroPendientes, VentaMesero } from "../shared/types";
import { DETALLE_MESERO_KEY } from "./meseros/DetalleMesero";
import { GestionMeserosDelDia, MESEROS_TEMPORALES_KEY } from "./meseros/GestionMeserosDelDia";
import { ModalConfirmarEntrega, type ConfirmacionPendiente } from "./meseros/ModalConfirmarEntrega";
import { sumarVentas } from "./meseros/pagoMesero";
import { ResumenTotales } from "./meseros/ResumenTotales";
import { TablaMeseros } from "./meseros/TablaMeseros";
import { MESEROS_PENDIENTES_KEY, useMeserosPendientes } from "./meseros/useMeserosPendientes";

type Pestana = "pendientes" | "dia";

const PESTANAS: { id: Pestana; etiqueta: string }[] = [
  { id: "pendientes", etiqueta: "Por confirmar" },
  { id: "dia", etiqueta: "Meseros del día" }
];

/** Todas las ventas pendientes de un mesero con esa forma de pago, en páginas del tamaño máximo del backend. */
async function cargarTodasPendientes(usuarioId: number, tipo: FiltroPagoMesero): Promise<VentaMesero[]> {
  const ventas: VentaMesero[] = [];
  for (let page = 0; ; page++) {
    const pagina = await posApi.getPendientesMesero(usuarioId, tipo, page, 500);
    ventas.push(...pagina.ventas);
    if (!pagina.hasNext) return ventas;
  }
}

/**
 * La caja confirma las ventas de los meseros (efectivo entregado y transferencias que
 * llegaron) y gestiona los meseros del día.
 */
export function MeserosPage() {
  const qc = useQueryClient();
  const pendientesQ = useMeserosPendientes();
  const [pestana, setPestana] = useState<Pestana>("pendientes");
  const [confirmacion, setConfirmacion] = useState<ConfirmacionPendiente | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cargandoTodoDe, setCargandoTodoDe] = useState<number | null>(null);
  const [errorTodo, setErrorTodo] = useState<unknown>(null);

  const confirmarM = useMutation({
    // Siempre por ids: se confirma exactamente lo que la caja vio, no una venta que el
    // mesero haya registrado después.
    mutationFn: (c: ConfirmacionPendiente) => posApi.confirmarVentasMesero({ ventaIds: c.ventaIds }),
    onSuccess: (resultado, c) => {
      setConfirmacion(null);
      setAviso(
        resultado.confirmadas === 1
          ? `Se confirmó 1 venta de ${c.nombre}.`
          : `Se confirmaron ${resultado.confirmadas} ventas de ${c.nombre}.`
      );
      qc.invalidateQueries({ queryKey: MESEROS_PENDIENTES_KEY });
      qc.invalidateQueries({ queryKey: [DETALLE_MESERO_KEY] });
      qc.invalidateQueries({ queryKey: MESEROS_TEMPORALES_KEY });
    }
  });

  function abrirConfirmacion(c: ConfirmacionPendiente) {
    confirmarM.reset();
    setAviso(null);
    setErrorTodo(null);
    setConfirmacion(c);
  }

  async function pedirConfirmarTodo(mesero: MeseroPendientes, tipo: FiltroPagoMesero) {
    setCargandoTodoDe(mesero.usuarioId);
    setErrorTodo(null);
    try {
      const ventas = await cargarTodasPendientes(mesero.usuarioId, tipo);
      if (ventas.length === 0) {
        qc.invalidateQueries({ queryKey: MESEROS_PENDIENTES_KEY });
        return;
      }
      abrirConfirmacion({
        usuarioId: mesero.usuarioId,
        nombre: mesero.nombre,
        ventaIds: ventas.map((v) => v.id),
        cantidad: ventas.length,
        ...sumarVentas(ventas)
      });
    } catch (e) {
      setErrorTodo(e);
    } finally {
      setCargandoTodoDe(null);
    }
  }

  const meseros = pendientesQ.data ?? [];
  const hayPendientes = pendientesQ.totalVentas > 0;
  const ocupado = confirmarM.isPending || cargandoTodoDe !== null;

  return (
    <div className="space-y-4 md:space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Meseros</h1>
        <p className="text-sm text-pos-text/80">Confirma el efectivo que te entregan y las transferencias que llegaron.</p>
      </header>

      <div className="flex w-full rounded-xl border border-pos-border bg-pos-card p-1 sm:inline-flex sm:w-auto" role="tablist" aria-label="Secciones de meseros">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            id={`tab-${p.id}`}
            type="button"
            role="tab"
            aria-selected={pestana === p.id}
            aria-controls={`panel-${p.id}`}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest sm:flex-none ${
              pestana === p.id ? "bg-pos-accentSoft text-pos-text" : "text-pos-text/80 hover:bg-pos-bg"
            }`}
            onClick={() => {
              setPestana(p.id);
              setAviso(null);
            }}
          >
            {p.etiqueta}
            {p.id === "pendientes" && hayPendientes && (
              <span className="badge border border-pos-warning bg-pos-warningSoft tabular-nums text-pos-text">{pendientesQ.totalVentas}</span>
            )}
          </button>
        ))}
      </div>

      {aviso && (
        <div
          role="status"
          className="flex animate-entrar items-center gap-3 rounded-xl border border-pos-accent/50 bg-pos-accentSoft py-1 pl-4 pr-1 text-sm font-semibold text-pos-forest"
        >
          <CheckCircle2 size={18} aria-hidden="true" className="shrink-0" />
          <span>{aviso}</span>
          <button aria-label="Cerrar aviso" className="btn ml-auto h-11 w-11 shrink-0 p-0 hover:bg-pos-card/60" onClick={() => setAviso(null)}>
            <X size={18} />
          </button>
        </div>
      )}

      {pestana === "pendientes" ? (
        <div id="panel-pendientes" role="tabpanel" aria-labelledby="tab-pendientes" className="space-y-4">
          {pendientesQ.isLoading ? (
            <LoadingState label="Cargando ventas de meseros…" />
          ) : pendientesQ.isError && meseros.length === 0 ? (
            <ErrorState error={pendientesQ.error} />
          ) : (
            <>
              {/* Con un solo mesero, su fila ya dice lo mismo */}
              {meseros.filter((m) => m.cantidadVentas > 0).length > 1 && <ResumenTotales meseros={meseros} />}
              {!!errorTodo && <ErrorState error={errorTodo} />}
              {!hayPendientes && (
                <section className="card p-4 md:p-6">
                  {meseros.length === 0 ? (
                    <EmptyState
                      icon={Users}
                      message="Aún no hay meseros en este turno."
                      action={
                        <button type="button" className="btn-soft mt-2 min-h-11" onClick={() => setPestana("dia")}>
                          <UserPlus size={18} />
                          Agregar un mesero
                        </button>
                      }
                    />
                  ) : (
                    <EmptyState
                      icon={CheckCircle2}
                      message="Todo confirmado: los meseros no te deben nada."
                      action={
                        <Link to="/turnos" className="btn-soft mt-2 min-h-11">
                          Ir a cerrar turno
                        </Link>
                      }
                    />
                  )}
                </section>
              )}
              {meseros.length > 0 && (
                <TablaMeseros
                  meseros={meseros}
                  deshabilitado={ocupado}
                  cargandoTodoDe={cargandoTodoDe}
                  onConfirmarTodo={pedirConfirmarTodo}
                  onConfirmar={abrirConfirmacion}
                />
              )}
            </>
          )}
        </div>
      ) : (
        <div id="panel-dia" role="tabpanel" aria-labelledby="tab-dia">
          <GestionMeserosDelDia />
        </div>
      )}

      {confirmacion && (
        <ModalConfirmarEntrega
          confirmacion={confirmacion}
          guardando={confirmarM.isPending}
          error={confirmarM.error}
          onCancelar={() => setConfirmacion(null)}
          onConfirmar={() => confirmarM.mutate(confirmacion)}
        />
      )}
    </div>
  );
}

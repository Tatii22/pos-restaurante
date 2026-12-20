import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, UserCheck, X } from "lucide-react";
import { posApi } from "../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import type { MeseroPendientes } from "../shared/types";
import { ModalConfirmarEntrega, type ConfirmacionPendiente } from "./meseros/ModalConfirmarEntrega";
import { MeserosDelDia } from "./meseros/MeserosDelDia";
import { TarjetaMesero } from "./meseros/TarjetaMesero";
import { MESEROS_PENDIENTES_KEY, useMeserosPendientes } from "./meseros/useMeserosPendientes";

/**
 * La caja confirma las ventas de los meseros: el efectivo que le entregaron y
 * las transferencias que verificó en la cuenta del restaurante.
 */
export function MeserosPage() {
  const qc = useQueryClient();
  const pendientesQ = useMeserosPendientes();
  const [seleccionadas, setSeleccionadas] = useState<Set<number>>(new Set());
  const [confirmacion, setConfirmacion] = useState<ConfirmacionPendiente | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const confirmarM = useMutation({
    // Siempre por ids: se confirma exactamente lo que la caja vio en pantalla, no una
    // venta que el mesero haya registrado después del último refresco.
    mutationFn: (c: ConfirmacionPendiente) => posApi.confirmarVentasMesero({ ventaIds: c.ventaIds }),
    onSuccess: (resultado, c) => {
      setSeleccionadas((prev) => {
        const next = new Set(prev);
        c.ventaIds.forEach((id) => next.delete(id));
        return next;
      });
      setConfirmacion(null);
      setAviso(
        resultado.confirmadas === 1
          ? `Se confirmó 1 venta de ${c.nombre}.`
          : `Se confirmaron ${resultado.confirmadas} ventas de ${c.nombre}.`
      );
      qc.invalidateQueries({ queryKey: MESEROS_PENDIENTES_KEY });
    }
  });

  function toggle(id: number) {
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleTodas(mesero: MeseroPendientes, marcar: boolean) {
    setSeleccionadas((prev) => {
      const next = new Set(prev);
      mesero.ventas.forEach((v) => (marcar ? next.add(v.id) : next.delete(v.id)));
      return next;
    });
  }

  function pedirConfirmacion(mesero: MeseroPendientes, soloSeleccionadas: boolean) {
    const ventas = soloSeleccionadas ? mesero.ventas.filter((v) => seleccionadas.has(v.id)) : mesero.ventas;
    if (ventas.length === 0) return;
    confirmarM.reset();
    setAviso(null);
    setConfirmacion({
      usuario: mesero.usuario,
      nombre: mesero.nombre,
      ventaIds: ventas.map((v) => v.id),
      cantidad: ventas.length,
      efectivo: ventas.reduce((s, v) => s + Number(v.pagoEfectivo), 0),
      transferencia: ventas.reduce((s, v) => s + Number(v.pagoTransferencia), 0)
    });
  }

  const meseros = pendientesQ.data ?? [];

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Meseros</h1>
        <p className="text-sm text-pos-muted">
          Confirma el efectivo que te entregan y las transferencias que llegaron, y gestiona los meseros del día.
          Se actualiza cada 30 segundos.
        </p>
      </header>

      {aviso && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-xl border border-pos-accent/50 bg-pos-accentSoft px-4 py-3 text-sm font-semibold text-pos-forest"
        >
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>{aviso}</span>
          <button aria-label="Cerrar aviso" className="btn-ghost ml-auto p-1" onClick={() => setAviso(null)}>
            <X size={18} />
          </button>
        </div>
      )}

      {pendientesQ.isLoading ? (
        <LoadingState label="Cargando ventas de meseros…" />
      ) : pendientesQ.isError && meseros.length === 0 ? (
        <ErrorState error={pendientesQ.error} />
      ) : meseros.length === 0 ? (
        <section className="card p-4 md:p-6">
          <EmptyState icon={UserCheck} message="No hay ventas de meseros por confirmar." />
        </section>
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {meseros.map((mesero) => (
            <TarjetaMesero
              key={mesero.usuario}
              mesero={mesero}
              seleccionadas={seleccionadas}
              onToggle={toggle}
              onToggleTodas={(marcar) => toggleTodas(mesero, marcar)}
              onConfirmarSeleccionadas={() => pedirConfirmacion(mesero, true)}
              onConfirmarTodo={() => pedirConfirmacion(mesero, false)}
              deshabilitado={confirmarM.isPending}
            />
          ))}
        </div>
      )}

      <MeserosDelDia />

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

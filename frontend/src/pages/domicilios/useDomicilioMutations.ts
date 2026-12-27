import { useMutation, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { useTurnoStore } from "../../shared/store/turnoStore";
import type { Role } from "../../types";

/** Mutaciones de la pantalla de domicilios, con las invalidaciones de cada una. */
export function useDomicilioMutations(role: Role | null) {
  const qc = useQueryClient();
  const { setTurno } = useTurnoStore();

  /** Lo que muestra la caja del turno: total vendido, historial y deudas de clientes. */
  async function refrescarCaja() {
    await qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
    await qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
    await qc.invalidateQueries({ queryKey: ["fiados-clientes-menu"] });
    await qc.invalidateQueries({ queryKey: ["clientes-page"] });
    await qc.invalidateQueries({ queryKey: ["cliente-detalle"] });
    if (role === "CAJA") {
      posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
    }
  }

  const dispatchM = useMutation({
    mutationFn: (payload: { id: number; pagoEfectivo: number; pagoTransferencia: number; formaPago: "EFECTIVO" | "TRANSFERENCIA" }) =>
      posApi.despachar(payload.id, {
        formaPago: payload.formaPago,
        pagoEfectivo: payload.pagoEfectivo,
        pagoTransferencia: payload.pagoTransferencia
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await refrescarCaja();
    }
  });
  const cancelM = useMutation({
    mutationFn: (id: number) => posApi.cancelar(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      await qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      await refrescarCaja();
    }
  });
  const anularM = useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo: string }) => posApi.anular(id, { motivo }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      await qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      await refrescarCaja();
    }
  });
  const domicilioM = useMutation({
    mutationFn: ({ id, valor }: { id: number; valor: number }) => posApi.actualizarValorDomicilio(id, valor),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await refrescarCaja();
    }
  });
  const printCocinaM = useMutation({
    mutationFn: (id: number) => posApi.imprimirCocina(id)
  });
  const printFacturaM = useMutation({
    mutationFn: (id: number) => posApi.imprimirFactura(id)
  });
  const marcarFiadoM = useMutation({
    mutationFn: (payload: {
      id: number;
      clienteId?: number;
      clienteNombre: string;
      clienteTelefono: string;
      pagoEfectivo: number;
      pagoTransferencia: number;
    }) =>
      posApi.marcarVentaComoFiado(payload.id, {
        clienteId: payload.clienteId,
        clienteNombre: payload.clienteNombre,
        clienteTelefono: payload.clienteTelefono,
        pagoEfectivo: payload.pagoEfectivo,
        pagoTransferencia: payload.pagoTransferencia
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await refrescarCaja();
    }
  });

  return { dispatchM, cancelM, anularM, domicilioM, printCocinaM, printFacturaM, marcarFiadoM };
}

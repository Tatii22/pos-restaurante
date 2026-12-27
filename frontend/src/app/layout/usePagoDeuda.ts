import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../../shared/api/posApi";
import { useTurnoStore } from "../../shared/store/turnoStore";
import { aplicarTeclaMonto } from "../../shared/TecladoMonto";
import type { Role } from "../../shared/types";
import { parseCurrencyInput } from "../../shared/utils";

type Params = {
  fiadosEnabled: boolean;
  /** Con el menú de fiados abierto ya se precargan los clientes con deuda. */
  showFiadosMenu: boolean;
  resolvedRole: Role | null;
};

/** Estado y operaciones del modal "Pagar deuda" (abono de un cliente fiado). */
export function usePagoDeuda({ fiadosEnabled, showFiadosMenu, resolvedRole }: Params) {
  const queryClient = useQueryClient();
  const { setTurno } = useTurnoStore();
  const [showPagoDeuda, setShowPagoDeuda] = useState(false);
  const [selectedClienteId, setSelectedClienteId] = useState<number | null>(null);
  const [abonoEfectivo, setAbonoEfectivo] = useState("0");
  const [abonoTransferencia, setAbonoTransferencia] = useState("0");
  const [abonoObservacion, setAbonoObservacion] = useState("");
  const [activeDebtField, setActiveDebtField] = useState<"TRANSFERENCIA" | "EFECTIVO">("EFECTIVO");

  const clientesQ = useQuery({
    queryKey: ["fiados-clientes-menu", fiadosEnabled, showPagoDeuda],
    queryFn: () => posApi.getClientes(true),
    enabled: fiadosEnabled && (showFiadosMenu || showPagoDeuda)
  });
  const clienteDetalleQ = useQuery({
    queryKey: ["fiado-cliente-detalle-layout", selectedClienteId],
    queryFn: () => posApi.getClienteById(selectedClienteId as number),
    enabled: showPagoDeuda && !!selectedClienteId
  });
  const abonoM = useMutation({
    mutationFn: () =>
      posApi.registrarAbonoFiado({
        clienteId: selectedClienteId as number,
        montoEfectivo: parseCurrencyInput(abonoEfectivo),
        montoTransferencia: parseCurrencyInput(abonoTransferencia),
        observacion: abonoObservacion.trim() || undefined
      }),
    onSuccess: async () => {
      setShowPagoDeuda(false);
      setSelectedClienteId(null);
      limpiarAbono();
      await queryClient.invalidateQueries({ queryKey: ["fiados-clientes-menu"] });
      await queryClient.invalidateQueries({ queryKey: ["fiado-cliente-detalle-layout"] });
      await queryClient.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      await queryClient.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      if (resolvedRole === "CAJA") {
        posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      }
    }
  });

  const montoEfectivo = parseCurrencyInput(abonoEfectivo);
  const montoTransferencia = parseCurrencyInput(abonoTransferencia);
  const totalAbono = montoEfectivo + montoTransferencia;

  function limpiarAbono() {
    setAbonoEfectivo("0");
    setAbonoTransferencia("0");
    setAbonoObservacion("");
    setActiveDebtField("EFECTIVO");
  }

  /** Cambia de cliente (null = volver a la lista) sin arrastrar lo escrito para el anterior. */
  function elegirCliente(id: number | null) {
    abonoM.reset();
    limpiarAbono();
    setSelectedClienteId(id);
  }

  function pushDebtCalcValue(token: string) {
    // Máximo 9 dígitos, igual que al escribir en el campo
    const aplicar = (prev: string) => aplicarTeclaMonto(prev, token).replace(/^0+(?=\d)/, "").slice(0, 9);
    if (activeDebtField === "TRANSFERENCIA") setAbonoTransferencia(aplicar);
    else setAbonoEfectivo(aplicar);
  }

  function abrir() {
    abonoM.reset();
    setShowPagoDeuda(true);
  }

  function cerrar() {
    setShowPagoDeuda(false);
    elegirCliente(null);
  }

  return {
    showPagoDeuda,
    selectedClienteId,
    elegirCliente,
    montoEfectivo,
    setAbonoEfectivo,
    montoTransferencia,
    setAbonoTransferencia,
    abonoObservacion,
    setAbonoObservacion,
    activeDebtField,
    setActiveDebtField,
    clientesQ,
    clienteDetalleQ,
    abonoM,
    totalAbono,
    pushDebtCalcValue,
    abrir,
    cerrar
  };
}

export type PagoDeudaState = ReturnType<typeof usePagoDeuda>;

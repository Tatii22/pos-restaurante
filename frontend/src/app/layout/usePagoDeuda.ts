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
      setAbonoEfectivo("0");
      setAbonoTransferencia("0");
      setAbonoObservacion("");
      await queryClient.invalidateQueries({ queryKey: ["fiados-clientes-menu"] });
      await queryClient.invalidateQueries({ queryKey: ["fiado-cliente-detalle-layout"] });
      await queryClient.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      await queryClient.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      if (resolvedRole === "CAJA") {
        posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      }
    }
  });

  const totalAbono = parseCurrencyInput(abonoEfectivo) + parseCurrencyInput(abonoTransferencia);

  function pushDebtCalcValue(token: string) {
    if (activeDebtField === "TRANSFERENCIA") {
      setAbonoTransferencia((prev) => aplicarTeclaMonto(prev, token));
    } else {
      setAbonoEfectivo((prev) => aplicarTeclaMonto(prev, token));
    }
  }

  function abrir() {
    abonoM.reset();
    setShowPagoDeuda(true);
  }

  function cerrar() {
    setShowPagoDeuda(false);
    setSelectedClienteId(null);
  }

  return {
    showPagoDeuda,
    selectedClienteId,
    setSelectedClienteId,
    abonoEfectivo,
    setAbonoEfectivo,
    abonoTransferencia,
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

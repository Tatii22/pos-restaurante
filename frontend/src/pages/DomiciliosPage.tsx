import { useMemo, useState } from "react";
import { Bike, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { useAuthStore } from "../shared/store/authStore";
import { useTurnoStore } from "../shared/store/turnoStore";
import { getErrorMessageExcept } from "../shared/utils";
import { EmptyState, ErrorState, LoadingState } from "../shared/EstadosVista";
import { useCurrencyInput } from "../shared/hooks";
import { aplicarTeclaMonto } from "../shared/TecladoMonto";
import type { Venta } from "../types";
import { parseAmount } from "./domicilios/estadoDomicilio";
import { GestionDomicilio } from "./domicilios/GestionDomicilio";
import { ListaDomicilios } from "./domicilios/ListaDomicilios";
import { ModalCobroDomicilio } from "./domicilios/ModalCobroDomicilio";
import { ModalConfirmarAccion, type AccionDomicilio } from "./domicilios/ModalConfirmarAccion";
import { ModalPasarAFiado, type ConfirmacionFiado } from "./domicilios/ModalPasarAFiado";
import { useDomicilioMutations } from "./domicilios/useDomicilioMutations";

export function DomiciliosPage() {
  const { role } = useAuthStore();
  const { turno, isAbierto } = useTurnoStore();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [nuevoDomicilio, setNuevoDomicilio] = useState<string>("0");
  const [confirm, setConfirm] = useState<AccionDomicilio | null>(null);
  const [confirmFiado, setConfirmFiado] = useState<ConfirmacionFiado | null>(null);
  const fiadoEfectivo = useCurrencyInput("", { maxDigits: 9, allowZero: true });
  const fiadoTransferencia = useCurrencyInput("", { maxDigits: 9, allowZero: true });
  const [showCobro, setShowCobro] = useState(false);
  const [pagoEfectivo, setPagoEfectivo] = useState<string>("");
  const [pagoTransferencia, setPagoTransferencia] = useState<string>("");
  const [activeCalcField, setActiveCalcField] = useState<"TRANSFERENCIA" | "EFECTIVO">("EFECTIVO");

  const turnoActivoDomiQ = useQuery({
    queryKey: ["turno-activo-domi-domicilios", role],
    queryFn: () => posApi.getTurnoActivo(),
    enabled: role === "DOMI",
    retry: false
  });

  const turnoIdFiltro = role === "CAJA" ? turno?.id : turnoActivoDomiQ.data?.id;

  const listQ = useQuery({
    queryKey: ["domicilios-list", role, turnoIdFiltro],
    enabled: !!turnoIdFiltro,
    queryFn: () =>
      posApi.getVentas({
        tipoVenta: "DOMICILIO",
        turnoId: turnoIdFiltro,
        page: 0,
        size: 80
      })
  });

  const numeracionTurno = useMemo(() => {
    const ventasOrdenadas = [...(listQ.data?.content || [])].sort((a, b) => {
      const fechaA = new Date(a.fecha).getTime();
      const fechaB = new Date(b.fecha).getTime();
      if (fechaA !== fechaB) return fechaA - fechaB;
      return a.id - b.id;
    });
    return new Map(ventasOrdenadas.map((venta, index) => [venta.id, index + 1]));
  }, [listQ.data?.content]);

  const selected = useMemo(
    () => (listQ.data?.content || []).find((v) => v.id === selectedId) ?? null,
    [listQ.data, selectedId]
  );
  const montoTotal = selected?.total || 0;
  const montoEfectivo = parseAmount(pagoEfectivo);
  const montoTransferencia = parseAmount(pagoTransferencia);
  const totalPagado = montoEfectivo + montoTransferencia;
  const faltante = Math.max(0, montoTotal - totalPagado);
  const vueltas = Math.max(0, totalPagado - montoTotal);
  const nuevoDomicilioNumero = parseAmount(nuevoDomicilio);
  const valorDomicilioValido = nuevoDomicilio.trim().length > 0 && nuevoDomicilioNumero >= 0;

  const { dispatchM, cancelM, anularM, domicilioM, printCocinaM, printFacturaM, marcarFiadoM } = useDomicilioMutations({
    role,
    onFiadoGuardado: () => setConfirmFiado(null)
  });

  function pushCalcValue(token: string) {
    if (activeCalcField === "TRANSFERENCIA") {
      setPagoTransferencia((prev) => aplicarTeclaMonto(prev, token));
    } else {
      setPagoEfectivo((prev) => aplicarTeclaMonto(prev, token));
    }
  }

  function pagarExacto() {
    if (!selected || dispatchM.isPending) return;
    let efectivoFinal = montoEfectivo;
    let transferenciaFinal = montoTransferencia;
    if (faltante > 0) {
      if (activeCalcField === "TRANSFERENCIA") {
        transferenciaFinal = montoTransferencia + faltante;
        setPagoTransferencia(String(transferenciaFinal));
      } else {
        efectivoFinal = montoEfectivo + faltante;
        setPagoEfectivo(String(efectivoFinal));
      }
    }
    dispatchM.mutate({
      id: selected.id,
      pagoEfectivo: efectivoFinal,
      pagoTransferencia: transferenciaFinal,
      formaPago: resolveFormaPagoFrom(transferenciaFinal, efectivoFinal)
    });
    setShowCobro(false);
  }

  function resolveFormaPagoFrom(transferValue: number, cashValue: number): "EFECTIVO" | "TRANSFERENCIA" {
    if (transferValue > 0 && cashValue === 0) return "TRANSFERENCIA";
    if (cashValue > 0 && transferValue === 0) return "EFECTIVO";
    return transferValue >= cashValue ? "TRANSFERENCIA" : "EFECTIVO";
  }

  function verPedido(v: Venta) {
    setSelectedId(v.id);
    setNuevoDomicilio(String(v.valorDomicilio || 0));
  }

  function abrirPasarAFiado(v: Venta) {
    fiadoEfectivo.setValue("0");
    fiadoTransferencia.setValue("0");
    marcarFiadoM.reset();
    setConfirmFiado({
      ventaId: v.id,
      clienteId: v.clienteId ?? undefined,
      clienteNombre: v.clienteNombre || '',
      clienteTelefono: v.telefono || ''
    });
  }

  function abrirCobro() {
    setPagoEfectivo("0");
    setPagoTransferencia("0");
    setActiveCalcField("EFECTIVO");
    setShowCobro(true);
  }

  if (role === "CAJA" && (!turno || !isAbierto())) {
    return (
      <div className="card p-4">
        <p className="text-sm text-pos-muted">No hay turno ABIERTO. No se pueden gestionar domicilios.</p>
      </div>
    );
  }

  if (role === "DOMI" && turnoActivoDomiQ.isLoading) {
    return <LoadingState label="Cargando turno…" />;
  }

  if (role === "DOMI" && !turnoActivoDomiQ.data) {
    return (
      <div className="card p-4">
        <p className="text-sm text-pos-muted">No hay turno ABIERTO. No se pueden gestionar domicilios.</p>
      </div>
    );
  }

  if (listQ.isError || turnoActivoDomiQ.isError) {
    return <ErrorState error={listQ.error || turnoActivoDomiQ.error} />;
  }

  const accionError = dispatchM.error || cancelM.error || anularM.error || domicilioM.error || printCocinaM.error || printFacturaM.error;
  const pedidos = listQ.data?.content || [];

  const gestionProps = selected && {
    venta: selected,
    role,
    nuevoDomicilio,
    setNuevoDomicilio,
    valorDomicilioValido,
    onActualizarValor: () => domicilioM.mutate({ id: selected.id, valor: nuevoDomicilioNumero }),
    guardandoValor: domicilioM.isPending,
    errorValor: domicilioM.error,
    onPasarAFiado: () => abrirPasarAFiado(selected),
    onImprimirCocina: () => printCocinaM.mutate(selected.id),
    imprimiendoCocina: printCocinaM.isPending,
    onImprimirFactura: () => printFacturaM.mutate(selected.id),
    imprimiendoFactura: printFacturaM.isPending,
    onDespachar: abrirCobro,
    despachando: dispatchM.isPending,
    onCancelar: () => setConfirm({ id: selected.id, action: "cancelar" }),
    onAnular: () => setConfirm({ id: selected.id, action: "anular" }),
    cancelandoOAnulando: cancelM.isPending || anularM.isPending
  };

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      {accionError && (
        <ErrorState className="xl:col-span-2" message={getErrorMessageExcept(accionError, ["valorDomicilio"])} />
      )}
      {listQ.isLoading && <LoadingState label="Cargando domicilios…" rows={4} className="xl:col-span-2" />}
      {listQ.isSuccess && pedidos.length === 0 && (
        <div className="card xl:col-span-2">
          <EmptyState icon={Bike} message="Aún no hay domicilios en este turno. Los pedidos a domicilio se registran desde Ventas." />
        </div>
      )}

      <ListaDomicilios pedidos={pedidos} numeracionTurno={numeracionTurno} onVer={verPedido} />

      <section className="card hidden p-4 xl:block">
        <h2 className="mb-2 text-xl font-semibold">Domicilio {selected ? `#${numeracionTurno.get(selected.id) || "-"}` : ""}</h2>
        {!selected && <p className="text-sm text-pos-muted">Selecciona un pedido para gestionar.</p>}
        {gestionProps && (
          <div className="grid gap-3">
            <GestionDomicilio {...gestionProps} variante="panel" />
          </div>
        )}
      </section>

      {confirm && (
        <ModalConfirmarAccion
          confirm={confirm}
          onNo={() => setConfirm(null)}
          onSi={() => {
            if (confirm.action === "cancelar") cancelM.mutate(confirm.id);
            if (confirm.action === "anular") anularM.mutate(confirm.id);
            setConfirm(null);
          }}
        />
      )}

      {confirmFiado && (
        <ModalPasarAFiado
          confirmFiado={confirmFiado}
          fiadoEfectivo={fiadoEfectivo}
          fiadoTransferencia={fiadoTransferencia}
          guardando={marcarFiadoM.isPending}
          huboError={marcarFiadoM.isError}
          error={marcarFiadoM.error}
          onCancelar={() => setConfirmFiado(null)}
          onConfirmar={() => {
            marcarFiadoM.mutate({
              id: confirmFiado.ventaId,
              clienteId: confirmFiado.clienteId,
              clienteNombre: confirmFiado.clienteNombre,
              clienteTelefono: confirmFiado.clienteTelefono,
              pagoEfectivo: fiadoEfectivo.numericValue,
              pagoTransferencia: fiadoTransferencia.numericValue
            });
          }}
        />
      )}

      {selected && gestionProps && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4 xl:hidden">
          <div className="card w-full max-w-lg p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">Domicilio #{numeracionTurno.get(selected.id) || "-"}</h2>
                <p className="text-sm text-pos-muted">Gestiona el pedido seleccionado.</p>
              </div>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => setSelectedId(null)}>
                <X size={18} />
              </button>
            </div>

            <GestionDomicilio {...gestionProps} variante="modal" />
          </div>
        </div>
      )}

      {showCobro && selected && role === "CAJA" && (
        <ModalCobroDomicilio
          numero={numeracionTurno.get(selected.id) || "-"}
          montoTotal={montoTotal}
          totalPagado={totalPagado}
          faltante={faltante}
          vueltas={vueltas}
          activeCalcField={activeCalcField}
          setActiveCalcField={setActiveCalcField}
          pagoTransferencia={pagoTransferencia}
          setPagoTransferencia={setPagoTransferencia}
          pagoEfectivo={pagoEfectivo}
          setPagoEfectivo={setPagoEfectivo}
          pushCalcValue={pushCalcValue}
          pagarExacto={pagarExacto}
          despachando={dispatchM.isPending}
          onClose={() => setShowCobro(false)}
          onConfirmar={() => {
            dispatchM.mutate({
              id: selected.id,
              pagoEfectivo: montoEfectivo,
              pagoTransferencia: montoTransferencia,
              formaPago: resolveFormaPagoFrom(montoTransferencia, montoEfectivo)
            });
            setShowCobro(false);
          }}
        />
      )}
    </div>
  );
}

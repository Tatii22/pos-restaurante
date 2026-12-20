import { useMemo, useState } from "react";
import { Banknote, Bike, X } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { ClienteSearch } from "../shared/ClienteSearch";
import { useAuthStore } from "../shared/store/authStore";
import { useTurnoStore } from "../shared/store/turnoStore";
import { getErrorMessageExcept, getFieldError, money } from "../shared/utils";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";
import { useCurrencyInput } from "../shared/hooks";
import type { ClienteSearch as ClienteSearchType } from "../types";

function estadoClass(estado: string): string {
  if (estado === "EN_PROCESO") return "badge-warning";
  if (estado === "DESPACHADA") return "badge-success";
  if (estado === "ANULADA") return "badge-danger";
  if (estado === "FIADO") return "badge-info";
  return "badge-neutral";
}

export function DomiciliosPage() {
  const { role } = useAuthStore();
  const { turno, isAbierto, setTurno } = useTurnoStore();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [nuevoDomicilio, setNuevoDomicilio] = useState<string>("0");
  const [confirm, setConfirm] = useState<{ id: number; action: "cancelar" | "anular" } | null>(null);
  const [convertToFiado, setConvertToFiado] = useState<{ ventaId: number } | null>(null);
  const [confirmFiado, setConfirmFiado] = useState<{
    ventaId: number;
    clienteId?: number;
    clienteNombre: string;
    clienteTelefono: string;
  } | null>(null);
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

  function parseAmount(value: string): number {
    const normalized = value.replace(/[^\d]/g, "");
    return Number(normalized || "0");
  }

  function cleanDigits(value: string, maxLen = 10): string {
    return value.replace(/[^\d]/g, "").slice(0, maxLen);
  }

  function pushCalcValue(token: string) {
    const update = (curr: string) => {
      if (token === "C") return "0";
      if (token === "<") return curr.length <= 1 ? "0" : curr.slice(0, -1);
      if (curr === "0") return token;
      return curr + token;
    };
    if (activeCalcField === "TRANSFERENCIA") {
      setPagoTransferencia((prev) => update(prev));
    } else {
      setPagoEfectivo((prev) => update(prev));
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

  const dispatchM = useMutation({
    mutationFn: (payload: { id: number; pagoEfectivo: number; pagoTransferencia: number; formaPago: "EFECTIVO" | "TRANSFERENCIA" }) =>
      posApi.despachar(payload.id, {
        formaPago: payload.formaPago,
        pagoEfectivo: payload.pagoEfectivo,
        pagoTransferencia: payload.pagoTransferencia
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      await qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      if (role === "CAJA") {
        posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      }
    }
  });
  const cancelM = useMutation({
    mutationFn: (id: number) => posApi.cancelar(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      await qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
    }
  });
  const anularM = useMutation({
    mutationFn: (id: number) => posApi.anular(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["domicilios-list"] });
      await qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      await qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      await qc.invalidateQueries({ queryKey: ["inventario-ventas"] });
      await qc.invalidateQueries({ queryKey: ["catalogo-hoy"] });
      if (role === "CAJA") {
        posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
      }
    }
  });
  const domicilioM = useMutation({
    mutationFn: ({ id, valor }: { id: number; valor: number }) => posApi.actualizarValorDomicilio(id, valor),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["domicilios-list"] })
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
      setConvertToFiado(null);
      setConfirmFiado(null);
    }
  });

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
      <section className="card p-3 md:hidden">
        <div className="grid gap-2">
          {(listQ.data?.content || []).map((v) => (
            <div key={v.id} className="rounded-2xl border border-pos-border bg-gradient-to-br from-pos-card to-pos-bg p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-pos-text px-2 py-1 text-[11px] font-semibold text-white">
                      #{numeracionTurno.get(v.id) || "-"}
                    </span>
                    <p className="truncate font-semibold">{v.clienteNombre || "Cliente sin nombre"}</p>
                  </div>
                  <p className="mt-1 text-xs text-pos-muted">Pedido domicilio</p>
                </div>
                <span className={`${estadoClass(v.estado)} font-semibold`}>{v.estado}</span>
              </div>

              <div className="mt-3 grid gap-2 rounded-xl bg-pos-card/80 p-3 text-sm">
                <p className="break-words"><span className="text-pos-muted">Direccion:</span> {v.direccion || "-"}</p>
                <p><span className="text-pos-muted">Telefono:</span> {v.telefono || "-"}</p>
                <p className="font-semibold"><span className="font-normal text-pos-muted">Total:</span> {money.format(v.total)}</p>
              </div>

              <div className="mt-3 grid gap-2">
<button
                   className="btn-soft w-full"
                   onClick={() => {
                     setSelectedId(v.id);
                     setNuevoDomicilio(String(v.valorDomicilio || 0));
                   }}
                 >
                   Ver
                 </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[680px] table-fixed text-sm">
          <thead>
            <tr className="border-b border-pos-border">
              <th className="w-16 p-3 text-left">N</th>
              <th className="w-32 p-3 text-left">Cliente</th>
              <th className="p-3 text-left">Direccion</th>
              <th className="w-28 p-3 text-left">Telefono</th>
              <th className="w-28 p-3 text-left">Estado</th>
              <th className="w-24 p-3 text-left">Total</th>
              <th className="w-24 p-3 text-left">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {(listQ.data?.content || []).map((v) => (
              <tr key={v.id} className="border-b border-pos-border/70">
                <td className="p-3 font-semibold">{numeracionTurno.get(v.id) || "-"}</td>
                <td className="truncate p-3" title={v.clienteNombre || "-"}>{v.clienteNombre || "-"}</td>
                <td className="truncate p-3" title={v.direccion || "-"}>{v.direccion || "-"}</td>
                <td className="truncate p-3" title={v.telefono || "-"}>{v.telefono || "-"}</td>
                <td className="p-3">
                  <span className={`${estadoClass(v.estado)} font-semibold`}>{v.estado}</span>
                </td>
                <td className="p-3">{money.format(v.total)}</td>
<td className="p-3 whitespace-nowrap">
                   <button className="btn-ghost" onClick={() => {
                     setSelectedId(v.id);
                     setNuevoDomicilio(String(v.valorDomicilio || 0));
                   }}>
                     Ver
                   </button>
                 </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card hidden p-4 xl:block">
        <h2 className="mb-2 text-xl font-semibold">Domicilio {selected ? `#${numeracionTurno.get(selected.id) || "-"}` : ""}</h2>
        {!selected && <p className="text-sm text-pos-muted">Selecciona un pedido para gestionar.</p>}
        {selected && (
          <div className="grid gap-3">
            <div className="space-y-1 text-sm break-words">
              <p><span className="text-pos-muted">Estado:</span> {selected.estado}</p>
              <p><span className="text-pos-muted">Cliente:</span> {selected.clienteNombre || "-"}</p>
              <p><span className="text-pos-muted">Direccion:</span> {selected.direccion || "-"}</p>
              <p><span className="text-pos-muted">Telefono:</span> {selected.telefono || "-"}</p>
              <p><span className="text-pos-muted">Total:</span> {money.format(selected.total)}</p>
            </div>

            {selected.estado === "EN_PROCESO" && (role === "CAJA" || role === "DOMI") && (
              <>
                <label className="label">
                  Valor domicilio
                  <div className="mt-1 flex gap-2">
                    <input
                      className="input"
                      value={nuevoDomicilio}
                      onChange={(e) => setNuevoDomicilio(cleanDigits(e.target.value, 9))}
                      inputMode="numeric"
                      maxLength={9}
                      aria-describedby="domicilio-valor-error"
                    />
                    <button
                      className="btn-soft"
                      disabled={!valorDomicilioValido || domicilioM.isPending}
                      onClick={() => domicilioM.mutate({ id: selected.id, valor: nuevoDomicilioNumero })}
                    >
                      {domicilioM.isPending ? "Guardando…" : "Actualizar"}
                    </button>
                  </div>
                  <FieldError
                    id="domicilio-valor-error"
                    message={!valorDomicilioValido ? "Ingresa un valor valido para domicilio." : getFieldError(domicilioM.error, "valorDomicilio")}
                  />
                </label>

<div className="grid gap-2">
                  {role === "DOMI" && selected.estado === "EN_PROCESO" && selected.condicionPago !== "FIADO" && (
                     <button
                       className="btn-ghost w-full text-pos-warning"
                       onClick={() => {
                         fiadoEfectivo.setValue("0");
                         fiadoTransferencia.setValue("0");
                         marcarFiadoM.reset();
                         setConfirmFiado({
                           ventaId: selected.id,
                           clienteId: selected.clienteId ?? undefined,
                           clienteNombre: selected.clienteNombre || '',
                           clienteTelefono: selected.telefono || ''
                         });
                       }}
                     >
                       <Banknote size={18} className="mr-1" /> Pasar a fiado
                     </button>
                  )}
                  <button
                    className="btn-soft"
                    disabled={printCocinaM.isPending || printFacturaM.isPending}
                    onClick={() => printCocinaM.mutate(selected.id)}
                  >
                    {printCocinaM.isPending ? "Imprimiendo cocina…" : "Imprimir Cocina"}
                  </button>
                  <button
                    className="btn-soft"
                    disabled={printFacturaM.isPending || printCocinaM.isPending}
                    onClick={() => printFacturaM.mutate(selected.id)}
                  >
                    {printFacturaM.isPending ? "Imprimiendo factura…" : "Imprimir Factura"}
                  </button>
                  {role === "CAJA" && (
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setPagoEfectivo("0");
                        setPagoTransferencia("0");
                        setActiveCalcField("EFECTIVO");
                        setShowCobro(true);
                      }}
                      disabled={dispatchM.isPending}
                    >
                      {dispatchM.isPending ? "Despachando…" : "Despachar"}
                    </button>
                  )}
                  <button className="btn-ghost bg-pos-warningSoft text-pos-warning hover:opacity-80" onClick={() => setConfirm({ id: selected.id, action: "cancelar" })} disabled={cancelM.isPending || anularM.isPending}>
                    Cancelar
                  </button>
                </div>
              </>
            )}

            {selected.estado === "DESPACHADA" && role === "CAJA" && (
              <button className="btn-danger" onClick={() => setConfirm({ id: selected.id, action: "anular" })} disabled={cancelM.isPending || anularM.isPending}>
                Anular
              </button>
            )}
          </div>
        )}
      </section>

      {confirm && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-md p-5">
            <h3 className="text-lg font-semibold">
              {confirm.action === "cancelar" ? "Cancelar pedido" : "Anular venta"}
            </h3>
            <p className="mt-2 text-sm text-pos-muted">
              {confirm.action === "cancelar"
                ? "Se cancelara el pedido y se devolvera el inventario. Esta seguro?"
                : "Se anulara la venta y se devolvera el inventario. Esta seguro?"}
            </p>
            <div className="mt-4 flex gap-2">
              <button className="btn-ghost flex-1" onClick={() => setConfirm(null)}>No</button>
              <button
                className="btn-danger flex-1"
                onClick={() => {
                  if (confirm.action === "cancelar") cancelM.mutate(confirm.id);
                  if (confirm.action === "anular") anularM.mutate(confirm.id);
                  setConfirm(null);
                }}
              >
                Si, {confirm.action === "cancelar" ? "cancelar" : "anular"}
              </button>
            </div>
          </div>
        </div>
      )}

      {convertToFiado && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-md p-5">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">Pasar domicilio a fiado</h3>
                <p className="text-sm text-pos-muted">Selecciona o crea el cliente.</p>
              </div>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => setConvertToFiado(null)}>
                <X size={18} />
              </button>
            </div>

            <ClienteSearch
              label="Cliente"
              placeholder="Buscar o crear cliente..."
              allowCreate={true}
              autoFocus={true}
              showDebt={true}
              onSelect={(cliente: ClienteSearchType) => {
                fiadoEfectivo.setValue("0");
                fiadoTransferencia.setValue("0");
                marcarFiadoM.reset();
                setConfirmFiado({
                  ventaId: convertToFiado.ventaId,
                  clienteId: cliente.id,
                  clienteNombre: cliente.nombre,
                  clienteTelefono: cliente.telefono
                });
                setConvertToFiado(null);
              }}
              className="w-full"
            />

            <div className="mt-4">
              <button
                className="btn-ghost w-full"
                onClick={() => setConvertToFiado(null)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmFiado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-sm p-5">
            <h3 className="text-lg font-semibold">Confirmar fiado</h3>
            <p className="mt-2 text-sm text-pos-muted">
              Esta seguro de marcar este pedido como fiado{confirmFiado.clienteNombre ? ` para ${confirmFiado.clienteNombre}` : ''}?
              {fiadoEfectivo.numericValue > 0 || fiadoTransferencia.numericValue > 0 && ' Se registrara un abono.'}
            </p>

            <div className="mt-4 space-y-2">
              <div>
                <label className="label">Abono efectivo (opcional)</label>
                <input
                  ref={fiadoEfectivo.inputRef}
                  className="input mt-1"
                  inputMode="decimal"
                  value={fiadoEfectivo.displayValue}
                  onChange={fiadoEfectivo.handleChange}
                  placeholder="0"
                  aria-describedby="fiado-efectivo-error"
                />
                <FieldError id="fiado-efectivo-error" message={fiadoEfectivo.error || getFieldError(marcarFiadoM.error, "pagoEfectivo")} />
              </div>
              <div>
                <label className="label">Abono transferencia (opcional)</label>
                <input
                  ref={fiadoTransferencia.inputRef}
                  className="input mt-1"
                  inputMode="decimal"
                  value={fiadoTransferencia.displayValue}
                  onChange={fiadoTransferencia.handleChange}
                  placeholder="0"
                  aria-describedby="fiado-transferencia-error"
                />
                <FieldError
                  id="fiado-transferencia-error"
                  message={fiadoTransferencia.error || getFieldError(marcarFiadoM.error, "pagoTransferencia")}
                />
              </div>
            </div>

            <div className="mt-4 flex gap-2">
              <button className="btn-ghost flex-1" onClick={() => setConfirmFiado(null)} disabled={marcarFiadoM.isPending}>Cancelar</button>
              <button
                className="btn-primary flex-1"
                disabled={marcarFiadoM.isPending}
                onClick={() => {
                  marcarFiadoM.mutate({
                    id: confirmFiado.ventaId,
                    clienteId: confirmFiado.clienteId,
                    clienteNombre: confirmFiado.clienteNombre,
                    clienteTelefono: confirmFiado.clienteTelefono,
                    pagoEfectivo: fiadoEfectivo.numericValue,
                    pagoTransferencia: fiadoTransferencia.numericValue
                  });
                }}
              >
                {marcarFiadoM.isPending ? "Guardando…" : "Si, pasar a fiado"}
              </button>
            </div>
            {marcarFiadoM.isError && (
              <ErrorState className="mt-2" message={getErrorMessageExcept(marcarFiadoM.error, ["pagoEfectivo", "pagoTransferencia"])} />
            )}
          </div>
        </div>
      )}

      {selected && (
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

            <div className="space-y-1 text-sm break-words">
              <p><span className="text-pos-muted">Estado:</span> {selected.estado}</p>
              <p><span className="text-pos-muted">Cliente:</span> {selected.clienteNombre || "-"}</p>
              <p><span className="text-pos-muted">Direccion:</span> {selected.direccion || "-"}</p>
              <p><span className="text-pos-muted">Telefono:</span> {selected.telefono || "-"}</p>
              <p><span className="text-pos-muted">Total:</span> {money.format(selected.total)}</p>
            </div>

            {selected.estado === "EN_PROCESO" && (role === "CAJA" || role === "DOMI") && (
              <>
                <label className="label mt-4">
                  Valor domicilio
                  <div className="mt-1 flex gap-2">
                    <input
                      className="input"
                      value={nuevoDomicilio}
                      onChange={(e) => setNuevoDomicilio(cleanDigits(e.target.value, 9))}
                      inputMode="numeric"
                      maxLength={9}
                      aria-describedby="domicilio-valor-error"
                    />
                    <button
                      className="btn-soft"
                      disabled={!valorDomicilioValido || domicilioM.isPending}
                      onClick={() => domicilioM.mutate({ id: selected.id, valor: nuevoDomicilioNumero })}
                    >
                      {domicilioM.isPending ? "Guardando…" : "Actualizar"}
                    </button>
                  </div>
                  <FieldError
                    id="domicilio-valor-error"
                    message={!valorDomicilioValido ? "Ingresa un valor valido para domicilio." : getFieldError(domicilioM.error, "valorDomicilio")}
                  />
                </label>

{role === "DOMI" && selected.estado === "EN_PROCESO" && selected.condicionPago !== "FIADO" && (
                    <button
                      className="btn-ghost w-full text-pos-warning"
                      onClick={() => {
                        fiadoEfectivo.setValue("0");
                        fiadoTransferencia.setValue("0");
                        marcarFiadoM.reset();
                        setConfirmFiado({
                          ventaId: selected.id,
                          clienteId: selected.clienteId ?? undefined,
                          clienteNombre: selected.clienteNombre || '',
                          clienteTelefono: selected.telefono || ''
                        });
                      }}
                    >
                      <Banknote size={18} className="mr-1" /> Pasar a fiado
                    </button>
                 )}
                 <div className="mt-4 grid gap-2">
                   <button
                     className="btn-soft"
                     disabled={printCocinaM.isPending || printFacturaM.isPending}
                     onClick={() => printCocinaM.mutate(selected.id)}
                   >
                     {printCocinaM.isPending ? "Imprimiendo cocina…" : "Imprimir Cocina"}
                   </button>
                  <button
                    className="btn-soft"
                    disabled={printFacturaM.isPending || printCocinaM.isPending}
                    onClick={() => printFacturaM.mutate(selected.id)}
                  >
                    {printFacturaM.isPending ? "Imprimiendo factura…" : "Imprimir Factura"}
                  </button>
                  {role === "CAJA" && (
                    <button
                      className="btn-primary"
                      onClick={() => {
                        setPagoEfectivo("0");
                        setPagoTransferencia("0");
                        setActiveCalcField("EFECTIVO");
                        setShowCobro(true);
                      }}
                      disabled={dispatchM.isPending}
                    >
                      {dispatchM.isPending ? "Despachando…" : "Despachar"}
                    </button>
                  )}
                  <button className="btn-ghost bg-pos-warningSoft text-pos-warning hover:opacity-80" onClick={() => setConfirm({ id: selected.id, action: "cancelar" })} disabled={cancelM.isPending || anularM.isPending}>
                    Cancelar
                  </button>
                </div>
              </>
            )}

            {selected.estado === "DESPACHADA" && role === "CAJA" && (
              <div className="mt-4">
                <button className="btn-danger w-full" onClick={() => setConfirm({ id: selected.id, action: "anular" })} disabled={cancelM.isPending || anularM.isPending}>
                  Anular
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {showCobro && selected && role === "CAJA" && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-lg p-5">
            <div className="mb-3 flex items-center justify-between">
              <h4 className="font-semibold">Cobro de domicilio #{numeracionTurno.get(selected.id) || "-"}</h4>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => setShowCobro(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-2 rounded-xl border border-pos-border bg-pos-bg p-3 text-sm">
              <p>Total: <span className="font-semibold">{money.format(montoTotal)}</span></p>
              <p>Pagado: <span className="font-semibold">{money.format(totalPagado)}</span></p>
              <p>Falta: <span className="font-semibold text-pos-warning">{money.format(faltante)}</span></p>
              <p>Vueltos: <span className="font-semibold text-pos-forest">{money.format(vueltas)}</span></p>
            </div>

            <div className="mt-3 grid gap-2 md:grid-cols-2">
              <div>
                <button
                  className={activeCalcField === "TRANSFERENCIA" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                  onClick={() => setActiveCalcField("TRANSFERENCIA")}
                >
                  Transferencia
                </button>
                <input
                  className="input mt-1"
                  value={pagoTransferencia}
                  onChange={(e) => setPagoTransferencia(cleanDigits(e.target.value, 9))}
                  inputMode="numeric"
                  maxLength={9}
                />
              </div>
              <div>
                <button
                  className={activeCalcField === "EFECTIVO" ? "btn-soft w-full border border-pos-accent/50 bg-pos-accentSoft text-pos-forest" : "btn-ghost w-full"}
                  onClick={() => setActiveCalcField("EFECTIVO")}
                >
                  Efectivo
                </button>
                <input
                  className="input mt-2"
                  value={pagoEfectivo}
                  onChange={(e) => setPagoEfectivo(cleanDigits(e.target.value, 9))}
                  inputMode="numeric"
                  maxLength={9}
                />
              </div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <button className="btn-soft col-span-3" onClick={pagarExacto} disabled={dispatchM.isPending}>
                Pagar exacto ({money.format(faltante)})
              </button>
              {["7", "8", "9", "4", "5", "6", "1", "2", "3", "000", "0", "<"].map((k) => (
                <button key={k} className="btn-ghost" onClick={() => pushCalcValue(k)}>
                  {k}
                </button>
              ))}
              <button className="btn-ghost col-span-3" onClick={() => pushCalcValue("C")}>
                Limpiar
              </button>
            </div>

            <div className="mt-3 flex gap-2">
              <button className="btn-ghost flex-1" onClick={() => setShowCobro(false)}>
                Cancelar
              </button>
              <button
                className="btn-primary flex-1"
                disabled={faltante > 0 || dispatchM.isPending}
                onClick={() => {
                  dispatchM.mutate({
                    id: selected.id,
                    pagoEfectivo: montoEfectivo,
                    pagoTransferencia: montoTransferencia,
                    formaPago: resolveFormaPagoFrom(montoTransferencia, montoEfectivo)
                  });
                  setShowCobro(false);
                }}
              >
                {dispatchM.isPending ? "Despachando…" : "Confirmar despacho"}
              </button>
            </div>
            {faltante > 0 && (
              <p className="mt-2 text-xs text-pos-warning">Aun falta dinero por registrar para completar el pago.</p>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

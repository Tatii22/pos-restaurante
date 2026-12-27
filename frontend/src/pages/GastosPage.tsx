import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { useTurnoStore } from "../shared/store/turnoStore";
import { useAuthStore } from "../shared/store/authStore";
import { getErrorMessageExcept, getFieldError, money } from "../shared/utils";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";

const CAMPOS_GASTO = ["fecha", "tipoGastoId", "montoEfectivo", "montoTransferencia", "descripcion"];
import { DateRangePicker } from "../shared/DateRangePicker";
import { CustomSelect } from "../shared/CustomSelect";
import { Receipt, X } from "lucide-react";

function toYmd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function todayYmd() {
  return toYmd(new Date());
}

function monthStartYmd() {
  const d = new Date();
  d.setDate(1);
  return toYmd(d);
}

function parseMoneyInput(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function formatPesoInput(value: string) {
  if (!value) return "";
  return money.format(Number(value));
}

function sanitizePesoInput(value: string) {
  const normalized = value.replace(/\./g, "").replace(/\s/g, "");
  if (!normalized) {
    return { nextValue: "", error: "" };
  }
  if (!/^\d+$/.test(normalized)) {
    return { nextValue: null, error: "Solo se permiten numeros enteros" };
  }
  return { nextValue: normalized, error: "" };
}

function formatDate(d: string) {
  const date = new Date(d);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "p.m." : "a.m.";
  hours = hours % 12 || 12;
  return `${day}/${month}/${year} ${hours}:${minutes} ${ampm}`;
}

function resolvePagoLabel(montoEfectivo: number, montoTransferencia: number) {
  if (montoEfectivo > 0 && montoTransferencia > 0) return "MIXTO";
  if (montoTransferencia > 0) return "TRANSFERENCIA";
  return "EFECTIVO";
}

function resolvePagoDetalle(montoEfectivo: number, montoTransferencia: number) {
  if (montoEfectivo > 0 && montoTransferencia > 0) {
    return `Efectivo ${money.format(montoEfectivo)} + Transferencia ${money.format(montoTransferencia)}`;
  }
  if (montoTransferencia > 0) return money.format(montoTransferencia);
  return money.format(montoEfectivo);
}

export function GastosPage() {
  const qc = useQueryClient();
  const { role } = useAuthStore();
  const { isActivo, setTurno } = useTurnoStore();
  const [descripcion, setDescripcion] = useState("");
  const [montoEfectivo, setMontoEfectivo] = useState("0");
  const [montoTransferencia, setMontoTransferencia] = useState("0");
  const [montoEfectivoError, setMontoEfectivoError] = useState("");
  const [montoTransferenciaError, setMontoTransferenciaError] = useState("");
  const [tipoGastoId, setTipoGastoId] = useState<number | "">("");
  const [fechaAdmin, setFechaAdmin] = useState(() => todayYmd());
  const [fechaInicio, setFechaInicio] = useState(() => monthStartYmd());
  const [fechaFin, setFechaFin] = useState(() => todayYmd());
  const [confirmDelete, setConfirmDelete] = useState<{ id: number; origen: "CAJA" | "ADMIN" } | null>(null);
  const esAdmin = role === "ADMIN";

  const efectivoValue = parseMoneyInput(montoEfectivo);
  const transferenciaValue = parseMoneyInput(montoTransferencia);
  const totalRegistrado = efectivoValue + transferenciaValue;

  const tiposQ = useQuery({
    queryKey: ["tipos-gasto"],
    queryFn: () => posApi.getTiposGasto()
  });
  const gastosQ = useQuery({
    queryKey: esAdmin ? ["gastos-caja-rango", fechaInicio, fechaFin] : ["gastos-caja-turno-activo"],
    queryFn: () => (esAdmin ? posApi.getGastosCajaByRango(fechaInicio, fechaFin) : posApi.getGastosCaja()),
    enabled: true
  });
  const gastosAdminQ = useQuery({
    queryKey: ["gastos-admin-rango", fechaInicio, fechaFin],
    queryFn: () => posApi.getGastosAdminByRango(fechaInicio, fechaFin),
    enabled: esAdmin
  });

  const resetForm = () => {
    setDescripcion("");
    setMontoEfectivo("0");
    setMontoTransferencia("0");
    setMontoEfectivoError("");
    setMontoTransferenciaError("");
    setTipoGastoId("");
  };

  const handleMontoChange = (
    value: string,
    setValue: (next: string) => void,
    setError: (next: string) => void
  ) => {
    const { nextValue, error } = sanitizePesoInput(value);
    setError(error);
    if (nextValue !== null) {
      setValue(nextValue || "0");
    }
  };

  const createM = useMutation({
    mutationFn: () =>
      posApi.registrarGastoCaja({
        descripcion: descripcion.trim(),
        montoEfectivo: efectivoValue,
        montoTransferencia: transferenciaValue,
        tipoGastoId: Number(tipoGastoId)
      }),
    onSuccess: () => {
      resetForm();
      qc.invalidateQueries({ queryKey: ["turno-activo-layout"] });
      qc.invalidateQueries({ queryKey: ["historial-turno-ventas"] });
      qc.invalidateQueries({ queryKey: ["gastos-caja-rango"] });
      qc.invalidateQueries({ queryKey: ["gastos-caja-turno-activo"] });
      posApi.getTurnoActivo().then((t) => setTurno(t)).catch(() => {});
    }
  });
  const createAdminM = useMutation({
    mutationFn: () =>
      posApi.registrarGastoAdmin({
        fecha: fechaAdmin,
        descripcion: descripcion.trim(),
        montoEfectivo: efectivoValue,
        montoTransferencia: transferenciaValue,
        tipoGastoId: Number(tipoGastoId)
      }),
    onSuccess: () => {
      resetForm();
      qc.invalidateQueries({ queryKey: ["gastos-admin-rango"] });
      qc.invalidateQueries({ queryKey: ["gastos-caja-rango"] });
      qc.invalidateQueries({ queryKey: ["gastos-caja-turno-activo"] });
    }
  });
  const deleteM = useMutation({
    mutationFn: (payload: { id: number; origen: "CAJA" | "ADMIN" }) =>
      payload.origen === "CAJA" ? posApi.eliminarGastoCaja(payload.id) : posApi.eliminarGastoAdmin(payload.id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["gastos-admin-rango"] });
      qc.invalidateQueries({ queryKey: ["gastos-caja-rango"] });
      qc.invalidateQueries({ queryKey: ["gastos-caja-turno-activo"] });
      qc.invalidateQueries({ queryKey: ["dashboard-rent-month"] });
      qc.invalidateQueries({ queryKey: ["reportes-rentabilidad"] });
      qc.invalidateQueries({ queryKey: ["reportes-rentabilidad-mes"] });
    }
  });

  const disabled = esAdmin ? false : !isActivo();
  const registrarPending = esAdmin ? createAdminM.isPending : createM.isPending;
  const registrarError = esAdmin ? createAdminM.error : createM.error;
  const historialLoading = esAdmin ? gastosAdminQ.isLoading || gastosQ.isLoading : gastosQ.isLoading;
  const historialData = useMemo(() => {
    const normalize = (g: {
      id: number;
      fecha: string;
      descripcion: string;
      monto: number;
      montoEfectivo?: number | null;
      montoTransferencia?: number | null;
      tipoNombre: string;
      origen: "CAJA" | "ADMIN";
    }) => {
      let efectivo = Number(g.montoEfectivo || 0);
      let transferencia = Number(g.montoTransferencia || 0);
      const monto = Number(g.monto || 0);
      if (efectivo <= 0 && transferencia <= 0 && monto > 0) {
        efectivo = monto;
      }
      return {
        ...g,
        monto,
        pagoLabel: resolvePagoLabel(efectivo, transferencia),
        pagoDetalle: resolvePagoDetalle(efectivo, transferencia)
      };
    };

    if (!esAdmin) {
      return (gastosQ.data || []).map((g) =>
        normalize({
          id: g.id,
          fecha: g.fecha,
          descripcion: g.descripcion,
          monto: Number(g.valor || 0),
          montoEfectivo: g.montoEfectivo,
          montoTransferencia: g.montoTransferencia,
          tipoNombre: "-",
          origen: "CAJA"
        })
      );
    }
    const caja = (gastosQ.data || []).map((g) =>
      normalize({
        id: g.id,
        fecha: g.fecha,
        descripcion: g.descripcion,
        monto: Number(g.valor || 0),
        montoEfectivo: g.montoEfectivo,
        montoTransferencia: g.montoTransferencia,
        tipoNombre: "-",
        origen: "CAJA"
      })
    );
    const admin = (gastosAdminQ.data || []).map((g) =>
      normalize({
        id: g.id,
        fecha: g.fecha,
        descripcion: g.descripcion,
        monto: Number(g.monto || 0),
        montoEfectivo: g.montoEfectivo,
        montoTransferencia: g.montoTransferencia,
        tipoNombre: g.tipoGasto || "-",
        origen: "ADMIN"
      })
    );
    return [...caja, ...admin].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
  }, [esAdmin, gastosQ.data, gastosAdminQ.data]);
  const historialError = esAdmin ? gastosAdminQ.error || gastosQ.error : gastosQ.error;

  return (
    <div className="mx-auto grid w-full max-w-4xl gap-4">
      <h2 className="text-2xl font-semibold">{esAdmin ? "Gastos administrativos" : "Gastos de caja"}</h2>

      {!esAdmin && !isActivo() && (
        <div className="rounded-xl border border-pos-warning/30 bg-pos-warningSoft p-3 text-sm text-pos-warning">
          Solo puedes registrar gastos con turno activo.
        </div>
      )}

      <div className="card p-4">
        <div className="grid gap-3">
          {esAdmin && (
            <label className="label">
              Fecha
              <input
                className="input mt-1"
                type="date"
                value={fechaAdmin}
                onChange={(e) => setFechaAdmin(e.target.value)}
                aria-describedby="gasto-fecha-error"
              />
              <FieldError id="gasto-fecha-error" message={getFieldError(registrarError, "fecha")} />
            </label>
          )}

          <label className="label">
            Tipo de gasto
            <CustomSelect
              value={String(tipoGastoId)}
              onChange={(v) => setTipoGastoId(v ? Number(v) : "")}
              options={[
                { value: "", label: "Selecciona..." },
                ...(tiposQ.data || []).map((t) => ({ value: String(t.id), label: t.nombre }))
              ]}
              disabled={disabled || tiposQ.isLoading}
              className="mt-1"
            />
            <FieldError
              id="gasto-tipo-error"
              message={tiposQ.isError ? "No se pudieron cargar los tipos de gasto." : getFieldError(registrarError, "tipoGastoId")}
            />
          </label>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="label" htmlFor="gasto-monto-efectivo">
                Monto en efectivo
              </label>
              <input
                id="gasto-monto-efectivo"
                className="input mt-1"
                value={formatPesoInput(montoEfectivo)}
                onChange={(e) => handleMontoChange(e.target.value, setMontoEfectivo, setMontoEfectivoError)}
                inputMode="numeric"
                disabled={disabled}
                aria-describedby="gasto-efectivo-error"
              />
              <FieldError id="gasto-efectivo-error" message={montoEfectivoError || getFieldError(registrarError, "montoEfectivo")} />
            </div>

            <div>
              <label className="label" htmlFor="gasto-monto-transferencia">
                Monto por transferencia
              </label>
              <input
                id="gasto-monto-transferencia"
                className="input mt-1"
                value={formatPesoInput(montoTransferencia)}
                onChange={(e) =>
                  handleMontoChange(e.target.value, setMontoTransferencia, setMontoTransferenciaError)
                }
                inputMode="numeric"
                disabled={disabled}
                aria-describedby="gasto-transferencia-error"
              />
              <FieldError
                id="gasto-transferencia-error"
                message={montoTransferenciaError || getFieldError(registrarError, "montoTransferencia")}
              />
            </div>
          </div>

          <div className="rounded-xl border border-pos-border bg-pos-bg/60 px-3 py-2 text-sm">
            <span className="text-pos-muted">Total del gasto: </span>
            <span className="font-semibold text-pos-danger">{money.format(totalRegistrado)}</span>
          </div>

          <label className="label">
            Descripción
            <input
              className="input mt-1"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              disabled={disabled}
              aria-describedby="gasto-descripcion-error"
            />
            <FieldError id="gasto-descripcion-error" message={getFieldError(registrarError, "descripcion")} />
          </label>

          {registrarError && <ErrorState message={getErrorMessageExcept(registrarError, CAMPOS_GASTO)} />}

          <button
            className="btn-primary"
            onClick={() => (esAdmin ? createAdminM.mutate() : createM.mutate())}
            disabled={
              disabled ||
              registrarPending ||
              !descripcion.trim() ||
              totalRegistrado <= 0 ||
              !tipoGastoId ||
              Boolean(montoEfectivoError) ||
              Boolean(montoTransferenciaError)
            }
          >
            {registrarPending ? "Guardando…" : "Registrar gasto"}
          </button>
        </div>
      </div>

      <div className="card p-4">
        <h3 className="mb-3 text-lg font-semibold">
          {esAdmin ? "Historial de gastos" : "Historial de gastos de caja"}
        </h3>
        {esAdmin && (
          <div className="mb-3 grid gap-3 md:grid-cols-2">
            <DateRangePicker fi={fechaInicio} ff={fechaFin} onRangeChange={(fi, ff) => { setFechaInicio(fi); setFechaFin(ff); }} />
            <div className="flex flex-col items-center justify-center rounded-xl border border-pos-danger/30 bg-pos-dangerSoft px-9 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-pos-danger">Total gastos</p>
              <p className="text-base font-bold text-pos-danger -mt-0.5">{money.format(historialData.reduce((sum, g) => sum + g.monto, 0))}</p>
            </div>
          </div>
        )}
        {deleteM.isError && <ErrorState error={deleteM.error} className="mb-3" />}
        {historialLoading && <LoadingState label="Cargando gastos…" />}
        {!historialLoading && historialError && <ErrorState error={historialError} />}
        {!historialLoading && !historialError && historialData.length === 0 && (
          <EmptyState
            icon={Receipt}
            message={esAdmin ? "Aún no hay gastos en ese rango de fechas." : "Aún no hay gastos de caja en el turno activo."}
          />
        )}
        {historialData.length > 0 && (
          <>
            <div className="grid gap-2 md:hidden">
              {historialData.map((g) => (
                <div key={`${g.origen}-${g.id}`} className="rounded-xl border border-pos-border p-3">
                  <p className="text-xs text-pos-muted">{formatDate(g.fecha)}</p>
                  {esAdmin && <p className="text-xs">Origen: {g.origen}</p>}
                  {esAdmin && <p className="text-xs">Tipo: {g.tipoNombre}</p>}
                  <p className="text-xs font-medium">{g.pagoLabel}</p>
                  <p className="text-xs text-pos-muted">{g.pagoDetalle}</p>
                  <p className="font-semibold text-pos-text">{money.format(g.monto)}</p>
                  <p className="text-sm">{g.descripcion}</p>
                  {esAdmin && (
                    <div className="mt-2">
                      <button
                        className="btn-danger"
                        onClick={() => setConfirmDelete({ id: g.id, origen: g.origen })}
                        disabled={deleteM.isPending}
                      >
                        Eliminar
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[680px] text-sm">
                <thead>
                  <tr className="border-b border-pos-border">
                    <th className="p-2 text-left">Fecha</th>
                    {esAdmin && <th className="p-2 text-left">Origen</th>}
                    {esAdmin && <th className="p-2 text-left">Tipo de gasto</th>}
                    <th className="p-2 text-left">Pago</th>
                    <th className="p-2 text-right">Monto</th>
                    <th className="p-2 text-left">Descripción</th>
                    {esAdmin && <th className="p-2 text-left">Acciones</th>}
                  </tr>
                </thead>
                <tbody>
                  {historialData.map((g) => (
                    <tr key={`${g.origen}-${g.id}`} className="border-b border-pos-border/70">
                      <td className="p-2 whitespace-nowrap">{formatDate(g.fecha)}</td>
                      {esAdmin && <td className="p-2">{g.origen}</td>}
                      {esAdmin && <td className="p-2">{g.tipoNombre}</td>}
                      <td className="p-2">
                        <div className="mb-0.5 font-medium">{g.pagoLabel}</div>
                        <div className="text-xs text-pos-muted">{g.pagoDetalle}</div>
                      </td>
                      <td className="p-2 text-right font-semibold text-pos-text">{money.format(g.monto)}</td>
                      <td className="p-2">{g.descripcion}</td>
                      {esAdmin && (
                        <td className="whitespace-nowrap p-2">
                          <button
                            className="btn-danger"
                            onClick={() => setConfirmDelete({ id: g.id, origen: g.origen })}
                            disabled={deleteM.isPending}
                          >
                            Eliminar
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {confirmDelete && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <div className="card w-full max-w-sm p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-lg font-semibold">Confirmar eliminación</h3>
              <button aria-label="Cerrar" className="btn-ghost p-1" onClick={() => setConfirmDelete(null)}>
                <X size={14} />
              </button>
            </div>
            <p className="text-sm text-pos-muted">
              ¿Estás seguro de eliminar este gasto{confirmDelete.origen === "ADMIN" ? " administrativo" : " de caja"}?
              Esta acción no se puede deshacer.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                className="btn-soft"
                onClick={() => setConfirmDelete(null)}
                disabled={deleteM.isPending}
              >
                Cancelar
              </button>
              <button
                className="btn-danger"
                onClick={() => {
                  deleteM.mutate(confirmDelete);
                  setConfirmDelete(null);
                }}
                disabled={deleteM.isPending}
              >
                {deleteM.isPending ? "Eliminando…" : "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

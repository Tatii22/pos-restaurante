import { useEffect, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { getErrorMessageExcept, getFieldError } from "../shared/utils";
import { ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";
import type { AdminConfig } from "../shared/types";

const defaults: AdminConfig = {
  negocioNombre: "MentaPOS",
  negocioNit: "",
  negocioTelefono: "",
  negocioDireccion: "",
  ticketEncabezado: "Gracias por su compra",
  ticketPie: "Vuelve pronto",
  imprimirFacturaAuto: true,
  imprimirCocinaAuto: true
};

export function ConfiguracionPage() {
  const [config, setConfig] = useState<AdminConfig>(defaults);
  const [msg, setMsg] = useState<string>("");

  const configQ = useQuery({
    queryKey: ["admin-configuracion"],
    queryFn: () => posApi.getAdminConfig()
  });

  useEffect(() => {
    if (configQ.data) {
      setConfig(configQ.data);
    }
  }, [configQ.data]);

  const saveM = useMutation({
    mutationFn: (payload: AdminConfig) => posApi.saveAdminConfig(payload),
    onSuccess: (saved) => {
      setConfig(saved);
      setMsg("Configuración guardada.");
      setTimeout(() => setMsg(""), 1800);
    }
  });

  function save() {
    const payload: AdminConfig = {
      ...config,
      negocioNombre: config.negocioNombre.trim() || defaults.negocioNombre,
      ticketEncabezado: config.ticketEncabezado.trim(),
      ticketPie: config.ticketPie.trim(),
      negocioNit: config.negocioNit.trim(),
      negocioTelefono: config.negocioTelefono.trim(),
      negocioDireccion: config.negocioDireccion.trim()
    };
    saveM.mutate(payload);
  }

  function reset() {
    saveM.mutate(defaults);
  }

  return (
    <div className="grid gap-4">
      <h2 className="text-2xl font-semibold">Configuración</h2>

      {configQ.isLoading && <LoadingState label="Cargando configuración…" rows={4} />}
      {configQ.isError && <ErrorState error={configQ.error} />}

      {configQ.isSuccess && (
      <>
      <section className="card p-4">
        <h3 className="mb-3 text-lg font-semibold">Negocio</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="label">
            Nombre comercial
            <input
              className="input mt-1"
              aria-describedby="config-negocioNombre-error"
              value={config.negocioNombre}
              onChange={(e) => setConfig((prev) => ({ ...prev, negocioNombre: e.target.value.slice(0, 80) }))}
              maxLength={80}
            />
            <FieldError id="config-negocioNombre-error" message={getFieldError(saveM.error, "negocioNombre")} />
          </label>
          <label className="label">
            NIT
            <input
              className="input mt-1"
              aria-describedby="config-negocioNit-error"
              value={config.negocioNit}
              onChange={(e) => setConfig((prev) => ({ ...prev, negocioNit: e.target.value.slice(0, 30) }))}
              maxLength={30}
            />
            <FieldError id="config-negocioNit-error" message={getFieldError(saveM.error, "negocioNit")} />
          </label>
          <label className="label">
            Teléfono
            <input
              className="input mt-1"
              aria-describedby="config-negocioTelefono-error"
              value={config.negocioTelefono}
              onChange={(e) => setConfig((prev) => ({ ...prev, negocioTelefono: e.target.value.slice(0, 20) }))}
              maxLength={20}
            />
            <FieldError id="config-negocioTelefono-error" message={getFieldError(saveM.error, "negocioTelefono")} />
          </label>
          <label className="label">
            Dirección
            <input
              className="input mt-1"
              aria-describedby="config-negocioDireccion-error"
              value={config.negocioDireccion}
              onChange={(e) => setConfig((prev) => ({ ...prev, negocioDireccion: e.target.value.slice(0, 120) }))}
              maxLength={120}
            />
            <FieldError id="config-negocioDireccion-error" message={getFieldError(saveM.error, "negocioDireccion")} />
          </label>
        </div>
      </section>

      <section className="card p-4">
        <h3 className="mb-3 text-lg font-semibold">Impresión</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="label">
            Encabezado de ticket
            <input
              className="input mt-1"
              aria-describedby="config-ticketEncabezado-error"
              value={config.ticketEncabezado}
              onChange={(e) => setConfig((prev) => ({ ...prev, ticketEncabezado: e.target.value.slice(0, 100) }))}
              maxLength={100}
            />
            <FieldError id="config-ticketEncabezado-error" message={getFieldError(saveM.error, "ticketEncabezado")} />
          </label>
          <label className="label">
            Pie de ticket
            <input
              className="input mt-1"
              aria-describedby="config-ticketPie-error"
              value={config.ticketPie}
              onChange={(e) => setConfig((prev) => ({ ...prev, ticketPie: e.target.value.slice(0, 100) }))}
              maxLength={100}
            />
            <FieldError id="config-ticketPie-error" message={getFieldError(saveM.error, "ticketPie")} />
          </label>
          <div className="grid gap-2 pt-6 text-sm">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.imprimirFacturaAuto}
                onChange={(e) => setConfig((prev) => ({ ...prev, imprimirFacturaAuto: e.target.checked }))}
              />
              Imprimir factura automáticamente
            </label>
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={config.imprimirCocinaAuto}
                onChange={(e) => setConfig((prev) => ({ ...prev, imprimirCocinaAuto: e.target.checked }))}
              />
              Imprimir cocina automáticamente
            </label>
          </div>
        </div>
      </section>

      {/* Datos técnicos: solo en desarrollo, no le sirven al administrador del restaurante */}
      {import.meta.env.DEV && (
        <section className="card p-4">
          <h3 className="mb-3 text-lg font-semibold">Sistema (solo desarrollo)</h3>
          <div className="grid gap-2 text-sm text-pos-muted">
            <p>API base actual: {import.meta.env.VITE_API_BASE || "mismo origen"}</p>
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2">
        <button className="btn-primary" onClick={save} aria-busy={saveM.isPending} disabled={saveM.isPending}>
          {saveM.isPending ? "Guardando…" : "Guardar configuración"}
        </button>
        <button className="btn-ghost" onClick={reset} disabled={saveM.isPending}>
          Restablecer
        </button>
        {msg && <p className="self-center text-sm text-pos-forest" role="status">{msg}</p>}
      </div>

      {saveM.isError && (
        <ErrorState
          message={getErrorMessageExcept(saveM.error, ["negocioNombre", "negocioNit", "negocioTelefono", "negocioDireccion", "ticketEncabezado", "ticketPie"])}
        />
      )}
      </>
      )}
    </div>
  );
}

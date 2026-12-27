import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { Aviso } from "../shared/Aviso";
import { ErrorConReintento, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";
import { Interruptor } from "../shared/Interruptor";
import { Pestanas } from "../shared/Pestanas";
import type { AdminConfig } from "../shared/types";
import { getErrorMessageExcept, getFieldError } from "../shared/utils";
import { SeccionCategorias } from "./configuracion/SeccionCategorias";
import { VistaTicket } from "./configuracion/VistaTicket";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";

type CampoTexto = Exclude<keyof AdminConfig, "imprimirFacturaAuto" | "imprimirCocinaAuto">;
type Campo = { id: CampoTexto; etiqueta: string; max: number; ayuda?: string; tel?: boolean };

const NEGOCIO: Campo[] = [
  { id: "negocioNombre", etiqueta: "Nombre del negocio", max: 80 },
  { id: "negocioNit", etiqueta: "NIT", max: 30 },
  { id: "negocioTelefono", etiqueta: "Teléfono", max: 20, tel: true },
  { id: "negocioDireccion", etiqueta: "Dirección", max: 120 }
];
const MENSAJES: Campo[] = [
  { id: "ticketEncabezado", etiqueta: "Mensaje de arriba", max: 100, ayuda: "Sale debajo de los datos del negocio." },
  { id: "ticketPie", etiqueta: "Mensaje final", max: 100, ayuda: "Si queda vacío, dice “Gracias por su compra”." }
];
const CAMPOS = [...NEGOCIO, ...MENSAJES];

type Seccion = "negocio" | "categorias";
const SECCIONES = [
  { id: "negocio", etiqueta: "Negocio y factura" },
  { id: "categorias", etiqueta: "Categorías" }
] as const;

export function ConfiguracionPage() {
  const [params, setParams] = useSearchParams();
  const seccion: Seccion = params.get("seccion") === "categorias" ? "categorias" : "negocio";

  return (
    <div className="space-y-4">
      <header className="space-y-3">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Configuración</h1>
          <p className="text-sm text-pos-text/80">
            {seccion === "negocio" ? "Los datos del negocio y lo que se imprime." : "Las categorías con que se agrupan los productos en Ventas."}
          </p>
        </div>
        <Pestanas
          etiqueta="Secciones de configuración"
          opciones={SECCIONES}
          valor={seccion}
          onCambiar={(s) => setParams(s === "negocio" ? {} : { seccion: s }, { replace: true })}
        />
      </header>
      {seccion === "negocio" ? <SeccionNegocio /> : <SeccionCategorias />}
    </div>
  );
}

function SeccionNegocio() {
  const qc = useQueryClient();
  const configQ = useQuery({ queryKey: ["admin-configuracion"], queryFn: () => posApi.getAdminConfig() });
  const [config, setConfig] = useState<AdminConfig | null>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);

  useEffect(() => {
    if (configQ.data) setConfig(configQ.data);
  }, [configQ.data]);

  const guardarM = useMutation({
    mutationFn: (datos: AdminConfig) => posApi.saveAdminConfig(datos),
    onSuccess: (guardada) => {
      qc.setQueryData(["admin-configuracion"], guardada);
      setConfig(guardada);
      aviso.mostrar("La configuración quedó guardada.");
    }
  });

  const guardada = configQ.data;
  const cambios = !!config && !!guardada && (Object.keys(guardada) as (keyof AdminConfig)[]).some((k) => config[k] !== guardada[k]);

  function guardar() {
    if (!config || !cambios || guardarM.isPending) return;
    const limpia = { ...config };
    for (const { id } of CAMPOS) limpia[id] = config[id].trim();
    guardarM.mutate(limpia);
  }

  function campo({ id, etiqueta, max, ayuda, tel }: Campo) {
    if (!config) return null;
    return (
      <div key={id}>
        <label className="label" htmlFor={id}>{etiqueta}</label>
        <input
          id={id}
          className="input min-h-11"
          value={config[id]}
          onChange={(e) => setConfig({ ...config, [id]: e.target.value })}
          maxLength={max}
          inputMode={tel ? "tel" : undefined}
          autoComplete="off"
          aria-describedby={`${id}-ayuda ${id}-error`}
        />
        {ayuda && <p id={`${id}-ayuda`} className="mt-1 text-xs text-pos-text/80">{ayuda}</p>}
        <FieldError id={`${id}-error`} message={getFieldError(guardarM.error, id)} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {aviso.valor && <Aviso mensaje={aviso.valor} />}
      {configQ.isLoading && <LoadingState label="Cargando configuración…" rows={6} />}
      {configQ.isError && !config && <ErrorConReintento error={configQ.error} onReintentar={() => configQ.refetch()} cargando={configQ.isFetching} />}

      {config && (
        <form
          className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]"
          onSubmit={(e) => {
            e.preventDefault();
            guardar();
          }}
        >
          <div className="space-y-4">
            <section className="card p-4 md:p-6">
              <h2 className="mb-4 text-lg font-semibold text-pos-forest">Negocio</h2>
              <div className="grid gap-4 md:grid-cols-2">{NEGOCIO.map(campo)}</div>
            </section>
            <section className="card p-4 md:p-6">
              <h2 className="mb-4 text-lg font-semibold text-pos-forest">Factura y comanda</h2>
              <div className="grid gap-4 md:grid-cols-2">{MENSAJES.map(campo)}</div>
              <div className="mt-4 divide-y divide-pos-border border-t border-pos-border">
                <Opcion
                  titulo="Imprimir la factura automáticamente"
                  detalle="Sale sola al terminar la venta."
                  activo={config.imprimirFacturaAuto}
                  onCambiar={(v) => setConfig({ ...config, imprimirFacturaAuto: v })}
                />
                <Opcion
                  titulo="Imprimir la comanda automáticamente"
                  detalle="Llega a cocina sin tener que pedirla."
                  activo={config.imprimirCocinaAuto}
                  onCambiar={(v) => setConfig({ ...config, imprimirCocinaAuto: v })}
                />
              </div>
            </section>

            {guardarM.isError && <ErrorState message={getErrorMessageExcept(guardarM.error, CAMPOS.map((c) => c.id))} />}
            <div className="acciones-modal">
              <button
                type="button"
                className="btn-ghost min-h-11"
                onClick={() => {
                  if (guardada) setConfig(guardada);
                  guardarM.reset();
                }}
                disabled={!cambios || guardarM.isPending}
              >
                Descartar cambios
              </button>
              <button type="submit" className="btn-primary min-h-11" aria-busy={guardarM.isPending} disabled={!cambios || guardarM.isPending}>
                {guardarM.isPending ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </div>

          <section aria-label="Vista previa de la factura" className="card p-4 md:p-6 lg:sticky lg:top-[calc(var(--header-h,4rem)+1rem)]">
            <h2 className="mb-4 text-lg font-semibold text-pos-forest">Así sale la factura</h2>
            <VistaTicket config={config} />
          </section>
        </form>
      )}
    </div>
  );
}

function Opcion({ titulo, detalle, activo, onCambiar }: { titulo: string; detalle: string; activo: boolean; onCambiar: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between gap-3 py-3 last:pb-0">
      <div>
        <p className="font-medium">{titulo}</p>
        <p className="text-sm text-pos-text/80">{detalle}</p>
      </div>
      <Interruptor activo={activo} etiqueta={titulo} onCambiar={onCambiar} />
    </div>
  );
}

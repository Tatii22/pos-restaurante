import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { KeyRound, UserPlus, UserX, Users } from "lucide-react";
import { posApi } from "../../shared/api/posApi";
import { EmptyState, ErrorState, LoadingState } from "../../shared/EstadosVista";
import type { MeseroTemporal } from "../../shared/types";
import { normalizarTexto } from "../../shared/utils";
import { Buscador } from "../../shared/Buscador";
import { ModalAgregarMesero } from "./ModalAgregarMesero";
import { ModalBase } from "../../shared/ModalBase";
import { ModalPinMesero } from "./ModalPinMesero";
import { MESEROS_PENDIENTES_KEY } from "./useMeserosPendientes";

export const MESEROS_TEMPORALES_KEY = ["meseros-temporales"] as const;

/** Meseros temporales del turno: la caja los agrega, les da un PIN nuevo o los desactiva. */
export function GestionMeserosDelDia() {
  const qc = useQueryClient();
  const [busqueda, setBusqueda] = useState("");
  const [agregando, setAgregando] = useState(false);
  const [pinVisible, setPinVisible] = useState<{ nombre: string; pin: string } | null>(null);
  const [porDesactivar, setPorDesactivar] = useState<MeseroTemporal | null>(null);

  const temporalesQ = useQuery({
    queryKey: MESEROS_TEMPORALES_KEY,
    queryFn: () => posApi.getMeserosTemporales(),
    refetchInterval: 30_000,
    retry: false
  });

  function refrescar() {
    qc.invalidateQueries({ queryKey: MESEROS_TEMPORALES_KEY });
    qc.invalidateQueries({ queryKey: MESEROS_PENDIENTES_KEY });
  }

  const crearM = useMutation({
    mutationFn: (nombre: string) => posApi.crearMeseroTemporal(nombre),
    onSuccess: (creado) => {
      setAgregando(false);
      setPinVisible({ nombre: creado.nombre, pin: creado.pin });
      refrescar();
    }
  });

  const pinM = useMutation({
    mutationFn: (m: MeseroTemporal) => posApi.regenerarPinMesero(m.id),
    onSuccess: ({ pin }, m) => {
      setPinVisible({ nombre: m.nombre, pin });
      refrescar();
    }
  });

  const desactivarM = useMutation({
    mutationFn: (m: MeseroTemporal) => posApi.desactivarMeseroTemporal(m.id),
    onSuccess: () => {
      setPorDesactivar(null);
      refrescar();
    }
  });

  // Los desactivados, al final
  const meseros = [...(temporalesQ.data ?? [])].sort((a, b) => Number(b.activo) - Number(a.activo));
  const visibles = meseros.filter((m) => normalizarTexto(m.nombre).includes(normalizarTexto(busqueda)));
  const ocupado = pinM.isPending || desactivarM.isPending;

  return (
    <section className="card p-4 md:p-6" aria-labelledby="titulo-meseros-dia">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="titulo-meseros-dia" className="text-lg font-semibold text-pos-forest">Meseros del día</h2>
          <p className="text-sm text-pos-text/80">Entran con su nombre y un PIN. Se desactivan al cerrar el turno.</p>
        </div>
        <button
          className="btn-primary min-h-11 w-full sm:w-auto"
          onClick={() => {
            crearM.reset();
            setAgregando(true);
          }}
        >
          <UserPlus size={18} />
          Agregar mesero
        </button>
      </header>

      {pinM.isError && <ErrorState className="mt-3" error={pinM.error} />}

      {temporalesQ.isLoading ? (
        <LoadingState className="mt-4" label="Cargando meseros del día…" rows={2} />
      ) : temporalesQ.isError && meseros.length === 0 ? (
        <ErrorState className="mt-4" error={temporalesQ.error} />
      ) : meseros.length === 0 ? (
        <EmptyState icon={Users} message="Aún no agregas meseros. Pon su nombre y el sistema le da un PIN para entrar desde su celular." />
      ) : (
        <>
          <Buscador etiqueta="Buscar mesero por nombre" placeholder="Buscar por nombre…" valor={busqueda} onCambiar={setBusqueda} className="mt-4" />
          {visibles.length === 0 && <EmptyState message={`Ningún mesero se llama “${busqueda.trim()}”.`} />}
          <ul className="mt-2 divide-y divide-pos-border">
            {visibles.map((m) => (
              <li key={m.id} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className={`min-w-0 truncate font-semibold ${m.activo ? "" : "text-pos-text/80"}`}>{m.nombre}</span>
                  {m.activo ? (
                    <span className="badge-success">Activo</span>
                  ) : (
                    <span className="badge bg-pos-bg text-pos-text/80">Desactivado</span>
                  )}
                  {m.bloqueado && <span className="badge-danger">Bloqueado por PIN</span>}
                  {m.ventasPendientes > 0 && (
                    <span className="badge-warning">
                      {m.ventasPendientes} por confirmar
                    </span>
                  )}
                </div>
                {m.activo && (
                  <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                    <button
                      className="btn-soft min-h-11 whitespace-nowrap px-3"
                      onClick={() => pinM.mutate(m)}
                      aria-busy={pinM.isPending && pinM.variables?.id === m.id}
                      disabled={ocupado}
                    >
                      <KeyRound size={18} />
                      {pinM.isPending && pinM.variables?.id === m.id ? "Generando…" : "Nuevo PIN"}
                    </button>
                    <button
                      className="btn-ghost min-h-11 whitespace-nowrap px-3 text-pos-danger"
                      onClick={() => {
                        desactivarM.reset();
                        setPorDesactivar(m);
                      }}
                      disabled={ocupado}
                    >
                      <UserX size={18} />
                      Desactivar
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      {agregando && (
        <ModalAgregarMesero
          guardando={crearM.isPending}
          error={crearM.error}
          onCancelar={() => setAgregando(false)}
          onAgregar={(nombre) => crearM.mutate(nombre)}
        />
      )}

      {pinVisible && (
        <ModalPinMesero nombre={pinVisible.nombre} pin={pinVisible.pin} onListo={() => setPinVisible(null)} />
      )}

      {porDesactivar && (
        <ModalBase
          titulo={`Desactivar a ${porDesactivar.nombre}`}
          idTitulo="titulo-desactivar-mesero"
          onClose={desactivarM.isPending ? undefined : () => setPorDesactivar(null)}
        >
          <p className="mt-3 text-sm text-pos-text/80">
            Ya no podrá entrar ni vender. Si tiene ventas por confirmar, siguen en esta página para que las confirmes.
          </p>
          {desactivarM.isError && <ErrorState className="mt-3" error={desactivarM.error} />}
          <div className="mt-6 grid grid-cols-2 gap-2">
            <button
              className="btn-ghost min-h-[44px]"
              onClick={() => setPorDesactivar(null)}
              disabled={desactivarM.isPending}
            >
              Cancelar
            </button>
            <button
              className="btn-danger min-h-[44px]"
              onClick={() => desactivarM.mutate(porDesactivar)}
              aria-busy={desactivarM.isPending}
              disabled={desactivarM.isPending}
            >
              {desactivarM.isPending ? "Guardando…" : "Sí, desactivar"}
            </button>
          </div>
        </ModalBase>
      )}
    </section>
  );
}

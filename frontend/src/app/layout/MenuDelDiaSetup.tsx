import { useEffect, useMemo, useState } from "react";
import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { Search, Utensils } from "lucide-react";
import { compararCategorias, estiloCategoria } from "../../pages/ventas/iconosCategoria";
import { Buscador } from "../../shared/Buscador";
import { EmptyState, ErrorConReintento, ErrorState, LoadingState } from "../../shared/EstadosVista";
import { FiltroChips } from "../../shared/FiltroChips";
import type { InventarioDiario, MenuDiaActivo, PlatoMenu, Producto } from "../../shared/types";
import { normalizarTexto } from "../../shared/utils";
import { FilaPlato, idPorciones } from "./menuDelDia/FilaPlato";
import { useSeleccionMenu } from "./menuDelDia/useSeleccionMenu";

type Props = {
  turnoId: number;
  armarMenuM: UseMutationResult<MenuDiaActivo, Error, PlatoMenu[]>;
  inventarioQ: UseQueryResult<InventarioDiario[]>;
  productosQ: UseQueryResult<Producto[]>;
  onListo: () => void;
};

const TODOS = "TODOS";
const ELEGIDOS = "ELEGIDOS";
const SIN_PLATOS: Producto[] = [];
const SIN_INVENTARIO: InventarioDiario[] = [];

const categoriaDe = (p: Producto) => p.categoriaNombre || "Sin categoría";

/** Inicio de jornada: la caja toca los platos de hoy y pone cuántas porciones hay de cada uno. */
export function MenuDelDiaSetup({ turnoId, armarMenuM, inventarioQ, productosQ, onListo }: Props) {
  const platos = useMemo(
    () =>
      productosQ.data
        ?.filter((p) => p.activo && p.tipoVenta === "MENU_DIARIO")
        .sort((a, b) => compararCategorias(categoriaDe(a), categoriaDe(b)) || a.nombre.localeCompare(b.nombre, "es")) ?? SIN_PLATOS,
    [productosQ.data]
  );
  const menu = useSeleccionMenu(turnoId, platos, inventarioQ.data ?? SIN_INVENTARIO);
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState(TODOS);
  /** Cada intento de empezar con porciones sin poner: lleva al primer plato que falta. */
  const [intentos, setIntentos] = useState(0);

  const consulta = normalizarTexto(busqueda);
  const visibles = platos.filter((p) => {
    // Al buscar se mira en todo el menú, sin importar el filtro puesto
    if (consulta) return normalizarTexto(p.nombre).includes(consulta);
    if (filtro === ELEGIDOS) return menu.seleccion[p.id] !== undefined;
    return filtro === TODOS || categoriaDe(p) === filtro;
  });
  const categorias = [...new Set(platos.map(categoriaDe))];
  const grupos = categorias.map((c) => [c, visibles.filter((p) => categoriaDe(p) === c)] as const).filter(([, lista]) => lista.length > 0);

  const cargando = inventarioQ.isLoading || productosQ.isLoading;
  const conError = inventarioQ.isError ? inventarioQ : productosQ.isError ? productosQ : null;
  const guardando = armarMenuM.isPending;
  const total = menu.elegidos.length;
  const faltantes = menu.sinCantidad.length;

  useEffect(() => {
    if (intentos > 0) document.querySelector<HTMLInputElement>('input[aria-invalid="true"]')?.focus();
  }, [intentos]);

  function empezar() {
    if (faltantes > 0) {
      setBusqueda("");
      setFiltro(ELEGIDOS);
      setIntentos((n) => n + 1);
      return;
    }
    armarMenuM.mutate(menu.platosParaGuardar, {
      onSuccess: () => {
        menu.olvidarBorrador();
        onListo();
      }
    });
  }

  /** Enter en el buscador: si queda un solo plato, lo elige y pasa a sus porciones. */
  function elegirUnico() {
    if (!consulta || visibles.length !== 1) return;
    const [plato] = visibles;
    menu.elegir(plato.id);
    requestAnimationFrame(() => document.getElementById(idPorciones(plato.id))?.focus());
  }

  return (
    <div className="animate-entrar">
      <header>
        <h1 className="text-2xl font-semibold text-pos-forest">Arma el menú del día</h1>
        <p className="text-sm text-pos-text/80">Toca los platos que hay hoy y ajusta sus porciones.</p>
      </header>

      {cargando && <LoadingState className="mt-4" label="Cargando platos…" rows={6} />}
      {!cargando && conError && (
        <ErrorConReintento className="mt-4" error={conError.error} onReintentar={() => conError.refetch()} cargando={conError.isFetching} />
      )}
      {!cargando && !conError && platos.length === 0 && (
        <div className="card mt-4">
          <EmptyState icon={Utensils} message="No hay platos de menú del día activos. Pídele al administrador que los cree en Productos." />
        </div>
      )}

      {!cargando && !conError && platos.length > 0 && (
        <>
          <form
            className="sticky z-10 -mx-1 bg-pos-bg px-1 py-3"
            style={{ top: "var(--header-h, 4rem)" }}
            onSubmit={(e) => {
              e.preventDefault();
              elegirUnico();
            }}
          >
            <Buscador valor={busqueda} onCambiar={setBusqueda} etiqueta="Buscar plato" placeholder="Buscar plato…" />
          </form>

          {!consulta && (
            <FiltroChips
              etiqueta="Filtrar platos"
              opciones={[
                { id: TODOS, etiqueta: "Todos", cantidad: platos.length },
                { id: ELEGIDOS, etiqueta: "Elegidos", cantidad: total },
                ...(categorias.length > 1
                  ? categorias.map((c) => ({ id: c, etiqueta: c, cantidad: platos.filter((p) => categoriaDe(p) === c).length }))
                  : [])
              ]}
              valor={filtro}
              onCambiar={setFiltro}
            />
          )}

          <div className="mt-4 space-y-5">
            {grupos.length === 0 && (
              <EmptyState
                icon={consulta ? Search : Utensils}
                message={consulta ? `Ningún plato coincide con "${busqueda.trim()}".` : "Todavía no has elegido platos."}
              />
            )}
            {grupos.map(([categoria, lista]) => {
              const { icono: Icono, suave } = estiloCategoria(categoria);
              return (
                <section key={categoria} aria-label={categoria}>
                  <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
                    <span aria-hidden="true" className={`grid h-7 w-7 place-items-center rounded-lg ${suave}`}>
                      <Icono size={16} />
                    </span>
                    {categoria}
                  </h2>
                  <ul className="grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
                    {lista.map((p) => (
                      <FilaPlato
                        key={p.id}
                        plato={p}
                        porciones={menu.seleccion[p.id]}
                        marcarFaltante={intentos > 0}
                        disabled={guardando}
                        onElegir={() => menu.elegir(p.id)}
                        onQuitar={() => menu.quitar(p.id)}
                        onPorciones={(n) => menu.cambiarPorciones(p.id, n)}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          <div className="sticky bottom-0 z-10 -mx-4 mt-5 border-t border-pos-border bg-pos-card px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 md:-mx-6 md:px-6">
            {armarMenuM.isError && <ErrorState className="mb-3" error={armarMenuM.error} />}
            <div className="flex items-center justify-between gap-3">
              <p className="min-w-0 text-sm" aria-live="polite">
                <span className="block font-semibold tabular-nums">
                  {total === 0 ? "Elige al menos un plato" : `${total} ${total === 1 ? "plato elegido" : "platos elegidos"}`}
                </span>
                {faltantes > 0 && (
                  <span className="block text-pos-danger">
                    {faltantes === 1 ? "A 1 le faltan las porciones" : `A ${faltantes} les faltan las porciones`}
                  </span>
                )}
              </p>
              <button
                type="button"
                className="btn-primary min-h-12 shrink-0 text-base sm:px-8"
                aria-busy={guardando}
                disabled={total === 0 || guardando}
                onClick={empezar}
              >
                {guardando ? "Abriendo ventas…" : "Empezar a vender"}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

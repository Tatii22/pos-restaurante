import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Tags } from "lucide-react";
import { AccionesFila } from "../../shared/AccionesFila";
import { posApi } from "../../shared/api/posApi";
import { Aviso } from "../../shared/Aviso";
import { EmptyState, ErrorConReintento, ErrorState, LoadingState } from "../../shared/EstadosVista";
import { ModalEliminar } from "../../shared/ModalEliminar";
import type { Categoria } from "../../types";
import { ModalCategoria } from "../categorias/ModalCategoria";
import { compararCategorias, estiloCategoria } from "../ventas/iconosCategoria";
import { useAvisoTemporal } from "../ventas/useAvisoTemporal";

type Abierto = { modal: "crear" } | { modal: "editar" | "eliminar"; categoria: Categoria } | null;

/** Configuración › Categorías: con ellas se agrupan los productos en Ventas. */
export function SeccionCategorias() {
  const qc = useQueryClient();
  const categoriasQ = useQuery({ queryKey: ["categorias"], queryFn: () => posApi.getCategorias() });
  const productosQ = useQuery({ queryKey: ["productos"], queryFn: () => posApi.getProductos() });
  const [abierto, setAbierto] = useState<Abierto>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);
  const refrescar = () =>
    Promise.all([qc.invalidateQueries({ queryKey: ["categorias"] }), qc.invalidateQueries({ queryKey: ["productos"] })]);

  const guardarM = useMutation({
    mutationFn: ({ categoria, nombre }: { categoria?: Categoria; nombre: string }) =>
      categoria ? posApi.actualizarCategoria(categoria.id, { nombre, activa: categoria.activa }) : posApi.crearCategoria({ nombre, activa: true }),
    onSuccess: async (_, { categoria, nombre }) => {
      await refrescar();
      setAbierto(null);
      aviso.mostrar(categoria ? "Se guardaron los cambios." : `${nombre} quedó creada.`);
    }
  });
  const activarM = useMutation({
    mutationFn: ({ categoria: c, activa }: { categoria: Categoria; activa: boolean }) => posApi.actualizarCategoria(c.id, { nombre: c.nombre, activa }),
    onSuccess: refrescar
  });
  const eliminarM = useMutation({
    mutationFn: (c: Categoria) => posApi.eliminarCategoria(c.id),
    onSuccess: async (_, c) => {
      await refrescar();
      setAbierto(null);
      aviso.mostrar(`${c.nombre} quedó eliminada.`);
    }
  });

  const categorias = useMemo(() => [...(categoriasQ.data ?? [])].sort((a, b) => compararCategorias(a.nombre, b.nombre)), [categoriasQ.data]);
  const porCategoria = useMemo(() => {
    const cuenta = new Map<number, number>();
    for (const p of productosQ.data ?? []) cuenta.set(p.categoriaId, (cuenta.get(p.categoriaId) ?? 0) + 1);
    return cuenta;
  }, [productosQ.data]);

  function abrir(nuevo: Abierto) {
    guardarM.reset();
    eliminarM.reset();
    setAbierto(nuevo);
  }

  return (
    <section className="space-y-4" aria-labelledby="titulo-categorias">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="titulo-categorias" className="text-lg font-semibold text-pos-forest">Categorías</h2>
          <p className="text-sm text-pos-text/80">Una inactiva no se ofrece al crear productos; los que ya tiene se siguen vendiendo.</p>
        </div>
        <button type="button" className="btn-primary min-h-11 w-full sm:w-auto" onClick={() => abrir({ modal: "crear" })}>
          <Plus size={18} aria-hidden="true" />
          Nueva categoría
        </button>
      </header>

      {aviso.valor && <Aviso mensaje={aviso.valor} />}
      {activarM.isError && <ErrorState error={activarM.error} />}
      {categoriasQ.isLoading && <LoadingState label="Cargando categorías…" rows={5} />}
      {categoriasQ.isError && <ErrorConReintento error={categoriasQ.error} onReintentar={() => categoriasQ.refetch()} cargando={categoriasQ.isFetching} />}
      {categoriasQ.isSuccess && categorias.length === 0 && (
        <div className="card">
          <EmptyState icon={Tags} message="Aún no hay categorías. Crea la primera." />
        </div>
      )}

      {categorias.length > 0 && (
        <ul className="card divide-y divide-pos-border overflow-hidden">
          {categorias.map((c) => {
            const { icono: Icono, suave } = estiloCategoria(c.nombre);
            const cantidad = porCategoria.get(c.id) ?? 0;
            const cambiando = activarM.isPending && activarM.variables.categoria.id === c.id;
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-x-3 px-4 py-3 sm:flex-nowrap sm:py-2">
                <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${suave}`}>
                  <Icono size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">
                    {c.nombre} {!c.activa && <span className="badge-neutral align-middle">Inactiva</span>}
                  </p>
                  {productosQ.data && (
                    <p className="text-sm tabular-nums text-pos-text/80">
                      {cantidad === 0 ? "Sin productos" : cantidad === 1 ? "1 producto" : `${cantidad} productos`}
                    </p>
                  )}
                </div>
                <div className="flex basis-full justify-end sm:basis-auto">
                  <AccionesFila
                    nombre={c.nombre}
                    activo={cambiando ? activarM.variables.activa : c.activa}
                    disabled={activarM.isPending}
                    onCambiarActivo={(activa) => activarM.mutate({ categoria: c, activa })}
                    onEditar={() => abrir({ modal: "editar", categoria: c })}
                    onEliminar={() => abrir({ modal: "eliminar", categoria: c })}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {(abierto?.modal === "crear" || abierto?.modal === "editar") && (
        <ModalCategoria
          categoria={abierto.modal === "editar" ? abierto.categoria : undefined}
          guardando={guardarM.isPending}
          error={guardarM.error}
          onCancelar={() => setAbierto(null)}
          onGuardar={(nombre) => guardarM.mutate({ categoria: abierto.modal === "editar" ? abierto.categoria : undefined, nombre })}
        />
      )}
      {abierto?.modal === "eliminar" && (
        <ModalEliminar
          que="categoría"
          nombre={abierto.categoria.nombre}
          explicacion={
            porCategoria.get(abierto.categoria.id)
              ? "Tiene productos. Pásalos primero a otra categoría desde la página Productos."
              : "No se puede deshacer."
          }
          bloqueado={!!porCategoria.get(abierto.categoria.id)}
          eliminando={eliminarM.isPending}
          error={eliminarM.error}
          onCancelar={() => setAbierto(null)}
          onEliminar={() => eliminarM.mutate(abierto.categoria)}
        />
      )}
    </section>
  );
}

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Package, Plus, Search } from "lucide-react";
import { AccionesFila } from "../shared/AccionesFila";
import { posApi } from "../shared/api/posApi";
import { Aviso } from "../shared/Aviso";
import { Buscador } from "../shared/Buscador";
import { EmptyState, ErrorConReintento, ErrorState, LoadingState } from "../shared/EstadosVista";
import { ModalEliminar } from "../shared/ModalEliminar";
import { money, normalizarTexto } from "../shared/utils";
import type { Producto } from "../types";
import { ModalProducto } from "./productos/ModalProducto";
import { etiquetaTipo, tipoDe, type DatosProducto, type TipoVentaProducto } from "./productos/producto";
import { CategoriasChips } from "./ventas/CategoriasChips";
import { compararCategorias, estiloCategoria } from "./ventas/iconosCategoria";
import { useAvisoTemporal } from "./ventas/useAvisoTemporal";

const SIN_CATEGORIA = "Sin categoría";
type FiltroTipo = "TODOS" | TipoVentaProducto | "INACTIVOS";
type Abierto = { modal: "crear" } | { modal: "editar" | "eliminar"; producto: Producto } | null;

/** Catálogo de productos: precio, categoría y si se puede vender. */
export function ProductosPage() {
  const qc = useQueryClient();
  const productosQ = useQuery({ queryKey: ["productos"], queryFn: () => posApi.getProductos() });
  const categoriasQ = useQuery({ queryKey: ["categorias"], queryFn: () => posApi.getCategorias() });
  const [busqueda, setBusqueda] = useState("");
  const [categoria, setCategoria] = useState("ALL");
  const [tipo, setTipo] = useState<FiltroTipo>("TODOS");
  const [abierto, setAbierto] = useState<Abierto>(null);
  const aviso = useAvisoTemporal<string | null>(null, 6000);
  const refrescar = () => qc.invalidateQueries({ queryKey: ["productos"] });

  const guardarM = useMutation({
    mutationFn: ({ id, datos }: { id?: number; datos: DatosProducto }) =>
      id ? posApi.actualizarProducto(id, datos) : posApi.crearProducto(datos),
    onSuccess: async (_, { id, datos }) => {
      await refrescar();
      setAbierto(null);
      aviso.mostrar(id ? `Se guardaron los cambios de ${datos.nombre}.` : `${datos.nombre} quedó creado.`);
    }
  });
  const activarM = useMutation({
    mutationFn: ({ producto: p, activo }: { producto: Producto; activo: boolean }) =>
      posApi.actualizarProducto(p.id, { nombre: p.nombre, precio: p.precio, categoriaId: p.categoriaId, tipoVenta: tipoDe(p), activo, contarPorciones: p.contarPorciones !== false }),
    onSuccess: refrescar
  });
  const eliminarM = useMutation({
    mutationFn: (p: Producto) => posApi.eliminarProducto(p.id),
    onSuccess: async (_, p) => {
      await refrescar();
      setAbierto(null);
      aviso.mostrar(`${p.nombre} quedó eliminado.`);
    }
  });

  const productos = useMemo(
    () =>
      [...(productosQ.data ?? [])].sort(
        (a, b) => compararCategorias(a.categoriaNombre || SIN_CATEGORIA, b.categoriaNombre || SIN_CATEGORIA) || a.nombre.localeCompare(b.nombre, "es")
      ),
    [productosQ.data]
  );
  const categorias = useMemo(() => ["ALL", ...new Set(productos.map((p) => p.categoriaNombre || SIN_CATEGORIA))], [productos]);
  // Si se queda sin productos (al moverlos o eliminarlos), la categoría deja de existir como filtro
  const categoriaActual = categorias.includes(categoria) ? categoria : "ALL";
  const q = normalizarTexto(busqueda.trim());
  const visibles = productos.filter(
    (p) =>
      (!q || normalizarTexto(`${p.nombre} ${p.categoriaNombre ?? ""}`).includes(q)) &&
      (categoriaActual === "ALL" || (p.categoriaNombre || SIN_CATEGORIA) === categoriaActual) &&
      (tipo === "TODOS" || (tipo === "INACTIVOS" ? !p.activo : tipoDe(p) === tipo))
  );
  const filtrando = !!q || categoriaActual !== "ALL" || tipo !== "TODOS";

  function abrir(nuevo: Abierto) {
    guardarM.reset();
    eliminarM.reset();
    setAbierto(nuevo);
  }

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-pos-forest">Productos</h1>
          <p className="text-sm text-pos-text/80">Los inactivos no aparecen para vender.</p>
        </div>
        <button type="button" className="btn-primary min-h-11 w-full sm:w-auto" onClick={() => abrir({ modal: "crear" })} disabled={!categoriasQ.data}>
          <Plus size={18} aria-hidden="true" />
          Nuevo producto
        </button>
      </header>

      {aviso.valor && <Aviso mensaje={aviso.valor} />}
      {activarM.isError && <ErrorState error={activarM.error} />}
      {categoriasQ.isError && <ErrorConReintento error={categoriasQ.error} onReintentar={() => categoriasQ.refetch()} cargando={categoriasQ.isFetching} />}
      {productosQ.isLoading && <LoadingState label="Cargando productos…" rows={6} />}
      {productosQ.isError && <ErrorConReintento error={productosQ.error} onReintentar={() => productosQ.refetch()} cargando={productosQ.isFetching} />}

      {productos.length > 0 && (
        <>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
            <Buscador valor={busqueda} onCambiar={setBusqueda} etiqueta="Buscar producto" placeholder="Nombre o categoría" />
            <select aria-label="Filtrar productos" className="input min-h-11 sm:w-56" value={tipo} onChange={(e) => setTipo(e.target.value as FiltroTipo)}>
              <option value="TODOS">Todos los productos</option>
              <option value="MENU_DIARIO">Menú del día</option>
              <option value="SIEMPRE_DISPONIBLE">Siempre disponibles</option>
              <option value="INACTIVOS">Inactivos</option>
            </select>
          </div>
          <CategoriasChips categories={categorias} selectedCategory={categoriaActual} onSelect={setCategoria} />
        </>
      )}

      {productosQ.isSuccess && visibles.length === 0 && (
        <div className="card">
          <EmptyState
            icon={filtrando ? Search : Package}
            message={filtrando ? "Ningún producto coincide con la búsqueda." : "Aún no hay productos. Crea el primero."}
            action={
              filtrando ? (
                <button
                  type="button"
                  className="btn-soft min-h-11"
                  onClick={() => {
                    setBusqueda("");
                    setCategoria("ALL");
                    setTipo("TODOS");
                  }}
                >
                  Ver todos
                </button>
              ) : undefined
            }
          />
        </div>
      )}

      {visibles.length > 0 && (
        <section className="card overflow-hidden">
          <p className="border-b border-pos-border px-4 py-2 text-sm tabular-nums text-pos-text/80" role="status">
            {visibles.length === 1 ? "1 producto" : `${visibles.length} productos`}
          </p>
          <ul className="divide-y divide-pos-border">
            {visibles.map((p) => {
              const { icono: Icono, suave } = estiloCategoria(p.categoriaNombre || SIN_CATEGORIA);
              const cambiando = activarM.isPending && activarM.variables.producto.id === p.id;
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-x-3 px-4 py-3 sm:flex-nowrap sm:py-2">
                  <span aria-hidden="true" className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${suave}`}>
                    <Icono size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="break-words font-semibold">
                      {p.nombre} {!p.activo && <span className="badge-neutral align-middle">Inactivo</span>}
                    </p>
                    <p className="text-sm text-pos-text/80">
                      {p.categoriaNombre || SIN_CATEGORIA} · {etiquetaTipo(p)}
                    </p>
                  </div>
                  <p className="shrink-0 self-start font-semibold tabular-nums text-pos-forest sm:self-center">{money.format(p.precio)}</p>
                  <div className="flex basis-full justify-end sm:basis-auto">
                    <AccionesFila
                      nombre={p.nombre}
                      activo={cambiando ? activarM.variables.activo : p.activo}
                      disabled={activarM.isPending}
                      onCambiarActivo={(activo) => activarM.mutate({ producto: p, activo })}
                      onEditar={() => abrir({ modal: "editar", producto: p })}
                      onEliminar={() => abrir({ modal: "eliminar", producto: p })}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {(abierto?.modal === "crear" || abierto?.modal === "editar") && (
        <ModalProducto
          producto={abierto.modal === "editar" ? abierto.producto : undefined}
          categorias={categoriasQ.data ?? []}
          guardando={guardarM.isPending}
          error={guardarM.error}
          onCancelar={() => setAbierto(null)}
          onGuardar={(datos) => guardarM.mutate({ id: abierto.modal === "editar" ? abierto.producto.id : undefined, datos })}
        />
      )}
      {abierto?.modal === "eliminar" && (
        <ModalEliminar
          que="producto"
          nombre={abierto.producto.nombre}
          explicacion="No se puede deshacer. Si solo quieres dejar de venderlo, desactívalo."
          eliminando={eliminarM.isPending}
          error={eliminarM.error}
          onCancelar={() => setAbierto(null)}
          onEliminar={() => eliminarM.mutate(abierto.producto)}
        />
      )}
    </div>
  );
}

import { FormEvent, useMemo, useState } from "react";
import { Package, Search, SquarePen, Trash2 } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { posApi } from "../shared/api/posApi";
import { formatCurrencyInput, getErrorMessageExcept, getFieldError, money, normalizeCurrencyInput, parseCurrencyInput } from "../shared/utils";
import { EmptyState, ErrorState, FieldError, LoadingState } from "../shared/EstadosVista";

const CAMPOS_PRODUCTO = ["nombre", "precio", "categoriaId", "tipoVenta", "activo"];
import { CustomSelect } from "../shared/CustomSelect";

function formatTipo(tipo?: string | null) {
  if (!tipo) return "-";
  const map: Record<string, string> = {
    SIEMPRE_DISPONIBLE: "Siempre disponible",
    MENU_DIARIO: "Menú diario"
  };
  return map[tipo] || tipo;
}

export function ProductosPage() {
  const qc = useQueryClient();
  const productsQ = useQuery({ queryKey: ["productos"], queryFn: () => posApi.getProductos() });
  const categoriesQ = useQuery({ queryKey: ["categorias"], queryFn: () => posApi.getCategorias() });
  const [buscar, setBuscar] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"ALL" | "MENU_DIARIO" | "SIEMPRE_DISPONIBLE">("ALL");
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    id: 0,
    nombre: "",
    precio: "",
    categoriaId: "",
    tipoVenta: "SIEMPRE_DISPONIBLE",
    activo: true
  });

  const [form, setForm] = useState({
    nombre: "",
    precio: "",
    categoriaId: "",
    tipoVenta: "SIEMPRE_DISPONIBLE",
    activo: true
  });

  function handlePriceChange(
    value: string,
    setter: (next: string) => void
  ) {
    const result = normalizeCurrencyInput(value, { maxDigits: 9, allowZero: false });
    if (result.value !== null) {
      setter(result.value);
    }
  }

  const createM = useMutation({
    mutationFn: () =>
      posApi.crearProducto({
        nombre: form.nombre.trim(),
        precio: parseCurrencyInput(form.precio),
        categoriaId: Number(form.categoriaId),
        tipoVenta: form.tipoVenta,
        activo: form.activo
      }),
    onSuccess: () => {
      setForm({ nombre: "", precio: "", categoriaId: "", tipoVenta: "SIEMPRE_DISPONIBLE", activo: true });
      qc.invalidateQueries({ queryKey: ["productos"] });
    }
  });

  const updateM = useMutation({
    mutationFn: (payload: { id: number; name: string; price: number; categoryId: number; type: string; active: boolean }) =>
      posApi.actualizarProducto(payload.id, {
        nombre: payload.name,
        precio: payload.price,
        categoriaId: payload.categoryId,
        tipoVenta: payload.type,
        activo: payload.active
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["productos"] })
  });

  const deleteM = useMutation({
    mutationFn: (id: number) => posApi.eliminarProducto(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["productos"] })
  });

  const lista = useMemo(() => {
    const term = buscar.trim().toLowerCase();
    return (productsQ.data || []).filter((p) => {
      const pasaTexto =
        !term ||
        p.nombre.toLowerCase().includes(term) ||
        (p.categoriaNombre || "").toLowerCase().includes(term) ||
        String(p.precio).includes(term);
      const pasaTipo = filtroTipo === "ALL" || (p.tipoVenta || "SIEMPRE_DISPONIBLE") === filtroTipo;
      return pasaTexto && pasaTipo;
    });
  }, [productsQ.data, buscar, filtroTipo]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!form.nombre.trim() || parseCurrencyInput(form.precio) <= 0 || !form.categoriaId) return;
    createM.mutate();
  }

  function openEdit(producto: {
    id: number;
    nombre: string;
    precio: number;
    categoriaId: number;
    tipoVenta?: "MENU_DIARIO" | "SIEMPRE_DISPONIBLE";
    activo: boolean;
  }) {
    setEditForm({
      id: producto.id,
      nombre: producto.nombre,
      precio: String(Math.trunc(producto.precio)),
      categoriaId: String(producto.categoriaId),
      tipoVenta: producto.tipoVenta || "SIEMPRE_DISPONIBLE",
      activo: producto.activo
    });
    updateM.reset();
    setEditOpen(true);
  }

  const accionesPendientes = updateM.isPending || deleteM.isPending;

  function submitEdit(e: FormEvent) {
    e.preventDefault();
    if (!editForm.nombre.trim() || parseCurrencyInput(editForm.precio) <= 0 || !editForm.categoriaId) return;
    updateM.mutate(
      {
        id: editForm.id,
        name: editForm.nombre.trim(),
        price: parseCurrencyInput(editForm.precio),
        categoryId: Number(editForm.categoriaId),
        type: editForm.tipoVenta,
        active: editForm.activo
      },
      {
        onSuccess: () => {
          setEditOpen(false);
        }
      }
    );
  }

  return (
    <div className="grid gap-4">
      <h2 className="text-2xl font-semibold">Productos</h2>

      <form className="bg-pos-card rounded-2xl shadow-sm p-4 grid gap-3 md:grid-cols-[1fr_140px_160px_160px_260px] md:items-start" onSubmit={submit}>
        <div>
          <input
            className="input h-11"
            placeholder="Nombre"
            aria-label="Nombre del producto"
            aria-describedby="producto-nombre-error"
            value={form.nombre}
            onChange={(e) => setForm({ ...form, nombre: e.target.value.slice(0, 80) })}
            maxLength={80}
            required
          />
          <FieldError id="producto-nombre-error" message={getFieldError(createM.error, "nombre")} />
        </div>
        <div>
          <input
            className="input h-11"
            placeholder="Precio"
            aria-label="Precio"
            aria-describedby="producto-precio-error"
            inputMode="numeric"
            value={formatCurrencyInput(form.precio)}
            onChange={(e) => handlePriceChange(e.target.value, (precio) => setForm({ ...form, precio }))}
            required
          />
          <FieldError id="producto-precio-error" message={getFieldError(createM.error, "precio")} />
        </div>
        <div>
          <CustomSelect
            value={form.categoriaId}
            onChange={(v) => setForm({ ...form, categoriaId: v })}
            options={[{ value: "", label: categoriesQ.isLoading ? "Cargando categorías…" : "Categoría" }, ...(categoriesQ.data || []).map((c) => ({ value: String(c.id), label: c.nombre }))]}
            required
            disabled={categoriesQ.isLoading}
            className="h-11"
          />
          <FieldError id="producto-categoria-error" message={getFieldError(createM.error, "categoriaId")} />
        </div>
        <div>
          <CustomSelect
            value={form.tipoVenta}
            onChange={(v) => setForm({ ...form, tipoVenta: v })}
            options={[
              { value: "MENU_DIARIO", label: "Menú diario" },
              { value: "SIEMPRE_DISPONIBLE", label: "Siempre disponible" }
            ]}
            className="h-11"
          />
          <FieldError id="producto-tipo-error" message={getFieldError(createM.error, "tipoVenta")} />
        </div>
        <button className="btn-primary h-11 border border-pos-accent" aria-busy={createM.isPending} disabled={createM.isPending}>
          {createM.isPending ? "Guardando…" : "Crear"}
        </button>
        {(createM.isError || categoriesQ.isError) && (
          <ErrorState
            className="md:col-span-5"
            message={createM.isError ? getErrorMessageExcept(createM.error, CAMPOS_PRODUCTO) : undefined}
            error={categoriesQ.error}
          />
        )}
      </form>

      <div className="card p-4">
        <div className="grid gap-2 md:grid-cols-[1fr_260px]">
          <input
            className="input h-11"
            placeholder="Buscar por nombre, categoría o precio..."
            value={buscar}
            onChange={(e) => setBuscar(e.target.value.slice(0, 80))}
            maxLength={80}
          />
          <CustomSelect
            value={filtroTipo}
            onChange={(v) => setFiltroTipo(v as "ALL" | "MENU_DIARIO" | "SIEMPRE_DISPONIBLE")}
            options={[
              { value: "ALL", label: "Todos los tipos" },
              { value: "MENU_DIARIO", label: "Menú diario" },
              { value: "SIEMPRE_DISPONIBLE", label: "Siempre disponible" }
            ]}
            className="h-11"
          />
        </div>
      </div>

      <div className="card md:hidden p-3">
        <div className="grid gap-2">
          {lista.map((p) => (
            <div key={p.id} className="rounded-xl border border-pos-border p-3">
              <p className="font-semibold">{p.nombre}</p>
              <p className="text-sm">{money.format(p.precio)}</p>
              <p className="text-sm text-pos-muted">{p.categoriaNombre || "Sin categoría"}</p>
              <p className="text-xs">{formatTipo(p.tipoVenta)}</p>
              <div className="mt-2 flex items-center gap-4">
                <button
                  className="btn-ghost pulsable inline-flex h-8 w-8 items-center justify-center p-0"
                  title="Editar producto"
                  aria-label="Editar producto"
                  onClick={() => openEdit(p)}
                >
                  <SquarePen size={18} />
                </button>
                <button
                  className="pulsable inline-flex h-8 w-8 items-center justify-center p-0 text-pos-danger/70 hover:text-pos-danger"
                  title="Eliminar producto"
                  aria-label="Eliminar producto"
                  onClick={() => deleteM.mutate(p.id)}
                  disabled={accionesPendientes}
                >
                  <Trash2 size={18} />
                </button>
                <button
                  className={`relative h-5 w-9 rounded-full pulsable flex-shrink-0 ${p.activo ? "bg-pos-accent" : "bg-pos-muted/40"}`}
                  title={p.activo ? "Desactivar producto" : "Activar producto"}
                  aria-label={p.activo ? "Desactivar producto" : "Activar producto"}
                  onClick={() =>
                    updateM.mutate({
                      id: p.id,
                      name: p.nombre,
                      price: p.precio,
                      categoryId: p.categoriaId,
                      type: p.tipoVenta || "SIEMPRE_DISPONIBLE",
                      active: !p.activo
                    })
                  }
                  disabled={accionesPendientes}
                >
                  <span
                    className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-pos-card shadow transition-transform ${p.activo ? "translate-x-4" : "translate-x-0"}`}
                  />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="card hidden overflow-x-auto md:block">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="bg-pos-bg">
            <tr>
              <th className="pl-6 pr-4 py-3 text-left text-xs font-semibold uppercase text-pos-muted">Nombre</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Precio</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Categoría</th>
              <th className="px-4 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Tipo</th>
              <th className="pl-4 pr-6 py-3 text-center text-xs font-semibold uppercase text-pos-muted">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {lista.map((p) => (
              <tr key={p.id} className="border-t border-pos-border">
                <td className="py-4 pl-6 pr-4">{p.nombre}</td>
                <td className="py-4 px-4 text-center font-semibold">{money.format(p.precio)}</td>
                <td className="py-4 px-4 text-center">{p.categoriaNombre || "Sin categoría"}</td>
                <td className="py-4 px-4 text-center">{formatTipo(p.tipoVenta)}</td>
                <td className="py-4 pl-4 pr-6 text-center whitespace-nowrap">
                  <div className="flex items-center justify-center gap-4">
                    <button
                      className="btn-ghost pulsable inline-flex h-8 w-8 items-center justify-center p-0"
                      title="Editar producto"
                      aria-label="Editar producto"
                      onClick={() => openEdit(p)}
                    >
                      <SquarePen size={18} />
                    </button>
                    <button
                      className="pulsable inline-flex h-8 w-8 items-center justify-center p-0 text-pos-danger/70 hover:text-pos-danger"
                      title="Eliminar producto"
                      aria-label="Eliminar producto"
                      onClick={() => deleteM.mutate(p.id)}
                      disabled={accionesPendientes}
                    >
                      <Trash2 size={18} />
                    </button>
                    <button
                      className={`relative h-5 w-9 rounded-full pulsable flex-shrink-0 ${p.activo ? "bg-pos-accent" : "bg-pos-muted/40"}`}
                      title={p.activo ? "Desactivar producto" : "Activar producto"}
                      aria-label={p.activo ? "Desactivar producto" : "Activar producto"}
                      onClick={() =>
                        updateM.mutate({
                          id: p.id,
                          name: p.nombre,
                          price: p.precio,
                          categoryId: p.categoriaId,
                          type: p.tipoVenta || "SIEMPRE_DISPONIBLE",
                          active: !p.activo
                        })
                      }
                      disabled={accionesPendientes}
                    >
                      <span
                        className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-pos-card shadow transition-transform ${p.activo ? "translate-x-4" : "translate-x-0"}`}
                      />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {productsQ.isLoading && <LoadingState label="Cargando productos…" />}
      {productsQ.isError && <ErrorState error={productsQ.error} />}
      {productsQ.isSuccess && lista.length === 0 && (
        <div className="card">
          {buscar.trim() || filtroTipo !== "ALL" ? (
            <EmptyState icon={Search} message="No hay productos que coincidan con la búsqueda o el filtro." />
          ) : (
            <EmptyState icon={Package} message="Aún no hay productos. Crea el primero con el formulario de arriba." />
          )}
        </div>
      )}

      {!editOpen && (updateM.isError || deleteM.isError) && (
        <ErrorState message={getErrorMessageExcept(updateM.error || deleteM.error, [])} />
      )}

      {editOpen && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <form className="card w-full max-w-xl grid gap-3 p-5" onSubmit={submitEdit}>
            <h3 className="text-lg font-semibold">Editar producto</h3>
            <div>
              <input
                className="input"
                placeholder="Nombre"
                aria-label="Nombre del producto"
                aria-describedby="editar-producto-nombre-error"
                value={editForm.nombre}
                onChange={(e) => setEditForm({ ...editForm, nombre: e.target.value.slice(0, 80) })}
                maxLength={80}
                required
              />
              <FieldError id="editar-producto-nombre-error" message={getFieldError(updateM.error, "nombre")} />
            </div>
            <div>
              <input
                className="input"
                placeholder="Precio"
                aria-label="Precio"
                aria-describedby="editar-producto-precio-error"
                inputMode="numeric"
                value={formatCurrencyInput(editForm.precio)}
                onChange={(e) => handlePriceChange(e.target.value, (precio) => setEditForm({ ...editForm, precio }))}
                required
              />
              <FieldError id="editar-producto-precio-error" message={getFieldError(updateM.error, "precio")} />
            </div>
            <div>
              <CustomSelect
                value={editForm.categoriaId}
                onChange={(v) => setEditForm({ ...editForm, categoriaId: v })}
                options={[{ value: "", label: "Categoría" }, ...(categoriesQ.data || []).map((c) => ({ value: String(c.id), label: c.nombre }))]}
                required
                className="h-11"
              />
              <FieldError id="editar-producto-categoria-error" message={getFieldError(updateM.error, "categoriaId")} />
            </div>
            <div>
              <CustomSelect
                value={editForm.tipoVenta}
                onChange={(v) => setEditForm({ ...editForm, tipoVenta: v })}
                options={[
                  { value: "MENU_DIARIO", label: "Menú diario" },
                  { value: "SIEMPRE_DISPONIBLE", label: "Siempre disponible" }
                ]}
                className="h-11"
              />
              <FieldError id="editar-producto-tipo-error" message={getFieldError(updateM.error, "tipoVenta")} />
            </div>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={editForm.activo}
                onChange={(e) => setEditForm({ ...editForm, activo: e.target.checked })}
              />
              Producto activo
            </label>
            {updateM.isError && <ErrorState message={getErrorMessageExcept(updateM.error, CAMPOS_PRODUCTO)} />}
            <div className="mt-1 flex gap-2">
              <button type="button" className="btn-ghost flex-1" onClick={() => setEditOpen(false)}>
                Cancelar
              </button>
              <button className="btn-primary flex-1" aria-busy={updateM.isPending} disabled={updateM.isPending}>
                {updateM.isPending ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

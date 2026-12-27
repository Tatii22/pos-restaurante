import { useState } from "react";
import { ErrorState, FieldError } from "../../shared/EstadosVista";
import { useCurrencyInput } from "../../shared/hooks";
import { Interruptor } from "../../shared/Interruptor";
import { ModalBase } from "../../shared/ModalBase";
import { getErrorMessageExcept, getFieldError } from "../../shared/utils";
import type { Categoria, Producto } from "../../types";
import { ETIQUETA_TIPO, tipoDe, type DatosProducto, type TipoVentaProducto } from "./producto";

const CAMPOS = ["nombre", "precio", "categoriaId", "tipoVenta", "activo"];
const PRECIO = { maxDigits: 9, allowZero: true };

const AYUDA_TIPO: Record<TipoVentaProducto, string> = {
  SIEMPRE_DISPONIBLE: "Se puede vender todos los días, sin contar cantidades.",
  MENU_DIARIO: "La caja lo agrega cada día al abrir."
};

type Props = {
  /** Sin producto se crea uno nuevo. */
  producto?: Producto;
  categorias: Categoria[];
  guardando: boolean;
  error: unknown;
  onCancelar: () => void;
  onGuardar: (datos: DatosProducto) => void;
};

export function ModalProducto({ producto, categorias, guardando, error, onCancelar, onGuardar }: Props) {
  const [nombre, setNombre] = useState(producto?.nombre ?? "");
  const precio = useCurrencyInput(producto ? String(Math.trunc(producto.precio)) : "", PRECIO);
  const [categoriaId, setCategoriaId] = useState(producto ? String(producto.categoriaId) : "");
  const [tipoVenta, setTipoVenta] = useState<TipoVentaProducto>(producto ? tipoDe(producto) : "SIEMPRE_DISPONIBLE");
  const [contarPorciones, setContarPorciones] = useState(producto?.contarPorciones !== false);
  // Las categorías inactivas no se ofrecen, salvo la que ya tiene el producto
  const elegibles = categorias.filter((c) => c.activa || c.id === producto?.categoriaId);
  const completo = !!nombre.trim() && precio.numericValue > 0 && !!categoriaId;

  return (
    <ModalBase titulo={producto ? "Editar producto" : "Nuevo producto"} idTitulo="titulo-producto" onClose={guardando ? undefined : onCancelar}>
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!completo || guardando) return;
          onGuardar({
            nombre: nombre.trim(),
            precio: precio.numericValue,
            categoriaId: Number(categoriaId),
            tipoVenta,
            activo: producto?.activo ?? true,
            contarPorciones: tipoVenta !== "MENU_DIARIO" || contarPorciones
          });
        }}
      >
        <div>
          <label className="label" htmlFor="producto-nombre">Nombre</label>
          <input
            id="producto-nombre"
            className="input min-h-11"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={80}
            autoComplete="off"
            autoFocus
            aria-describedby="producto-nombre-error"
          />
          <FieldError id="producto-nombre-error" message={getFieldError(error, "nombre")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="producto-precio">Precio</label>
            <div className="relative">
              <span aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-pos-text/80">$</span>
              <input
                id="producto-precio"
                ref={precio.inputRef}
                className="input min-h-11 pl-7 tabular-nums"
                inputMode="numeric"
                autoComplete="off"
                value={precio.displayValue}
                onChange={precio.handleChange}
                aria-describedby="producto-precio-error"
              />
            </div>
            <FieldError id="producto-precio-error" message={getFieldError(error, "precio")} />
          </div>
          <div>
            <label className="label" htmlFor="producto-categoria">Categoría</label>
            <select
              id="producto-categoria"
              className="input min-h-11"
              value={categoriaId}
              onChange={(e) => setCategoriaId(e.target.value)}
              aria-describedby="producto-categoria-error"
            >
              <option value="" disabled>Elegir…</option>
              {elegibles.map((c) => (
                <option key={c.id} value={c.id}>{c.nombre}</option>
              ))}
            </select>
            <FieldError id="producto-categoria-error" message={getFieldError(error, "categoriaId")} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="producto-tipo">Cuándo se vende</label>
          <select
            id="producto-tipo"
            className="input min-h-11"
            value={tipoVenta}
            onChange={(e) => setTipoVenta(e.target.value as TipoVentaProducto)}
            aria-describedby="producto-tipo-ayuda producto-tipo-error"
          >
            {(Object.keys(ETIQUETA_TIPO) as TipoVentaProducto[]).map((t) => (
              <option key={t} value={t}>{ETIQUETA_TIPO[t]}</option>
            ))}
          </select>
          <p id="producto-tipo-ayuda" className="mt-1 text-xs text-pos-text/80">{AYUDA_TIPO[tipoVenta]}</p>
          <FieldError id="producto-tipo-error" message={getFieldError(error, "tipoVenta")} />
        </div>
        {tipoVenta === "MENU_DIARIO" && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-pos-bg p-3">
            <div>
              <p className="font-medium">Contar porciones</p>
              <p className="text-sm text-pos-text/80">
                {contarPorciones
                  ? "La caja indica cuántas porciones hay y se descuentan al vender."
                  : "La caja solo lo elige al abrir el día, sin cantidad. Ideal para la sopa."}
              </p>
            </div>
            <Interruptor activo={contarPorciones} etiqueta="Contar porciones" onCambiar={setContarPorciones} />
          </div>
        )}
        {!!error && <ErrorState message={getErrorMessageExcept(error, CAMPOS)} />}
        <div className="acciones-modal">
          <button type="button" className="btn-ghost min-h-11" onClick={onCancelar} disabled={guardando}>
            Cancelar
          </button>
          <button type="submit" className="btn-primary min-h-11" aria-busy={guardando} disabled={!completo || guardando}>
            {guardando ? "Guardando…" : producto ? "Guardar cambios" : "Crear producto"}
          </button>
        </div>
      </form>
    </ModalBase>
  );
}

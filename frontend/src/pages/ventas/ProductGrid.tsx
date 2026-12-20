import { Search, UtensilsCrossed } from "lucide-react";
import { EmptyState, LoadingState } from "../../shared/EstadosVista";
import { money } from "../../shared/utils";
import { cleanText, type CartItem, type ViewProduct } from "./tipos";

/** Si el inventario no trae mínimo, se avisa desde este stock. */
const STOCK_MINIMO_POR_DEFECTO = 5;

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  catalogoCargando: boolean;
  catalogoError: boolean;
  filteredProducts: ViewProduct[];
  cart: CartItem[];
  bloqueado: boolean;
  onAdd: (product: ViewProduct) => void;
};

export function ProductGrid({
  search,
  onSearchChange,
  selectedCategory,
  catalogoCargando,
  catalogoError,
  filteredProducts,
  cart,
  bloqueado,
  onAdd,
}: Props) {
  return (
    <section className="card flex min-h-0 flex-col p-3 md:p-4 lg:flex-1" aria-label="Productos">
      <div className="relative mb-3">
        <Search size={18} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-pos-muted" />
        <input
          className="input pl-10"
          placeholder="Buscar producto…"
          aria-label="Buscar producto"
          value={search}
          onChange={(e) => onSearchChange(cleanText(e.target.value, 80))}
          maxLength={80}
        />
      </div>

      <div className="min-h-0 lg:flex-1 lg:overflow-y-auto lg:pr-1">
        {catalogoCargando && <LoadingState label="Cargando productos…" rows={4} />}
        {!catalogoCargando && !catalogoError && filteredProducts.length === 0 && (
          search.trim() || selectedCategory !== "ALL" ? (
            <EmptyState icon={Search} message="No hay productos que coincidan con la búsqueda o la categoría." />
          ) : (
            <EmptyState icon={UtensilsCrossed} message="Aún no hay productos disponibles hoy. Revisa el menú del día o el catálogo." />
          )
        )}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3 xl:grid-cols-4">
          {filteredProducts.map((p) => (
            <TarjetaProducto
              key={p.id}
              producto={p}
              cantidad={cart.find((x) => x.id === p.id)?.cantidad || 0}
              bloqueado={bloqueado}
              onAdd={onAdd}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

function TarjetaProducto({
  producto: p,
  cantidad,
  bloqueado,
  onAdd,
}: {
  producto: ViewProduct;
  cantidad: number;
  bloqueado: boolean;
  onAdd: (product: ViewProduct) => void;
}) {
  // Solo los productos del menú del día traen stock
  const esMenu = typeof p.stockActual === "number";
  const stock = p.stockActual ?? 0;
  const limiteAlcanzado = esMenu && cantidad >= stock;
  const seAcaba = esMenu && stock > 0 && stock <= (p.stockMinimo ?? STOCK_MINIMO_POR_DEFECTO);
  const canAddMore = !bloqueado && !p.agotado && !limiteAlcanzado;

  return (
    <button
      type="button"
      className={`relative flex min-h-[96px] flex-col rounded-2xl border bg-pos-card p-3 text-left shadow-sm transition ${
        cantidad > 0 ? "border-pos-accent ring-1 ring-pos-accent/40" : "border-pos-border"
      } ${canAddMore ? "hover:border-pos-accent active:scale-[0.98]" : "opacity-60"}`}
      onClick={() => onAdd(p)}
      disabled={!canAddMore}
      aria-label={`${p.nombre}, ${money.format(p.precio)}${cantidad > 0 ? `, ${cantidad} en el pedido` : ""}`}
    >
      {cantidad > 0 && (
        <span className="absolute right-2 top-2 grid h-6 min-w-6 place-items-center rounded-full bg-pos-accent px-1.5 text-xs font-bold text-white tabular-nums">
          {cantidad}
        </span>
      )}
      <p className={`line-clamp-2 font-semibold leading-snug text-pos-text ${cantidad > 0 ? "pr-7" : ""}`}>{p.nombre}</p>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-2 gap-y-1 pt-2">
        <span className="font-semibold tabular-nums text-pos-forest">{money.format(p.precio)}</span>
        {esMenu && <span className="text-xs tabular-nums text-pos-muted">Stock: {stock}</span>}
      </div>
      {(p.agotado || limiteAlcanzado || seAcaba) && (
        <div className="mt-1">
          {p.agotado || stock <= 0 ? (
            <span className="badge-danger">Agotado</span>
          ) : limiteAlcanzado ? (
            <span className="badge-danger">Sin más stock</span>
          ) : (
            <span className="badge-warning">Se acaba</span>
          )}
        </div>
      )}
    </button>
  );
}

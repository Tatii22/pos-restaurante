import { Search, UtensilsCrossed } from "lucide-react";
import { EmptyState, LoadingState } from "../../shared/EstadosVista";
import { money } from "../../shared/utils";
import { categoryCardIcon, productAccent } from "./iconosCategoria";
import { cleanText, type CartItem, type ViewProduct } from "./tipos";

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
    <section className="card p-4">
      <h2 className="mb-3 text-xl font-semibold">Seleccion de Productos</h2>
      <div className="mb-3">
        <input
          className="input max-w-sm"
          placeholder="Buscar producto..."
          value={search}
          onChange={(e) => onSearchChange(cleanText(e.target.value, 80))}
          maxLength={80}
        />
      </div>

      {catalogoCargando && <LoadingState label="Cargando productos…" rows={4} />}
      {!catalogoCargando && !catalogoError && filteredProducts.length === 0 && (
        search.trim() || selectedCategory !== "ALL" ? (
          <EmptyState icon={Search} message="No hay productos que coincidan con la búsqueda o la categoría." />
        ) : (
          <EmptyState icon={UtensilsCrossed} message="Aún no hay productos disponibles hoy. Revisa el menú del día o el catálogo." />
        )
      )}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-4">
        {filteredProducts.map((p) => {
          const qty = cart.find((x) => x.id === p.id)?.cantidad || 0;
          const canAddMore = !bloqueado && !p.agotado && (typeof p.stockActual !== "number" || qty < p.stockActual);
          return (
            <button
              key={p.id}
              className={`rounded-2xl border bg-pos-card p-2 text-left shadow-sm transition ${
                qty > 0 ? "border-pos-warning/30 ring-1 ring-pos-warning/30" : "border-pos-border"
              } ${p.agotado || bloqueado ? "opacity-60" : "hover:-translate-y-0.5"}`}
              onClick={() => onAdd(p)}
              disabled={!canAddMore}
            >
              <div className={`relative h-28 rounded-xl bg-gradient-to-br ${productAccent(p.nombre)} p-3`}>
                <div className="text-xs font-semibold text-pos-muted">{p.categoria}</div>
                <div className="mt-4 text-pos-text">{categoryCardIcon(p.categoria)}</div>
                {qty > 0 && (
                  <span className="absolute right-2 top-2 rounded-full bg-pos-warning px-2 py-0.5 text-xs font-semibold text-white">
                    {qty}
                  </span>
                )}
              </div>
              <div className="px-1 pb-1 pt-2">
                <p className="truncate font-semibold">{p.nombre}</p>
                <p className="text-sm text-pos-muted">{money.format(p.precio)}</p>
                {typeof p.stockActual === "number" && (
                  <p className="mt-1 text-xs font-semibold text-pos-muted">
                    Stock: {p.stockActual}
                  </p>
                )}
                {typeof p.stockActual === "number" && p.stockActual <= 5 && (
                  <p className="mt-1 text-xs font-semibold text-pos-warning">
                    Alerta: la comida se esta acabando
                  </p>
                )}
                {typeof p.stockActual === "number" && qty >= p.stockActual && (
                  <p className="mt-1 text-xs font-semibold text-pos-danger">
                    Limite por inventario alcanzado
                  </p>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}

import { useMemo } from "react";
import { Search, UtensilsCrossed } from "lucide-react";
import { EmptyState, ErrorState } from "../../shared/EstadosVista";
import { money } from "../../shared/utils";
import { compararCategorias, estiloCategoria } from "./iconosCategoria";
import { cleanText, type CartItem, type ViewProduct } from "./tipos";

/** Si el inventario no trae mínimo, se avisa desde este stock. */
const STOCK_MINIMO_POR_DEFECTO = 5;

const GRILLA = "grid grid-cols-2 gap-2 sm:grid-cols-3 md:gap-3 xl:grid-cols-4";

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  selectedCategory: string;
  catalogoCargando: boolean;
  /** Mensaje si el catálogo no se pudo cargar y no hay productos que mostrar. */
  catalogoError: string | null;
  onReintentar: () => void;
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
  onReintentar,
  filteredProducts,
  cart,
  bloqueado,
  onAdd,
}: Props) {
  // En "Todas" cada categoría es una sección; con una elegida, el chip ya dice cuál es
  const grupos = useMemo(() => {
    const porCategoria = new Map<string, ViewProduct[]>();
    for (const p of filteredProducts) {
      const grupo = porCategoria.get(p.categoria);
      if (grupo) grupo.push(p);
      else porCategoria.set(p.categoria, [p]);
    }
    return [...porCategoria].sort(([a], [b]) => compararCategorias(a, b));
  }, [filteredProducts]);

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
        {catalogoCargando && <EsqueletoProductos />}
        {!catalogoCargando && catalogoError && (
          <div className="space-y-3">
            <ErrorState message={catalogoError} />
            <button type="button" className="btn-soft min-h-11" onClick={onReintentar}>
              Reintentar
            </button>
          </div>
        )}
        {!catalogoCargando && !catalogoError && filteredProducts.length === 0 && (
          search.trim() || selectedCategory !== "ALL" ? (
            <EmptyState icon={Search} message="No hay productos que coincidan con la búsqueda o la categoría." />
          ) : (
            <EmptyState icon={UtensilsCrossed} message="Aún no hay productos disponibles hoy. Revisa el menú del día o el catálogo." />
          )
        )}
        <div className="space-y-5">
          {grupos.map(([categoria, productos]) => (
            <section key={categoria} aria-label={categoria}>
              {selectedCategory === "ALL" && <TituloCategoria nombre={categoria} cantidad={productos.length} />}
              <div className={GRILLA}>
                {productos.map((p) => (
                  <TarjetaProducto
                    key={p.id}
                    producto={p}
                    cantidad={cart.find((x) => x.id === p.id)?.cantidad || 0}
                    bloqueado={bloqueado}
                    onAdd={onAdd}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Misma grilla y alto mínimo que las tarjetas reales, para que la carga no mueva la página. */
function EsqueletoProductos() {
  return (
    <div role="status">
      <div className={GRILLA} aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-pos-accentSoft" />
        ))}
      </div>
      <span className="sr-only">Cargando productos…</span>
    </div>
  );
}

function TituloCategoria({ nombre, cantidad }: { nombre: string; cantidad: number }) {
  const { icono: Icono, suave } = estiloCategoria(nombre);
  return (
    // En escritorio la lista tiene scroll propio: el título queda fijo arriba
    <h2 className="z-10 mb-2 flex items-center gap-2 bg-pos-card py-1 text-base font-semibold text-pos-text lg:sticky lg:top-0">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${suave}`}>
        <Icono size={18} aria-hidden="true" />
      </span>
      {nombre}
      <span className="text-sm font-normal tabular-nums text-pos-text/80">({cantidad})</span>
    </h2>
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
      className={`relative flex min-h-[96px] flex-col overflow-hidden rounded-2xl border bg-pos-card p-3 pl-4 text-left shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pos-forest ${
        cantidad > 0 ? "border-pos-accent ring-1 ring-pos-accent/40" : "border-pos-border"
      } ${canAddMore ? "hover:border-pos-accent active:scale-[0.98]" : "opacity-60"}`}
      onClick={() => onAdd(p)}
      disabled={!canAddMore}
      aria-label={`${p.nombre}, ${money.format(p.precio)}${cantidad > 0 ? `, ${cantidad} en el pedido` : ""}`}
    >
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1.5 ${estiloCategoria(p.categoria).franja}`} />
      {cantidad > 0 && (
        // key: el contador se resalta con cada unidad agregada
        <span
          key={cantidad}
          className="absolute right-2 top-2 grid h-6 min-w-6 animate-resaltar place-items-center rounded-full bg-pos-forest px-1.5 text-xs font-bold text-white tabular-nums"
        >
          {cantidad}
        </span>
      )}
      <p className={`line-clamp-2 font-semibold leading-snug text-pos-text ${cantidad > 0 ? "pr-7" : ""}`}>{p.nombre}</p>
      {/* Al pie, con el precio siempre en la última línea: así queda a la misma altura en toda la fila */}
      <div className="mt-auto pt-2">
        {(p.agotado || limiteAlcanzado || seAcaba) && (
          <div>
            {p.agotado || stock <= 0 ? (
              <span className="badge-danger">Agotado</span>
            ) : limiteAlcanzado ? (
              <span className="badge-danger">Sin más stock</span>
            ) : (
              <span className="badge-warning">Se acaba</span>
            )}
          </div>
        )}
        <div className="flex items-baseline justify-between gap-2 pt-1">
          <span className="whitespace-nowrap font-semibold tabular-nums text-pos-forest">{money.format(p.precio)}</span>
          {esMenu && <span className="whitespace-nowrap text-xs tabular-nums text-pos-text/80">Stock: {stock}</span>}
        </div>
      </div>
    </button>
  );
}

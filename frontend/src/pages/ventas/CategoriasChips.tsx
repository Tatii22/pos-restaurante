import { LayoutGrid } from "lucide-react";
import { estiloCategoria } from "./iconosCategoria";

type Props = {
  categories: string[];
  selectedCategory: string;
  onSelect: (categoria: string) => void;
};

/** Categorías como fila horizontal de chips (scroll lateral en pantallas angostas). */
export function CategoriasChips({ categories, selectedCategory, onSelect }: Props) {
  return (
    <nav aria-label="Categorías" className="-mx-1 overflow-x-auto px-1 pb-1">
      <div className="flex w-max gap-2">
        {categories.map((c) => {
          const selected = c === selectedCategory;
          const { icono: Icono, texto } = estiloCategoria(c);
          return (
            <button
              key={c}
              type="button"
              aria-pressed={selected}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-sm font-medium transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pos-forest ${
                selected
                  ? "border-pos-forest bg-pos-accentSoft text-pos-forest"
                  : "border-pos-border bg-pos-card text-pos-text hover:bg-pos-bg"
              }`}
              onClick={() => onSelect(c)}
            >
              {c === "ALL" ? <LayoutGrid size={18} aria-hidden="true" /> : <Icono size={18} className={texto} aria-hidden="true" />}
              {c === "ALL" ? "Todas" : c}
            </button>
          );
        })}
      </div>
    </nav>
  );
}

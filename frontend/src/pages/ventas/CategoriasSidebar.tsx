import { LayoutGrid } from "lucide-react";
import { categoryIcon } from "./iconosCategoria";

type Props = {
  categories: string[];
  selectedCategory: string;
  onSelect: (categoria: string) => void;
};

export function CategoriasSidebar({ categories, selectedCategory, onSelect }: Props) {
  return (
    <aside className="card p-3">
      <p className="mb-2 text-xs uppercase tracking-wide text-pos-muted">Categorias</p>
      <div className="grid max-h-[70vh] gap-2 overflow-y-auto pr-1">
        {categories.map((c) => {
          const selected = c === selectedCategory;
          return (
            <button
              key={c}
              className={`flex w-full min-w-0 items-center gap-2 rounded-xl border px-2 py-2 text-left text-sm ${
                selected ? "border-pos-warning/30 bg-pos-warningSoft text-pos-warning" : "border-pos-border hover:bg-pos-bg"
              }`}
              onClick={() => onSelect(c)}
            >
              {c === "ALL" ? <LayoutGrid size={18} /> : categoryIcon(c)}
              <span className="truncate">{c === "ALL" ? "Todas" : c}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

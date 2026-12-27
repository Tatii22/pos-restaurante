import { CakeSlice, CirclePlus, Coffee, CupSoda, EggFried, LayoutGrid, Soup, Utensils, type LucideIcon } from "lucide-react";
import { normalizarTexto } from "../../shared/utils";

export type EstiloCategoria = {
  icono: LucideIcon;
  /** Color del ícono suelto (chips). */
  texto: string;
  /** Fondo suave + color del ícono (título de sección). */
  suave: string;
  /** Franja lateral de la tarjeta. */
  franja: string;
  /** Posición en la pantalla: primero lo que más se vende. */
  orden: number;
};

const ALMUERZO = { texto: "text-categoria-almuerzo", suave: "bg-categoria-almuerzoSoft text-categoria-almuerzo", franja: "bg-categoria-almuerzo" };
const BEBIDA = { texto: "text-categoria-bebida", suave: "bg-categoria-bebidaSoft text-categoria-bebida", franja: "bg-categoria-bebida" };
const POSTRE = { texto: "text-categoria-postre", suave: "bg-categoria-postreSoft text-categoria-postre", franja: "bg-categoria-postre" };
const ADICIONAL = {
  texto: "text-categoria-adicional",
  suave: "bg-categoria-adicionalSoft text-categoria-adicional",
  franja: "bg-categoria-adicional",
};
const OTRA = { texto: "text-categoria-otra", suave: "bg-categoria-otraSoft text-categoria-otra", franja: "bg-categoria-otra" };

/** Se busca en el nombre de la categoría (sin tildes); gana la primera que coincida. */
const TIPOS: Array<[RegExp, EstiloCategoria]> = [
  [/cafe|coffee/, { ...BEBIDA, icono: Coffee, orden: 3 }],
  [/bebida|beverage|jugo|gaseosa/, { ...BEBIDA, icono: CupSoda, orden: 3 }],
  [/postre|dulce|helado|torta|\bpan|baker/, { ...POSTRE, icono: CakeSlice, orden: 4 }],
  [/sopa|caldo/, { ...ALMUERZO, icono: Soup, orden: 2 }],
  [/almuerzo|plato|comida|food/, { ...ALMUERZO, icono: Utensils, orden: 1 }],
  [/desayuno|breakfast/, { ...ALMUERZO, icono: EggFried, orden: 2.5 }],
  [/adicional|extra|entrada|appetizer/, { ...ADICIONAL, icono: CirclePlus, orden: 5 }],
];

const SIN_TIPO: EstiloCategoria = { ...OTRA, icono: LayoutGrid, orden: 6 };

/** Ícono, color y orden de una categoría según su nombre. */
export function estiloCategoria(nombre: string): EstiloCategoria {
  const clave = normalizarTexto(nombre);
  return TIPOS.find(([patron]) => patron.test(clave))?.[1] ?? SIN_TIPO;
}

/** Almuerzos, sopas, desayunos, bebidas, postres, adicionales y el resto; a igual tipo, alfabético. */
export function compararCategorias(a: string, b: string): number {
  return estiloCategoria(a).orden - estiloCategoria(b).orden || a.localeCompare(b, "es");
}

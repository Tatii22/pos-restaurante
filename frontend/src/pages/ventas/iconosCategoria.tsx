import { CakeSlice, Coffee, CupSoda, LayoutGrid } from "lucide-react";

function ForkKnifeIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} fill="currentColor" className={className} viewBox="0 0 16 16">
      <path d="M13 .5c0-.276-.226-.506-.498-.465-1.703.257-2.94 2.012-3 8.462a.5.5 0 0 0 .498.5c.56.01 1 .13 1 1.003v5.5a.5.5 0 0 0 .5.5h1a.5.5 0 0 0 .5-.5zM4.25 0a.25.25 0 0 1 .25.25v5.122a.128.128 0 0 0 .256.006l.233-5.14A.25.25 0 0 1 5.24 0h.522a.25.25 0 0 1 .25.238l.233 5.14a.128.128 0 0 0 .256-.006V.25A.25.25 0 0 1 6.75 0h.29a.5.5 0 0 1 .498.458l.423 5.07a1.69 1.69 0 0 1-1.059 1.711l-.053.022a.92.92 0 0 0-.58.884L6.47 15a.971.971 0 1 1-1.942 0l.202-6.855a.92.92 0 0 0-.58-.884l-.053-.022a1.69 1.69 0 0 1-1.059-1.712L3.462.458A.5.5 0 0 1 3.96 0z" />
    </svg>
  );
}

function PatchPlusIcon({ size = 16, className = "" }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} fill="currentColor" className={className} viewBox="0 0 16 16">
      <path
        fillRule="evenodd"
        d="M8 5.5a.5.5 0 0 1 .5.5v1.5H10a.5.5 0 0 1 0 1H8.5V10a.5.5 0 0 1-1 0V8.5H6a.5.5 0 0 1 0-1h1.5V6a.5.5 0 0 1 .5-.5"
      />
      <path d="m10.273 2.513-.921-.944.715-.698.622.637.89-.011a2.89 2.89 0 0 1 2.924 2.924l-.01.89.636.622a2.89 2.89 0 0 1 0 4.134l-.637.622.011.89a2.89 2.89 0 0 1-2.924 2.924l-.89-.01-.622.636a2.89 2.89 0 0 1-4.134 0l-.622-.637-.89.011a2.89 2.89 0 0 1-2.924-2.924l.01-.89-.636-.622a2.89 2.89 0 0 1 0-4.134l.637-.622-.011-.89a2.89 2.89 0 0 1 2.924-2.924l.89.01.622-.636a2.89 2.89 0 0 1 4.134 0l-.715.698a1.89 1.89 0 0 0-2.704 0l-.92.944-1.32-.016a1.89 1.89 0 0 0-1.911 1.912l.016 1.318-.944.921a1.89 1.89 0 0 0 0 2.704l.944.92-.016 1.32a1.89 1.89 0 0 0 1.912 1.911l1.318-.016.921.944a1.89 1.89 0 0 0 2.704 0l.92-.944 1.32.016a1.89 1.89 0 0 0 1.911-1.912l-.016-1.318.944-.921a1.89 1.89 0 0 0 0-2.704l-.944-.92.016-1.32a1.89 1.89 0 0 0-1.912-1.911z" />
    </svg>
  );
}

/** Ícono pequeño de la categoría para la barra lateral. */
export function categoryIcon(name: string) {
  const key = name.toLowerCase();
  if (key.includes("coffee") || key.includes("cafe")) return <Coffee size={18} />;
  if (key.includes("beverage") || key.includes("bebida")) return <CupSoda size={18} />;
  if (key.includes("food") || key.includes("plato") || key.includes("almuerzo") || key.includes("comida")) return <ForkKnifeIcon />;
  if (key.includes("adicional") || key.includes("extra")) return <PatchPlusIcon />;
  if (key.includes("appetizer") || key.includes("entrada")) return <PatchPlusIcon />;
  if (key.includes("baker") || key.includes("pan") || key.includes("bakery")) return <CakeSlice size={18} />;
  return <LayoutGrid size={18} />;
}

/** Degradado de fondo de la tarjeta según el nombre del producto. */
export function productAccent(name: string): string {
  const n = name.toLowerCase();
  if (n.includes("cafe") || n.includes("coffee")) return "from-pos-warningSoft to-pos-card";
  if (n.includes("pizza") || n.includes("burger") || n.includes("hamb")) return "from-pos-dangerSoft to-pos-warningSoft";
  if (n.includes("jugo") || n.includes("soda") || n.includes("gaseosa")) return "from-pos-infoSoft to-pos-card";
  return "from-pos-bg to-pos-card";
}

/** Ícono grande de la categoría para la tarjeta de producto. */
export function categoryCardIcon(name: string): JSX.Element {
  const key = name.toLowerCase();
  if (key.includes("coffee") || key.includes("cafe")) return <Coffee size={34} />;
  if (key.includes("beverage") || key.includes("bebida")) return <CupSoda size={34} />;
  if (key.includes("food") || key.includes("plato") || key.includes("almuerzo") || key.includes("comida")) return <ForkKnifeIcon size={34} className="leading-none" />;
  if (key.includes("adicional") || key.includes("extra")) return <PatchPlusIcon size={34} className="leading-none" />;
  if (key.includes("appetizer") || key.includes("entrada")) return <PatchPlusIcon size={34} className="leading-none" />;
  if (key.includes("baker") || key.includes("pan") || key.includes("bakery")) return <CakeSlice size={34} />;
  return <ForkKnifeIcon size={34} className="leading-none" />;
}

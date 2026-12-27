import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        pos: {
          bg: "#F4F7F5",
          card: "#FFFFFF",
          border: "#D8EDE4",
          text: "#2E2E2E",
          muted: "#8E918F",
          accent: "#3EB489",
          accentSoft: "#D8EDE4",
          forest: "#2A7B5E",
          mint: "#3EB489",
          danger: "#DC2626",
          dangerSoft: "#FDECEC",
          warning: "#D97706",
          warningSoft: "#FEF3E2",
          info: "#2563EB",
          infoSoft: "#E8F0FE"
        },
        // Tipo de producto en Ventas (no indican estado: para eso están los pos-*)
        categoria: {
          almuerzo: "#2A7B5E",
          almuerzoSoft: "#D8EDE4",
          bebida: "#0369A1",
          bebidaSoft: "#E0F2FE",
          postre: "#9D174D",
          postreSoft: "#FCE7F3",
          adicional: "#5B21B6",
          adicionalSoft: "#EDE9FE",
          otra: "#475569",
          otraSoft: "#E2E8F0"
        }
      },
      boxShadow: {
        pos: "0 10px 24px rgba(16, 24, 40, 0.08)"
      },
      // Movimiento: duraciones y curvas en index.css (:root). Solo transform y opacity.
      keyframes: {
        aparecer: { from: { opacity: "0" } },
        desvanecer: { to: { opacity: "0" } },
        entrar: { from: { opacity: "0", transform: "translateY(8px)" } },
        salir: { to: { opacity: "0", transform: "translateY(-8px)" } },
        subir: { from: { transform: "translateY(100%)" } },
        bajar: { to: { transform: "translateY(100%)" } },
        resaltar: { from: { transform: "scale(1.35)" } }
      },
      animation: {
        aparecer: "aparecer var(--dur-fast) var(--ease-standard) backwards",
        desvanecer: "desvanecer var(--dur-base) var(--ease-exit) forwards",
        entrar: "entrar var(--dur-base) var(--ease-standard) backwards",
        salir: "salir var(--dur-base) var(--ease-exit) forwards",
        subir: "subir var(--dur-base) var(--ease-standard) backwards",
        bajar: "bajar var(--dur-base) var(--ease-exit) forwards",
        resaltar: "resaltar var(--dur-base) var(--ease-standard)"
      }
    }
  },
  plugins: []
} satisfies Config;

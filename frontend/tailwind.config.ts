import type { Config } from "tailwindcss";

export default {
  // En pantallas táctiles el hover se queda "pegado" tras tocar: solo aplica con mouse
  future: { hoverOnlyWhenSupported: true },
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
          forestDark: "#226650",
          accentMedium: "#C2E2D5",
          dangerDark: "#B91C1C",
          warningDark: "#92400E",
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
        resaltar: { from: { transform: "scale(1.35)" } },
        // Botón ocupado: una línea cruza la base y sube hasta llenarlo; si tarda más, late
        llenar: { from: { transform: "scale(0, 0.12)" }, "35%": { transform: "scale(1, 0.12)" } },
        latir: { to: { opacity: "0.6" } },
        // Despedida al cerrar turno
        brotar: { from: { opacity: "0", transform: "scale(0.4)" }, "70%": { opacity: "1", transform: "scale(1.08)" } },
        onda: { from: { opacity: "1", transform: "scale(0.8)" }, to: { opacity: "0", transform: "scale(2)" } },
        trazar: { from: { strokeDashoffset: "1" }, to: { strokeDashoffset: "0" } },
        agotar: { to: { transform: "scaleX(0)" } }
      },
      animation: {
        aparecer: "aparecer var(--dur-fast) var(--ease-standard) backwards",
        desvanecer: "desvanecer var(--dur-base) var(--ease-exit) forwards",
        entrar: "entrar var(--dur-base) var(--ease-standard) backwards",
        salir: "salir var(--dur-base) var(--ease-exit) forwards",
        subir: "subir var(--dur-base) var(--ease-standard) backwards",
        bajar: "bajar var(--dur-base) var(--ease-exit) forwards",
        resaltar: "resaltar var(--dur-base) var(--ease-standard)",
        llenar: "llenar 400ms var(--ease-standard) backwards, latir 700ms ease-in-out 600ms infinite alternate",
        brotar: "brotar 500ms var(--ease-standard) backwards",
        onda: "onda 1200ms var(--ease-standard) both",
        trazar: "trazar 350ms var(--ease-standard) 350ms both",
        agotar: "agotar 8s linear forwards"
      }
    }
  },
  plugins: []
} satisfies Config;

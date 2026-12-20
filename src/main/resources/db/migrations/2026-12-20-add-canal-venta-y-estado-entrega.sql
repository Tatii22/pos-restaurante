-- ====================================================================
-- Migration: 2026-12-20-add-canal-venta-y-estado-entrega.sql
-- Purpose: rol MESERO. Cada venta guarda por qué canal entró (CAJA o MESERO)
--          y, si es de mesero, si la caja ya confirmó el dinero
--          (efectivo entregado / transferencia verificada).
-- ====================================================================

ALTER TABLE ventas
    ADD COLUMN canal_venta VARCHAR(20) NULL,
    ADD COLUMN estado_entrega_caja VARCHAR(20) NULL;

-- Todas las ventas anteriores entraron por la caja (o por DOMI, que también cuenta como CAJA)
UPDATE ventas SET canal_venta = 'CAJA' WHERE canal_venta IS NULL;

ALTER TABLE ventas MODIFY COLUMN canal_venta VARCHAR(20) NOT NULL;

-- Pendientes de confirmar por turno (resumen de meseros y bloqueo de cierre)
CREATE INDEX idx_ventas_turno_canal_entrega
    ON ventas (turno_id, canal_venta, estado_entrega_caja);

-- Rol nuevo (el arranque también lo crea si falta)
INSERT INTO roles (nombre)
SELECT 'MESERO' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE nombre = 'MESERO');

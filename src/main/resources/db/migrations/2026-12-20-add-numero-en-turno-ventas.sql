-- ====================================================================
-- Migration: 2026-12-20-add-numero-en-turno-ventas.sql
-- Purpose: número de pedido por turno (1, 2, 3…) guardado en cada venta.
--          Es el número que ven la caja, el historial, los domicilios,
--          el mesero y la comanda. Antes el historial lo calculaba en el
--          navegador y el mesero veía el id interno.
-- Nota: si el backend local ya arrancó con ddl-auto: update, la columna
--       ya existe: omite el ALTER TABLE y ejecuta solo el UPDATE y el índice.
-- ====================================================================

ALTER TABLE ventas ADD COLUMN numero_en_turno INT NULL;

-- Ventas existentes: consecutivo por turno en orden de registro (como el historial)
UPDATE ventas v
JOIN (
    SELECT id, ROW_NUMBER() OVER (PARTITION BY turno_id ORDER BY fecha, id) AS numero
    FROM ventas
    WHERE turno_id IS NOT NULL
) n ON n.id = v.id
SET v.numero_en_turno = n.numero
WHERE v.numero_en_turno IS NULL;

CREATE UNIQUE INDEX uk_ventas_turno_numero ON ventas (turno_id, numero_en_turno);

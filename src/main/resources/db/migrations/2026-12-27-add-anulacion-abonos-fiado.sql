-- ====================================================================
-- Migration: 2026-12-27-add-anulacion-abonos-fiado.sql
-- Purpose: permitir anular abonos de fiado. Un abono con fecha_anulacion no
--          cuenta en reportes. venta_id marca el abono inicial de una venta
--          fiada, que se anula junto con la venta.
-- ====================================================================

ALTER TABLE abonos_fiado
    ADD COLUMN venta_id BIGINT NULL,
    ADD COLUMN fecha_anulacion DATETIME(6) NULL,
    ADD COLUMN motivo_anulacion VARCHAR(255) NULL,
    ADD CONSTRAINT fk_abonos_fiado_venta FOREIGN KEY (venta_id) REFERENCES ventas (id);

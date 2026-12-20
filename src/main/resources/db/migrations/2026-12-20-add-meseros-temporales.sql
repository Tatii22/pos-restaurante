-- ====================================================================
-- Migration: 2026-12-20-add-meseros-temporales.sql
-- Purpose: meseros temporales creados por la caja durante el turno.
--          Entran con nombre + PIN de 4 dígitos (hasheado en password) y
--          se desactivan al cerrar el turno.
-- Requiere: 2026-12-20-add-canal-venta-y-estado-entrega.sql
-- ====================================================================

ALTER TABLE usuarios
    ADD COLUMN temporal BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN nombre_visible VARCHAR(60) NULL,
    ADD COLUMN turno_id BIGINT NULL,
    ADD COLUMN intentos_fallidos INT NOT NULL DEFAULT 0,
    ADD COLUMN bloqueado_hasta DATETIME(6) NULL;

ALTER TABLE usuarios
    ADD CONSTRAINT fk_usuarios_turno FOREIGN KEY (turno_id) REFERENCES turnos_caja (id);

CREATE INDEX idx_usuarios_turno_temporal_activo
    ON usuarios (turno_id, temporal, activo);

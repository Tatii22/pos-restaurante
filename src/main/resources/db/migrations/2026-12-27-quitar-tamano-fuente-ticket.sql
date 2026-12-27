-- ====================================================================
-- Migration: 2026-12-27-quitar-tamano-fuente-ticket.sql
-- Purpose: Configuración (ADMIN) no guardaba: la columna tamano_fuente_ticket
--          quedó en admin_configuracion (NOT NULL y sin valor por defecto)
--          después de que el código dejó de usarla (commit a95cff6). Cada
--          guardado fallaba con "Field 'tamano_fuente_ticket' doesn't have a
--          default value" (500 en PUT /configuracion).
--          Se elimina solo si existe, así se puede correr en cualquier base.
-- ====================================================================

SET @existe := (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = DATABASE()
     AND table_name = 'admin_configuracion'
     AND column_name = 'tamano_fuente_ticket'
);
SET @sql := IF(@existe > 0,
  'ALTER TABLE admin_configuracion DROP COLUMN tamano_fuente_ticket',
  'SELECT ''tamano_fuente_ticket ya no existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

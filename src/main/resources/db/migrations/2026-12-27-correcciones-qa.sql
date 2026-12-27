-- ====================================================================
-- Migration: 2026-12-27-correcciones-qa.sql
-- Purpose: Columnas que necesitan las correcciones de la auditoría QA.
--   * ventas / abonos_fiado.clave_idempotencia: reintentar un pedido o un abono
--     no lo registra dos veces.
--   * venta_detalles.inventario_id: anular devuelve las porciones al mismo
--     inventario del que salieron (y no a otro turno ni a un plato sin conteo).
--   * usuarios.token_version: cambiar la contraseña o el PIN cierra las sesiones.
--
-- Solo agrega columnas; se puede repetir y correr en una base donde Hibernate ya
-- las haya creado (ddl-auto: update). Ejecutar ANTES de desplegar la versión nueva,
-- de preferencia con el turno cerrado.
-- ====================================================================

SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'ventas' AND column_name = 'clave_idempotencia') = 0,
  'ALTER TABLE ventas ADD COLUMN clave_idempotencia VARCHAR(64) NULL',
  'SELECT ''ventas.clave_idempotencia ya existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'ventas' AND index_name = 'uk_ventas_clave_idempotencia') = 0,
  'ALTER TABLE ventas ADD CONSTRAINT uk_ventas_clave_idempotencia UNIQUE (clave_idempotencia)',
  'SELECT ''uk_ventas_clave_idempotencia ya existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'abonos_fiado' AND column_name = 'clave_idempotencia') = 0,
  'ALTER TABLE abonos_fiado ADD COLUMN clave_idempotencia VARCHAR(64) NULL',
  'SELECT ''abonos_fiado.clave_idempotencia ya existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'abonos_fiado' AND index_name = 'uk_abonos_clave_idempotencia') = 0,
  'ALTER TABLE abonos_fiado ADD CONSTRAINT uk_abonos_clave_idempotencia UNIQUE (clave_idempotencia)',
  'SELECT ''uk_abonos_clave_idempotencia ya existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'venta_detalles' AND column_name = 'inventario_id') = 0,
  'ALTER TABLE venta_detalles ADD COLUMN inventario_id BIGINT NULL',
  'SELECT ''venta_detalles.inventario_id ya existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'usuarios' AND column_name = 'token_version') = 0,
  'ALTER TABLE usuarios ADD COLUMN token_version INT NOT NULL DEFAULT 0',
  'SELECT ''usuarios.token_version ya existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Si hay un turno abierto, sus ventas anteriores a este cambio apuntan al menú de ese
-- turno (el más reciente) para que al anularlas se devuelvan las porciones.
UPDATE venta_detalles d
  JOIN ventas v ON v.id = d.venta_id
  JOIN turnos_caja t ON t.id = v.turno_id AND t.estado = 'ABIERTO'
  JOIN productos p ON p.id = d.producto_id AND p.tipo_venta = 'MENU_DIARIO' AND p.contar_porciones = b'1'
  JOIN inventarios_diarios i ON i.producto_id = p.id
  JOIN (SELECT MAX(fecha) AS fecha FROM menus_diarios WHERE activo = b'1') ultimo ON ultimo.fecha = i.fecha
   SET d.inventario_id = i.id
 WHERE d.inventario_id IS NULL
   AND v.estado IN ('DESPACHADA', 'EN_PROCESO');

-- Opcional: desde esta versión el reverso de una venta o un abono anulado lleva la
-- fecha de la operación original. Los reversos viejos conservan la del día en que se
-- anularon; para que los reportes de días pasados también cuadren (cambia cifras
-- históricas, hacer backup antes), quitar el comentario:
-- UPDATE movimientos_financieros m JOIN ventas v ON v.id = m.venta_id
--    SET m.fecha = v.fecha WHERE m.tipo = 'ANULACION_VENTA';
-- UPDATE movimientos_financieros m JOIN abonos_fiado a ON a.id = m.abono_fiado_id
--    SET m.fecha = a.fecha WHERE m.tipo = 'ABONO_FIADO' AND a.fecha_anulacion IS NOT NULL;

-- =====================================================================
-- MIGRACIÓN: Renombrar "deudores" → "clientes"
-- Fecha: 2026-05-25 (reescrita el 2026-12-27: la versión anterior usaba
--        DROP INDEX / FOREIGN KEY IF EXISTS, que MySQL 8 no acepta, y quedaba
--        a medias porque en MySQL cada ALTER confirma por su cuenta)
-- Motor: MySQL 8+ (InnoDB)
--
-- Solo para bases creadas antes de esa fecha (con tabla "deudores"). Una base
-- nueva se crea con db/schema/schema-base.sql y no necesita este script.
-- Conserva los datos y las relaciones con ventas y abonos_fiado. Cada paso
-- comprueba si hace falta: si algo lo interrumpe, se vuelve a ejecutar completo.
--
-- ANTES DE EJECUTAR: haz backup completo de la base de datos.
-- =====================================================================

SET @sql := IF((SELECT COUNT(*) FROM information_schema.tables
                 WHERE table_schema = DATABASE() AND table_name = 'deudores') = 1,
  'RENAME TABLE deudores TO clientes',
  'SELECT ''deudores ya no existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Índice único del teléfono con el nombre nuevo
SET @sql := IF((SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'clientes' AND index_name = 'uk_deudor_telefono') > 0,
  'ALTER TABLE clientes DROP INDEX uk_deudor_telefono',
  'SELECT ''sin uk_deudor_telefono'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.statistics
                 WHERE table_schema = DATABASE() AND table_name = 'clientes' AND index_name = 'uk_cliente_telefono') = 0,
  'ALTER TABLE clientes ADD UNIQUE KEY uk_cliente_telefono (telefono)',
  'SELECT ''uk_cliente_telefono ya existe'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ventas: deudor_id -> cliente_id (el nombre real de la FK se busca solo)
SET @fk := (SELECT constraint_name FROM information_schema.key_column_usage
             WHERE table_schema = DATABASE() AND table_name = 'ventas'
               AND column_name = 'deudor_id' AND referenced_table_name IS NOT NULL LIMIT 1);
SET @sql := IF(@fk IS NULL, 'SELECT ''ventas sin FK de deudor_id'' AS nada_que_hacer',
  CONCAT('ALTER TABLE ventas DROP FOREIGN KEY `', @fk, '`'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'ventas' AND column_name = 'deudor_id') = 1,
  'ALTER TABLE ventas CHANGE COLUMN deudor_id cliente_id BIGINT NULL, ADD CONSTRAINT fk_ventas_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE RESTRICT ON UPDATE CASCADE',
  'SELECT ''ventas ya usa cliente_id'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- abonos_fiado: deudor_id -> cliente_id (el nombre real de la FK se busca solo)
SET @fk := (SELECT constraint_name FROM information_schema.key_column_usage
             WHERE table_schema = DATABASE() AND table_name = 'abonos_fiado'
               AND column_name = 'deudor_id' AND referenced_table_name IS NOT NULL LIMIT 1);
SET @sql := IF(@fk IS NULL, 'SELECT ''abonos_fiado sin FK de deudor_id'' AS nada_que_hacer',
  CONCAT('ALTER TABLE abonos_fiado DROP FOREIGN KEY `', @fk, '`'));
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @sql := IF((SELECT COUNT(*) FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'abonos_fiado' AND column_name = 'deudor_id') = 1,
  'ALTER TABLE abonos_fiado CHANGE COLUMN deudor_id cliente_id BIGINT NOT NULL, ADD CONSTRAINT fk_abonos_cliente FOREIGN KEY (cliente_id) REFERENCES clientes (id) ON DELETE RESTRICT ON UPDATE CASCADE',
  'SELECT ''abonos_fiado ya usa cliente_id'' AS nada_que_hacer');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Verificación (los totales deben ser iguales a los de antes):
-- SELECT COUNT(*) FROM clientes;
-- SELECT COUNT(*) FROM ventas WHERE cliente_id IS NOT NULL;
-- SELECT COUNT(*) FROM abonos_fiado;

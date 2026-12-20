-- ====================================================================
-- Migration: 2026-12-20-forma-pago-mixto.sql
-- Purpose: FormaPago.MIXTO (efectivo y transferencia > 0 en el mismo pago).
--          Si la columna quedó como ENUM de MySQL (ddl-auto update), se
--          pasa a VARCHAR para aceptar el valor nuevo. En VARCHAR no cambia nada.
-- ====================================================================

ALTER TABLE ventas MODIFY COLUMN forma_pago VARCHAR(20) NOT NULL;
ALTER TABLE abonos_fiado MODIFY COLUMN forma_pago VARCHAR(20) NOT NULL;

-- Ventas mixtas ya registradas (guardadas antes como EFECTIVO o TRANSFERENCIA)
UPDATE ventas v
JOIN venta_pago_detalle p ON p.venta_id = v.id
SET v.forma_pago = 'MIXTO'
WHERE v.forma_pago IN ('EFECTIVO', 'TRANSFERENCIA')
  AND p.pago_efectivo > 0
  AND p.pago_transferencia > 0;

UPDATE abonos_fiado
SET forma_pago = 'MIXTO'
WHERE monto_efectivo > 0 AND monto_transferencia > 0;

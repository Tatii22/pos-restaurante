-- ====================================================================
-- Migration: 2026-12-27-menu-dia-sin-porciones.sql
-- Purpose: Platos del menú del día que no cuentan porciones (p. ej. sopas).
--          La caja los elige al abrir el día sin indicar cantidad; se venden
--          sin límite y no descuentan inventario. Por defecto todo producto
--          sigue contando porciones, así que nada cambia hasta que el ADMIN
--          lo apague en Productos.
-- ====================================================================

ALTER TABLE productos
  ADD COLUMN contar_porciones BIT(1) NOT NULL DEFAULT b'1';

-- Opcional, según el catálogo de cada negocio: pasar las sopas al menú del día
-- sin conteo de porciones (también se puede hacer desde Productos).
-- UPDATE productos p JOIN categorias c ON c.id = p.categoria_id
--    SET p.tipo_venta = 'MENU_DIARIO', p.contar_porciones = b'0'
--  WHERE c.nombre = 'Sopas';

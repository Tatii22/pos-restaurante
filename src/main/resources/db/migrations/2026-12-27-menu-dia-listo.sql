-- ====================================================================
-- Migration: 2026-12-27-menu-dia-listo.sql
-- Purpose: El armado del menú del día sobrevive a una recarga. menus_diarios.listo
--          queda en false al abrir cada turno y pasa a true con "Empezar a vender";
--          mientras sea false la caja vuelve al armado aunque ya tenga platos.
--          Los menús existentes quedan en true para no bloquear el turno en curso.
-- ====================================================================

ALTER TABLE menus_diarios
  ADD COLUMN listo BIT(1) NOT NULL DEFAULT b'1';

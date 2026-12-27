-- ====================================================================
-- Esquema base de MentaPOS (MySQL 8+) para instalar desde cero.
-- Es el que generan las entidades a 2026-12-27: ya incluye todos los scripts de
-- db/migrations hasta esa fecha; en una base nueva solo se ejecutan los posteriores.
--
-- Uso (base vacía):
--   CREATE DATABASE restaurante_db CHARACTER SET utf8mb4;
--   mysql -u <usuario> -p restaurante_db < schema-base.sql
-- Luego arrancar con ddl-auto: validate. Los roles, categorías y tipos de gasto los
-- crea la aplicación al iniciar; el primer admin, con APP_BOOTSTRAP_DEFAULT_ADMIN_*
-- (ver README).
--
-- NO ejecutar sobre una base con datos (falla en la primera tabla que ya exista).
-- Al agregar una migración, actualizar también este archivo.
-- ====================================================================

SET FOREIGN_KEY_CHECKS = 0;

CREATE TABLE `abonos_fiado` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `clave_idempotencia` varchar(64) DEFAULT NULL,
  `fecha` datetime(6) NOT NULL,
  `fecha_anulacion` datetime(6) DEFAULT NULL,
  `forma_pago` enum('EFECTIVO','FIADO','MIXTO','TRANSFERENCIA') NOT NULL,
  `monto` decimal(12,2) NOT NULL,
  `monto_efectivo` decimal(12,2) NOT NULL,
  `monto_transferencia` decimal(12,2) NOT NULL,
  `motivo_anulacion` varchar(255) DEFAULT NULL,
  `observacion` varchar(255) DEFAULT NULL,
  `cliente_id` bigint NOT NULL,
  `turno_id` bigint DEFAULT NULL,
  `usuario_id` bigint NOT NULL,
  `venta_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_abonos_clave_idempotencia` (`clave_idempotencia`),
  KEY `FKo5u0ek9l254emgw8r83x0uex9` (`cliente_id`),
  KEY `FKbma491x97ydqr3pomod11qfee` (`turno_id`),
  KEY `FKkyeh4e05l82d536ivdbm1e9jd` (`usuario_id`),
  KEY `FKohr5ll6pdtgrcfdank0wgjk3l` (`venta_id`),
  CONSTRAINT `FKbma491x97ydqr3pomod11qfee` FOREIGN KEY (`turno_id`) REFERENCES `turnos_caja` (`id`),
  CONSTRAINT `FKkyeh4e05l82d536ivdbm1e9jd` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `FKo5u0ek9l254emgw8r83x0uex9` FOREIGN KEY (`cliente_id`) REFERENCES `clientes` (`id`),
  CONSTRAINT `FKohr5ll6pdtgrcfdank0wgjk3l` FOREIGN KEY (`venta_id`) REFERENCES `ventas` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `admin_configuracion` (
  `id` int NOT NULL,
  `negocio_nombre` varchar(80) NOT NULL,
  `negocio_nit` varchar(30) NOT NULL,
  `negocio_telefono` varchar(20) NOT NULL,
  `negocio_direccion` varchar(120) NOT NULL,
  `ticket_encabezado` varchar(100) NOT NULL,
  `ticket_pie` varchar(100) NOT NULL,
  `imprimir_factura_auto` tinyint(1) NOT NULL,
  `imprimir_cocina_auto` tinyint(1) NOT NULL,
  `updated_at` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `audit_changes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `field_name` varchar(120) NOT NULL,
  `new_value` varchar(1000) DEFAULT NULL,
  `old_value` varchar(1000) DEFAULT NULL,
  `event_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKpvjlaxk7124njh3wy7463hd63` (`event_id`),
  CONSTRAINT `FKpvjlaxk7124njh3wy7463hd63` FOREIGN KEY (`event_id`) REFERENCES `audit_events` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `audit_events` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `actor_role` varchar(40) DEFAULT NULL,
  `actor_username` varchar(80) DEFAULT NULL,
  `entity_id` varchar(80) NOT NULL,
  `entity_type` varchar(80) NOT NULL,
  `event_type` varchar(80) NOT NULL,
  `occurred_at` datetime(6) NOT NULL,
  `reason` varchar(255) DEFAULT NULL,
  `actor_id` bigint DEFAULT NULL,
  `turno_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_audit_entity` (`entity_type`,`entity_id`),
  KEY `idx_audit_occurred` (`occurred_at`),
  KEY `idx_audit_type` (`event_type`),
  KEY `FK7s199yjwbqu477pb01b3dpg6j` (`actor_id`),
  KEY `FKgbt891f8f3jrr6ddyiptjwjx9` (`turno_id`),
  CONSTRAINT `FK7s199yjwbqu477pb01b3dpg6j` FOREIGN KEY (`actor_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `FKgbt891f8f3jrr6ddyiptjwjx9` FOREIGN KEY (`turno_id`) REFERENCES `turnos_caja` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `categorias` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activa` bit(1) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  `nombre` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKqcog8b7hps1hioi9onqwjdt6y` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `clientes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activo` bit(1) NOT NULL,
  `direccion_predeterminada` varchar(255) DEFAULT NULL,
  `fecha_actualizacion` datetime(6) NOT NULL,
  `fecha_creacion` datetime(6) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `notas` varchar(255) DEFAULT NULL,
  `telefono` varchar(20) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cliente_telefono` (`telefono`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `gastos_admin` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `descripcion` varchar(150) NOT NULL,
  `fecha` date NOT NULL,
  `monto` decimal(12,2) NOT NULL,
  `monto_efectivo` decimal(12,2) DEFAULT NULL,
  `monto_transferencia` decimal(12,2) DEFAULT NULL,
  `tipo_gasto_id` bigint NOT NULL,
  `usuario_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKe16pcl0752e7i9cy6v8apag3b` (`tipo_gasto_id`),
  KEY `FKbmvl6ad5nwts4079suk3cyg96` (`usuario_id`),
  CONSTRAINT `FKbmvl6ad5nwts4079suk3cyg96` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `FKe16pcl0752e7i9cy6v8apag3b` FOREIGN KEY (`tipo_gasto_id`) REFERENCES `tipos_gasto` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `gastos_caja` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `descripcion` varchar(255) NOT NULL,
  `fecha` datetime(6) NOT NULL,
  `monto` decimal(12,2) NOT NULL,
  `monto_efectivo` decimal(12,2) DEFAULT NULL,
  `monto_transferencia` decimal(12,2) DEFAULT NULL,
  `tipo_gasto_id` bigint NOT NULL,
  `turno_id` bigint NOT NULL,
  `usuario_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKhe0uipv1bb41y1gf5dsxy6m6h` (`tipo_gasto_id`),
  KEY `FKl8kjb1s0smunev7ob2aer8oen` (`turno_id`),
  KEY `FK7f4d6t61ohtatl87dn4xhkgt8` (`usuario_id`),
  CONSTRAINT `FK7f4d6t61ohtatl87dn4xhkgt8` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`),
  CONSTRAINT `FKhe0uipv1bb41y1gf5dsxy6m6h` FOREIGN KEY (`tipo_gasto_id`) REFERENCES `tipos_gasto` (`id`),
  CONSTRAINT `FKl8kjb1s0smunev7ob2aer8oen` FOREIGN KEY (`turno_id`) REFERENCES `turnos_caja` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `inventarios_diarios` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `agotado` bit(1) NOT NULL,
  `fecha` date NOT NULL,
  `stock_actual` int NOT NULL,
  `stock_inicial` int NOT NULL,
  `stock_minimo` int NOT NULL,
  `version` bigint DEFAULT NULL,
  `menu_diario_id` bigint NOT NULL,
  `producto_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKq1k1i3yw98jt7vejiav4mhmqe` (`producto_id`,`fecha`),
  KEY `FKlbpxojktrk9cn4u0a1pnd1qlh` (`menu_diario_id`),
  CONSTRAINT `FKhomly6d8a46st3r90m7xv2bab` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`),
  CONSTRAINT `FKlbpxojktrk9cn4u0a1pnd1qlh` FOREIGN KEY (`menu_diario_id`) REFERENCES `menus_diarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `menus_diarios` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activo` bit(1) NOT NULL,
  `fecha` date NOT NULL,
  `listo` bit(1) NOT NULL DEFAULT b'1',
  `usuario_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKa3kh8mxd7snof5xxlhn394bgv` (`fecha`),
  KEY `FKlg4x2c5q1gjj62hbx84cab5xv` (`usuario_id`),
  CONSTRAINT `FKlg4x2c5q1gjj62hbx84cab5xv` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `movimientos_financieros` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `descripcion` varchar(255) DEFAULT NULL,
  `direccion` int NOT NULL,
  `fecha` datetime(6) NOT NULL,
  `medio` enum('CARTERA','EFECTIVO','TRANSFERENCIA') NOT NULL,
  `monto` decimal(12,2) NOT NULL,
  `tipo` enum('ABONO_CON_VENTA_FIADA','ABONO_FIADO','AJUSTE_INVENTARIO','ANULACION_VENTA','CANCELACION_VENTA','ELIMINACION_GASTO_ADMIN','ELIMINACION_GASTO_CAJA','GASTO_ADMIN','GASTO_CAJA','VENTA_CONTADO','VENTA_FIADA') NOT NULL,
  `abono_fiado_id` bigint DEFAULT NULL,
  `gasto_admin_id` bigint DEFAULT NULL,
  `gasto_caja_id` bigint DEFAULT NULL,
  `turno_id` bigint DEFAULT NULL,
  `usuario_id` bigint DEFAULT NULL,
  `venta_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_mov_fin_fecha` (`fecha`),
  KEY `idx_mov_fin_turno` (`turno_id`),
  KEY `idx_mov_fin_venta` (`venta_id`),
  KEY `idx_mov_fin_tipo_medio` (`tipo`,`medio`),
  KEY `FKaepa1hh12ml43snrqlb8dgmoi` (`abono_fiado_id`),
  KEY `FKqy9tmqd3knoebh1b4pqvdtqwp` (`usuario_id`),
  CONSTRAINT `FKaepa1hh12ml43snrqlb8dgmoi` FOREIGN KEY (`abono_fiado_id`) REFERENCES `abonos_fiado` (`id`),
  CONSTRAINT `FKckq9bxphc75dhjuxvtj1vwykw` FOREIGN KEY (`turno_id`) REFERENCES `turnos_caja` (`id`),
  CONSTRAINT `FKf3hx4c6mnrb99svxk43rr9vss` FOREIGN KEY (`venta_id`) REFERENCES `ventas` (`id`),
  CONSTRAINT `FKqy9tmqd3knoebh1b4pqvdtqwp` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `productos` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activo` bit(1) NOT NULL,
  `contar_porciones` bit(1) NOT NULL DEFAULT b'1',
  `descripcion` varchar(255) DEFAULT NULL,
  `nombre` varchar(150) NOT NULL,
  `precio` decimal(10,2) NOT NULL,
  `tipo_venta` enum('MENU_DIARIO','SIEMPRE_DISPONIBLE') NOT NULL,
  `categoria_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FK2fwq10nwymfv7fumctxt9vpgb` (`categoria_id`),
  CONSTRAINT `FK2fwq10nwymfv7fumctxt9vpgb` FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `roles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKldv0v52e0udsh2h1rs0r0gw1n` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `tipos_gasto` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `nombre` varchar(50) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKm55vx4six2iqvb9d8c2g02cgd` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `turnos_caja` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `diferencia_efectivo` decimal(12,2) DEFAULT NULL,
  `diferencia_total` decimal(12,2) DEFAULT NULL,
  `diferencia_transferencias` decimal(12,2) DEFAULT NULL,
  `efectivo_contado` decimal(12,2) DEFAULT NULL,
  `esperado` decimal(12,2) DEFAULT NULL,
  `estado` enum('ABIERTO','CERRADO') NOT NULL,
  `faltante` decimal(12,2) DEFAULT NULL,
  `fecha_apertura` datetime(6) NOT NULL,
  `fecha_cierre` datetime(6) DEFAULT NULL,
  `monto_final` decimal(12,2) DEFAULT NULL,
  `monto_inicial` decimal(12,2) NOT NULL,
  `numero_turno` int NOT NULL,
  `observacion_cierre` varchar(500) DEFAULT NULL,
  `total_gastos` decimal(12,2) NOT NULL,
  `total_ventas` decimal(12,2) NOT NULL,
  `total_verificado` decimal(12,2) DEFAULT NULL,
  `transferencias_verificadas` decimal(12,2) DEFAULT NULL,
  `version` bigint DEFAULT NULL,
  `usuario_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKqs4fj5mv51aspjm83ge4rkaey` (`usuario_id`),
  CONSTRAINT `FKqs4fj5mv51aspjm83ge4rkaey` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `usuarios` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `activo` bit(1) NOT NULL,
  `bloqueado_hasta` datetime(6) DEFAULT NULL,
  `intentos_fallidos` int NOT NULL,
  `nombre_visible` varchar(60) DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `temporal` bit(1) NOT NULL,
  `token_version` int NOT NULL DEFAULT '0',
  `username` varchar(100) NOT NULL,
  `rol_id` bigint NOT NULL,
  `turno_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `UKm2dvbwfge291euvmk6vkkocao` (`username`),
  KEY `FKqf5elo4jcq7qrt83oi0qmenjo` (`rol_id`),
  KEY `FKs70bxsaxqix7lhueupr5n2wb4` (`turno_id`),
  CONSTRAINT `FKqf5elo4jcq7qrt83oi0qmenjo` FOREIGN KEY (`rol_id`) REFERENCES `roles` (`id`),
  CONSTRAINT `FKs70bxsaxqix7lhueupr5n2wb4` FOREIGN KEY (`turno_id`) REFERENCES `turnos_caja` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `venta_detalles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `cantidad` int NOT NULL,
  `inventario_id` bigint DEFAULT NULL,
  `observacion` varchar(255) DEFAULT NULL,
  `precio_unitario` decimal(12,2) NOT NULL,
  `subtotal` decimal(12,2) NOT NULL,
  `producto_id` bigint NOT NULL,
  `venta_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FKe1gvs8gted01cefvq4310ir99` (`producto_id`),
  KEY `FK6oe5rpuq8yx6emqvsfb50nipb` (`venta_id`),
  CONSTRAINT `FK6oe5rpuq8yx6emqvsfb50nipb` FOREIGN KEY (`venta_id`) REFERENCES `ventas` (`id`),
  CONSTRAINT `FKe1gvs8gted01cefvq4310ir99` FOREIGN KEY (`producto_id`) REFERENCES `productos` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `venta_pago_detalle` (
  `venta_id` bigint NOT NULL,
  `cambio_efectivo` decimal(12,2) NOT NULL,
  `pago_efectivo` decimal(12,2) NOT NULL,
  `pago_transferencia` decimal(12,2) NOT NULL,
  `recibido_efectivo` decimal(12,2) NOT NULL,
  `recibido_transferencia` decimal(12,2) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  PRIMARY KEY (`venta_id`),
  CONSTRAINT `fk_venta_pago_detalle_venta` FOREIGN KEY (`venta_id`) REFERENCES `ventas` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `ventas` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `canal_venta` enum('CAJA','MESERO') NOT NULL,
  `clave_idempotencia` varchar(64) DEFAULT NULL,
  `cliente_nombre` varchar(100) DEFAULT NULL,
  `condicion_pago` enum('CONTADO','FIADO') NOT NULL,
  `descuento_porcentaje` decimal(5,2) DEFAULT NULL,
  `descuento_valor` decimal(10,2) DEFAULT NULL,
  `direccion` varchar(255) DEFAULT NULL,
  `estado` enum('ANULADA','CANCELADA','DESPACHADA','EN_PROCESO') NOT NULL,
  `estado_entrega_caja` enum('ENTREGADO','PENDIENTE') DEFAULT NULL,
  `fecha` datetime(6) DEFAULT NULL,
  `fecha_anulacion` datetime(6) DEFAULT NULL,
  `forma_pago` enum('EFECTIVO','FIADO','MIXTO','TRANSFERENCIA') NOT NULL,
  `motivo_anulacion` varchar(255) DEFAULT NULL,
  `numero_en_turno` int DEFAULT NULL,
  `para_llevar` bit(1) NOT NULL,
  `saldo_pendiente` decimal(12,2) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `tipo_venta` enum('DOMICILIO','LOCAL') NOT NULL,
  `total` decimal(12,2) NOT NULL,
  `valor_domicilio` decimal(10,2) DEFAULT NULL,
  `version` bigint DEFAULT NULL,
  `cliente_id` bigint DEFAULT NULL,
  `turno_id` bigint NOT NULL,
  `usuario_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_ventas_turno_numero` (`turno_id`,`numero_en_turno`),
  UNIQUE KEY `uk_ventas_clave_idempotencia` (`clave_idempotencia`),
  KEY `FK4dgjhccl2uuo8swmxlxb4ipb5` (`cliente_id`),
  KEY `FKco9r9xjcdqtgd4nvnnolsr6ei` (`usuario_id`),
  CONSTRAINT `FK1mlwd4ub8myryvsavolt6lwqy` FOREIGN KEY (`turno_id`) REFERENCES `turnos_caja` (`id`),
  CONSTRAINT `FK4dgjhccl2uuo8swmxlxb4ipb5` FOREIGN KEY (`cliente_id`) REFERENCES `clientes` (`id`),
  CONSTRAINT `FKco9r9xjcdqtgd4nvnnolsr6ei` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;


SET FOREIGN_KEY_CHECKS = 1;

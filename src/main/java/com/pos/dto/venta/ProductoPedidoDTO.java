package com.pos.dto.venta;

/** Un producto de un pedido, para reconocerlo en una lista. */
public record ProductoPedidoDTO(String nombre, Integer cantidad, String observacion) {
}

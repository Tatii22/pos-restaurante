package com.pos.integration;

import com.pos.entity.EstadoVenta;
import com.pos.entity.MovimientoFinanciero;
import com.pos.entity.TipoVentaProducto;
import com.pos.entity.Venta;
import com.pos.repository.AbonoFiadoRepository;
import com.pos.repository.ClienteRepository;
import com.pos.repository.InventarioDiarioRepository;
import com.pos.repository.MovimientoFinancieroRepository;
import com.pos.repository.VentaRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.ResultActions;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** El dinero, las porciones y los reportes quedan bien al repetir, anular, eliminar o cancelar. */
class IntegridadDineroIntegrationTest extends EscenarioPos {

    @Autowired private VentaRepository ventaRepository;
    @Autowired private AbonoFiadoRepository abonoFiadoRepository;
    @Autowired private ClienteRepository clienteRepository;
    @Autowired private InventarioDiarioRepository inventarioRepository;
    @Autowired private MovimientoFinancieroRepository movimientoRepository;

    // ─── Reintentos ─────────────────────────────────────────────────

    @Test
    void repetirElPedidoConLaMismaClaveNoLoRegistraDosVeces() throws Exception {
        String pedido = venta(gaseosa, 1, "\"pagoEfectivo\": 10000");
        long primera = id(enviar(post(API + "/ventas").header("Idempotency-Key", "k-1"), caja, pedido));
        long repetida = id(enviar(post(API + "/ventas").header("Idempotency-Key", "k-1"), caja, pedido));

        assertThat(repetida).isEqualTo(primera);
        assertThat(esperadoEnCaja()).isEqualByComparingTo("110000");
        assertThat(turnoGuardado().getTotalVentas()).isEqualByComparingTo("10000");

        // Con otros datos no se confunde con la anterior: avisa
        enviar(post(API + "/ventas").header("Idempotency-Key", "k-1"), caja, venta(gaseosa, 2, "\"pagoEfectivo\": 20000"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("ya quedó registrado")));
        // Otra clave es otro pedido
        assertThat(id(enviar(post(API + "/ventas").header("Idempotency-Key", "k-2"), caja, pedido))).isNotEqualTo(primera);
    }

    @Test
    void repetirElAbonoConLaMismaClaveNoLoRegistraDosVeces() throws Exception {
        long cliente = clienteConDeuda(10);
        String abono = "{ \"clienteId\": %d, \"montoEfectivo\": 30000, \"montoTransferencia\": 0 }".formatted(cliente);
        long primero = id(enviar(post(API + "/fiados/abonos").header("Idempotency-Key", "a-1"), caja, abono));
        assertThat(id(enviar(post(API + "/fiados/abonos").header("Idempotency-Key", "a-1"), caja, abono))).isEqualTo(primero);

        ver("/fiados/clientes/" + cliente, caja).andExpect(jsonPath("$.deudaTotal").value(70000));
        assertThat(esperadoEnCaja()).isEqualByComparingTo("130000");
    }

    @Test
    void unAbonoMayorQueLaDeudaSoloCobraLaDeudaYElRestoEsCambio() throws Exception {
        long cliente = clienteConDeuda(10);
        String abono = "{ \"clienteId\": %d, \"montoEfectivo\": 60000, \"montoTransferencia\": 0 }".formatted(cliente);
        crear("/fiados/abonos", caja, abono).andExpect(status().isOk());
        crear("/fiados/abonos", caja, abono).andExpect(status().isOk())
                .andExpect(jsonPath("$.monto").value(40000))
                .andExpect(jsonPath("$.montoEfectivo").value(40000))
                .andExpect(jsonPath("$.cambioEfectivo").value(20000));
        assertThat(esperadoEnCaja()).isEqualByComparingTo("200000");
    }

    // ─── Turno cerrado ──────────────────────────────────────────────

    @Test
    void unaVentaDeContadoDeUnTurnoCerradoNoSeAnula() throws Exception {
        long venta = vender();
        cerrarTurno(new BigDecimal("110000"), "");

        crear("/ventas/" + venta + "/anular", caja, "{ \"motivo\": \"x\" }").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Esta venta es de un turno cerrado: ya no se puede anular"));

        assertThat(ventaRepository.findById(venta).orElseThrow().getEstado()).isEqualTo(EstadoVenta.DESPACHADA);
        assertThat(turnoGuardado().getEsperado()).isEqualByComparingTo("110000");
    }

    @Test
    void cerrarConUnaObservacionLargaFunciona() throws Exception {
        cerrarTurno(BigDecimal.ZERO, "falta plata ".repeat(30).trim());
        assertThat(turnoGuardado().getObservacionCierre()).hasSizeGreaterThan(255);
    }

    // ─── Gastos ─────────────────────────────────────────────────────

    @Test
    void elAdminEliminaUnGastoDelTurnoAbierto() throws Exception {
        long gasto = gastar(5000);
        assertThat(esperadoEnCaja()).isEqualByComparingTo("95000");

        borrar("/gastos-caja/" + gasto, admin).andExpect(status().isNoContent());

        assertThat(esperadoEnCaja()).isEqualByComparingTo("100000");
        assertThat(turnoGuardado().getTotalGastos()).isEqualByComparingTo("0");
        borrar("/gastos-caja/" + gasto, admin).andExpect(status().is4xxClientError());
    }

    @Test
    void eliminarUnGastoDeUnTurnoCerradoActualizaSuArqueo() throws Exception {
        long gasto = gastar(5000);
        cerrarTurno(new BigDecimal("95000"), "");

        borrar("/gastos-caja/" + gasto, admin).andExpect(status().isNoContent());

        assertThat(turnoGuardado().getEsperado()).isEqualByComparingTo("100000");
        assertThat(turnoGuardado().getDiferenciaTotal()).isEqualByComparingTo("-5000");
        ver("/reportes/turnos/" + turno.getId(), admin)
                .andExpect(jsonPath("$.cajaFisicaEsperada").value(100000));
    }

    @Test
    void unGastoAdministrativoCuentaElDiaDeSuFechaYSePuedeEliminar() throws Exception {
        LocalDate fecha = LocalDate.now().minusDays(45);
        long gasto = id(crear("/gastos-admin", admin, """
                { "fecha": "%s", "descripcion": "Arriendo", "montoEfectivo": 0, "montoTransferencia": 1500000, "tipoGastoId": %d }
                """.formatted(fecha, tipoGastoId)));

        rentabilidad(fecha).andExpect(jsonPath("$.totalGastos").value(1500000)).andExpect(jsonPath("$.gastos", hasSize(1)));
        rentabilidad(LocalDate.now()).andExpect(jsonPath("$.totalGastos").value(0));

        borrar("/gastos-admin/" + gasto, admin).andExpect(status().isNoContent());
        rentabilidad(fecha).andExpect(jsonPath("$.totalGastos").value(0)).andExpect(jsonPath("$.gastos", hasSize(0)));
    }

    // ─── Domicilio fiado con abono ──────────────────────────────────

    @Test
    void despacharUnDomicilioFiadoConservaElAbono() throws Exception {
        long venta = domicilioFiado("3001110001", 10000);
        crear("/ventas/" + venta + "/despachar", caja, "{ \"pagoEfectivo\": 0, \"pagoTransferencia\": 0 }")
                .andExpect(status().isOk()).andExpect(jsonPath("$.saldoPendiente").value(15000));

        assertThat(esperadoEnCaja()).isEqualByComparingTo("110000");
        assertThat(movimientos(venta).stream().filter(m -> "VENTA_FIADA".equals(m.getTipo().name()))).hasSize(1);
    }

    @Test
    void cancelarUnDomicilioFiadoDevuelveElAbono() throws Exception {
        long venta = domicilioFiado("3001110002", 10000);
        assertThat(esperadoEnCaja()).isEqualByComparingTo("110000");

        crear("/ventas/" + venta + "/cancelar", caja, null).andExpect(status().isOk());

        assertThat(esperadoEnCaja()).isEqualByComparingTo("100000");
        assertThat(turnoGuardado().getTotalVentas()).isEqualByComparingTo("0");
        assertThat(abonoFiadoRepository.findAll()).allSatisfy(a -> assertThat(a.getFechaAnulacion()).isNotNull());
    }

    @Test
    void cambiarElValorDelDomicilioFiadoActualizaLaDeuda() throws Exception {
        long venta = domicilioFiado("3001110003", 0);
        cambiar("/ventas/" + venta + "/valor-domicilio", domi, "{ \"valorDomicilio\": 9000 }").andExpect(status().isOk())
                .andExpect(jsonPath("$.total").value(29000)).andExpect(jsonPath("$.saldoPendiente").value(29000));
    }

    // ─── Total y forma de pago ──────────────────────────────────────

    @Test
    void elDescuentoSeRedondeaAPesosYSeCobraExactoPorTransferencia() throws Exception {
        long venta = id(crear("/ventas", caja, venta(impar, 1, "\"descuentoPorcentaje\": 33, \"pagoTransferencia\": 7001"))
                .andExpect(jsonPath("$.total").value(7001)).andExpect(jsonPath("$.descuentoValor").value(3449))
                .andExpect(jsonPath("$.formaPago").value("TRANSFERENCIA")));
        assertThat(ventaRepository.findById(venta).orElseThrow().getTotal()).isEqualByComparingTo("7001");
    }

    @Test
    void laFormaDePagoGuardadaEsLaDelDineroAplicado() throws Exception {
        long venta = id(crear("/ventas", caja, venta(gaseosa, 1, "\"pagoEfectivo\": 5000, \"pagoTransferencia\": 10000")));
        assertThat(ventaRepository.findById(venta).orElseThrow().getFormaPago().name()).isEqualTo("TRANSFERENCIA");

        crear("/ventas", caja, venta(gaseosa, 1, "\"pagoEfectivo\": 10000").replace("\"EFECTIVO\"", "\"FIADO\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Para dejar la venta a crédito, regístrala como fiada"));
    }

    // ─── Clientes y productos ───────────────────────────────────────

    @Test
    void unDomicilioNoCambiaElNombreDeUnClienteExistente() throws Exception {
        long cliente = clienteConDeuda(1);
        long venta = id(crear("/ventas", domi, """
                { "tipoVenta": "DOMICILIO", "formaPago": "EFECTIVO", "clienteNombre": "Otro Nombre", "telefono": "3009998877",
                  "direccion": "Calle 1 # 2-3", "valorDomicilio": 5000, "detalles": [ { "productoId": %d, "cantidad": 1 } ] }
                """.formatted(gaseosa)));

        assertThat(clienteRepository.findById(cliente).orElseThrow().getNombre()).isEqualTo("Ana Gomez");
        ver("/ventas/" + venta, caja).andExpect(jsonPath("$.clienteNombre").value("Otro Nombre"));
    }

    @Test
    void noSeVendenProductosInactivos() throws Exception {
        productoRepository.findById(gaseosa).orElseThrow().setActivo(false);
        em.flush();
        crear("/ventas", caja, venta(gaseosa, 1, "\"pagoEfectivo\": 10000")).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("ya no está disponible")));
        assertThat(turnoGuardado().getTotalVentas()).isEqualByComparingTo("0");
    }

    // ─── Porciones ──────────────────────────────────────────────────

    @Test
    void anularDevuelveLasPorcionesAunqueLaVentaSeaDeDespuesDeMedianoche() throws Exception {
        Long plato = platoEnMenu(6);
        Venta venta = ventaRepository.findById(venderPlato(plato, 1)).orElseThrow();
        assertThat(stock(plato)).isEqualTo(5);
        venta.setFecha(venta.getFecha().plusDays(1));

        anular(venta.getId()).andExpect(status().isOk());
        assertThat(stock(plato)).isEqualTo(6);
    }

    @Test
    void anularDevuelveLasPorcionesAunqueElPlatoYaNoSeCuente() throws Exception {
        Long plato = platoEnMenu(10);
        long venta = venderPlato(plato, 3);
        productoRepository.findById(plato).orElseThrow().setContarPorciones(false);

        anular(venta).andExpect(status().isOk());
        assertThat(stock(plato)).isEqualTo(10);
    }

    @Test
    void anularFuncionaAunqueElPlatoYaNoEsteEnElMenu() throws Exception {
        Long plato = platoEnMenu(4);
        long venta = venderPlato(plato, 1);
        inventarioRepository.deleteAll(inventarioRepository.findAll().stream()
                .filter(i -> i.getProducto().getId().equals(plato)).toList());
        em.flush();

        anular(venta).andExpect(status().isOk());
        assertThat(esperadoEnCaja()).isEqualByComparingTo("100000");
    }

    // ─── Reportes ───────────────────────────────────────────────────

    @Test
    void anularUnaVentaDeOtroDiaDejaEseDiaEnCero() throws Exception {
        long id = vender();
        LocalDate dia = LocalDate.now().minusDays(5);
        Venta venta = ventaRepository.findById(id).orElseThrow();
        venta.setFecha(dia.atTime(12, 0));
        movimientos(id).forEach(m -> m.setFecha(dia.atTime(12, 0)));
        em.flush();
        rentabilidad(dia).andExpect(jsonPath("$.recaudoReal").value(10000));

        anular(id).andExpect(status().isOk());

        rentabilidad(dia).andExpect(jsonPath("$.recaudoReal").value(0)).andExpect(jsonPath("$.totalVentasComerciales").value(0));
        rentabilidad(LocalDate.now()).andExpect(jsonPath("$.recaudoReal").value(0));
    }

    @Test
    void elReporteDeVentasIncluyeLosGastos() throws Exception {
        vender();
        gastar(4000);
        ver("/reportes/ventas?fechaInicio=%1$s&fechaFin=%1$s".formatted(LocalDate.now()), admin)
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalGastos").value(4000));
    }

    // ─── Apoyo ──────────────────────────────────────────────────────

    private ResultActions rentabilidad(LocalDate dia) throws Exception {
        em.clear();
        return ver("/reportes/rentabilidad?fechaInicio=%1$s&fechaFin=%1$s".formatted(dia), admin).andExpect(status().isOk());
    }

    private ResultActions anular(long venta) throws Exception {
        return crear("/ventas/" + venta + "/anular", caja, "{ \"motivo\": \"x\" }");
    }

    private List<MovimientoFinanciero> movimientos(long venta) {
        return movimientoRepository.findAll().stream()
                .filter(m -> m.getVenta() != null && m.getVenta().getId().equals(venta)).toList();
    }

    /** Ana Gomez queda debiendo {@code gaseosas} × $10.000. */
    private long clienteConDeuda(int gaseosas) throws Exception {
        var r = crear("/ventas", caja, venta(gaseosa, gaseosas,
                "\"fiado\": true, \"clienteNombre\": \"Ana Gomez\", \"telefono\": \"3009998877\", \"pagoEfectivo\": 0"));
        return ((Number) leer(r.andExpect(status().isOk()), "$.clienteId")).longValue();
    }

    /** Dos gaseosas + $5.000 de domicilio = $25.000. */
    private long domicilioFiado(String telefono, int abono) throws Exception {
        return id(crear("/ventas", domi, """
                { "tipoVenta": "DOMICILIO", "formaPago": "EFECTIVO", "fiado": true, "clienteNombre": "Luis", "telefono": "%s",
                  "direccion": "Calle 1 # 2-3", "valorDomicilio": 5000, "pagoEfectivo": %d,
                  "detalles": [ { "productoId": %d, "cantidad": 2 } ] }
                """.formatted(telefono, abono, gaseosa)));
    }

    private Long platoEnMenu(int porciones) throws Exception {
        Long plato = crearProducto("Plato", "15000", TipoVentaProducto.MENU_DIARIO).getId();
        crear("/menu-diario/armar", caja, "{ \"platos\": [ { \"productoId\": %d, \"porciones\": %d } ] }".formatted(plato, porciones))
                .andExpect(status().isOk());
        return plato;
    }

    private long venderPlato(Long plato, int cantidad) throws Exception {
        return id(crear("/ventas", caja, venta(plato, cantidad, "\"pagoEfectivo\": " + 15000 * cantidad)));
    }

    private int stock(Long plato) {
        em.flush();
        em.clear();
        return inventarioRepository.findAll().stream()
                .filter(i -> i.getProducto().getId().equals(plato)).findFirst().orElseThrow().getStockActual();
    }
}

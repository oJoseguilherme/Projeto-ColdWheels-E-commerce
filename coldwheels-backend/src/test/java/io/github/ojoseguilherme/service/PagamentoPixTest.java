package io.github.ojoseguilherme.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.github.ojoseguilherme.model.ValoresCheckout;
import io.github.ojoseguilherme.exception.BusinessValidationException;
import io.github.ojoseguilherme.model.Pedido;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

import static org.junit.jupiter.api.Assertions.*;

class PagamentoPixTest {
    private final PagamentoPix pix = new PagamentoPix();
    private final ObjectMapper json = new ObjectMapper();

    @Test
    void somenteCobrancaCorrespondenteEAprovadaAlteraPedido() throws Exception {
        var pedido = new Pedido();
        pedido.setNumeroPedido("CW-teste");
        pedido.setStatus("PENDENTE");
        pedido.setPixId(123L);
        pedido.definirEntrega(null, ValoresCheckout.calcular(new BigDecimal("50.00"), "expresso", "COLD10"));

        assertEquals("codigo", pix.aplicar(pedido, dados("pending", "64.99", "CW-teste")).qrCode());
        assertEquals("PENDENTE", pedido.getStatus());
        assertThrows(BusinessValidationException.class, () -> pix.aplicar(pedido, dados("approved", "0.01", "CW-teste")));
        assertThrows(BusinessValidationException.class, () -> pix.aplicar(pedido, dados("approved", "64.99", "CW-outro")));
        assertEquals("PENDENTE", pedido.getStatus());
        var confirmado = pix.aplicar(pedido, dados("approved", "64.99", "CW-teste"));
        assertNull(confirmado.qrCode());
        assertEquals("PAGO", confirmado.statusPedido());
        assertThrows(BusinessValidationException.class, () -> pix.validarCancelamento(pedido));
    }

    @Test
    void recusaEncerraPedidoPendente() throws Exception {
        pix.estoquePedido = new EstoquePedido();
        var pedido = new Pedido();
        pedido.setNumeroPedido("CW-teste");
        pedido.setStatus("PENDENTE");
        pedido.definirEntrega(null, ValoresCheckout.calcular(new BigDecimal("50.00"), "expresso", "COLD10"));
        assertEquals("CANCELADO", pix.aplicar(pedido, dados("rejected", "64.99", "CW-teste")).statusPedido());
    }

    @Test
    void webhookExigeAssinaturaParaOIdERequisicao() throws Exception {
        pix.segredo = Optional.of("segredo-ficticio");
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec("segredo-ficticio".getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        String manifesto = "id:123;request-id:abcd;ts:1700000000;";
        String assinatura = "ts=1700000000,v1=" + HexFormat.of().formatHex(mac.doFinal(manifesto.getBytes(StandardCharsets.UTF_8)));
        assertTrue(pix.assinaturaValida(123, "abcd", assinatura));
        assertFalse(pix.assinaturaValida(124, "abcd", assinatura));
        assertFalse(pix.assinaturaValida(123, "efgh", assinatura));
        assertFalse(pix.assinaturaValida(123, "abcd", "ts=xx,v1="));
    }

    @Test
    void cpfPrecisaDosDigitosVerificadores() {
        assertTrue(PagamentoPix.cpfValido("52998224725"));
        assertFalse(PagamentoPix.cpfValido("52998224726"));
        assertFalse(PagamentoPix.cpfValido("11111111111"));
    }

    private JsonNode dados(String status, String valor, String referencia) throws Exception {
        return json.readTree("""
                {"id":123,"status":"%s","external_reference":"%s","payment_method_id":"pix",
                "currency_id":"BRL","transaction_amount":%s,
                "point_of_interaction":{"transaction_data":{"qr_code":"codigo","qr_code_base64":"cG5n"}}}
                """.formatted(status, referencia, valor));
    }
}

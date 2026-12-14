package io.github.ojoseguilherme.service;

import com.fasterxml.jackson.databind.JsonNode;
import io.github.ojoseguilherme.exception.BusinessValidationException;
import io.github.ojoseguilherme.exception.ResourceNotFoundException;
import io.github.ojoseguilherme.model.PerfilUsuario;
import io.github.ojoseguilherme.model.Pedido;
import io.github.ojoseguilherme.repository.PedidoRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.persistence.LockModeType;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.ForbiddenException;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Map;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.time.format.DateTimeFormatter;
import java.util.Optional;

@ApplicationScoped
public class PagamentoPix {
    private static final DateTimeFormatter HORARIO_PIX = DateTimeFormatter
            .ofPattern("yyyy-MM-dd'T'HH:mm:ss.SSSXXX").withZone(ZoneId.of("America/Sao_Paulo"));
    @Inject PedidoRepository pedidos;
    @Inject MercadoPagoClient provedor;
    @Inject EstoquePedido estoquePedido;
    @ConfigProperty(name = "coldwheels.pix.webhook-secret") Optional<String> segredo;
    @ConfigProperty(name = "coldwheels.pix.webhook-url") Optional<String> webhookUrl;

    public record Cobranca(String status, String statusPedido, String qrCode, String qrCodeBase64) {}

    public boolean ativo() { return provedor.ativo(); }

    @Transactional
    public void registrarTentativa(Long id, String subject) {
        Pedido pedido = dono(id, subject);
        if (!pedido.isPixReal()) throw new BusinessValidationException("Este pedido não foi registrado com Pix online.");
        if ("PENDENTE".equals(pedido.getStatus()) && !pedido.isPixSolicitado()) {
            if (!ativo()) throw new BusinessValidationException("O Pix está indisponível no momento.");
            pedido.setPixCpf(cpfValidoDoCliente(pedido, subject));
            pedido.marcarPixSolicitado(Instant.now().plus(60, ChronoUnit.MINUTES));
        }
    }

    public void validarCancelamento(Pedido pedido) {
        if (!"PENDENTE".equals(pedido.getStatus())) {
            throw new BusinessValidationException("Este Pix precisa de estorno antes do cancelamento.");
        }
        if (!pedido.isPixSolicitado()) {
            pedido.setPixCpf(null);
            return;
        }
        if (pedido.getPixId() == null) {
            throw new BusinessValidationException("Retome a emissão do Pix para consultar o estado da cobrança antes de cancelar.");
        }
        var dados = provedor.consultar(pedido.getPixId());
        conferir(pedido, dados);
        String status = dados.path("status").asText();
        if (!"cancelled".equals(status) && !"rejected".equals(status)) {
            throw new BusinessValidationException("Aguarde o vencimento do Pix ou verifique se o pedido já foi pago.");
        }
    }

    @Transactional
    public Cobranca emitir(Long id, String subject) {
        Pedido pedido = dono(id, subject);
        if (!pedido.isPixReal()) throw new BusinessValidationException("Este pedido não foi registrado com Pix online.");
        if (!"PENDENTE".equals(pedido.getStatus())) return estado(pedido);
        if (pedido.getPixId() != null) return aplicar(pedido, provedor.consultar(pedido.getPixId()));

        String cpf = pedido.getPixCpf();
        // O CPF e a chave são definidos antes da chamada ao provedor para repetir exatamente a mesma solicitação em caso de timeout.
        if (cpf == null || cpf.isBlank()) throw new BusinessValidationException("CPF do pagador indisponível.");
        Map<String, Object> payload = new HashMap<>();
        payload.put("transaction_amount", pedido.getValores().total());
        payload.put("description", "Pedido " + pedido.getNumeroPedido());
        payload.put("payment_method_id", "pix");
        payload.put("date_of_expiration", HORARIO_PIX.format(pedido.getPixExpiraEm()));
        payload.put("external_reference", pedido.getNumeroPedido());
        payload.put("payer", Map.of("email", pedido.getEmailComprador(), "identification", Map.of("type", "CPF", "number", cpf)));
        webhookUrl.map(String::trim).filter(u -> u.startsWith("https://"))
                .ifPresent(u -> payload.put("notification_url", u));

        var dados = provedor.criar("coldwheels-pix-" + pedido.getNumeroPedido(), payload);
        long transacao = dados.path("id").asLong();
        if (transacao <= 0) throw new BusinessValidationException("O provedor não retornou a identificação do Pix.");
        conferir(pedido, dados);
        pedido.setPixId(transacao);
        pedido.setPixCpf(null);
        return aplicar(pedido, dados);
    }

    @Transactional
    public Cobranca consultar(Long id, String subject) {
        Pedido pedido = dono(id, subject);
        if (pedido.getPixId() == null || !"PENDENTE".equals(pedido.getStatus())) return estado(pedido);
        return aplicar(pedido, provedor.consultar(pedido.getPixId()));
    }

    @Transactional
    public void notificar(long id) {
        pedidos.find("pixId", id).withLock(LockModeType.PESSIMISTIC_WRITE).firstResultOptional()
                .filter(p -> "PENDENTE".equals(p.getStatus()))
                .ifPresent(p -> aplicar(p, provedor.consultar(id)));
    }

    public boolean assinaturaValida(long id, String requestId, String assinatura) {
        if (segredo.isEmpty() || segredo.get().isBlank() || requestId == null || assinatura == null) return false;
        String ts = null;
        String v1 = null;
        for (String parte : assinatura.split(",")) {
            var campo = parte.trim().split("=", 2);
            if (campo.length != 2) continue;
            if ("ts".equals(campo[0])) ts = campo[1];
            if ("v1".equals(campo[0])) v1 = campo[1];
        }
        if (ts == null || !ts.matches("[0-9]{1,18}") || v1 == null || !v1.matches("[0-9a-fA-F]{64}")) return false;
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(segredo.get().getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            String manifesto = "id:" + id + ";request-id:" + requestId + ";ts:" + ts + ";";
            return MessageDigest.isEqual(mac.doFinal(manifesto.getBytes(StandardCharsets.UTF_8)), HexFormat.of().parseHex(v1));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Falha ao verificar assinatura de pagamento.", e);
        }
    }

    public void preparar(Pedido pedido, String subject) {
        if (!ativo()) throw new BusinessValidationException("O Pix está indisponível no momento.");
        cpfValidoDoCliente(pedido, subject);
        if (pedido.getEmailComprador() == null || pedido.getEmailComprador().isBlank()) {
            throw new BusinessValidationException("Seu cadastro precisa de um e-mail para pagar por Pix.");
        }
        pedido.setPixReal(true);
    }

    private String cpfValidoDoCliente(Pedido pedido, String subject) {
        var perfil = PerfilUsuario.buscarPorSubject(subject);
        String valor = perfil == null ? null : perfil.cpf;
        if ((valor == null || valor.isBlank()) && pedido.getCliente() != null && pedido.getCliente().getPessoa() != null) {
            valor = pedido.getCliente().getPessoa().getCpf();
        }
        String digitos = valor == null ? "" : valor.replaceAll("[^0-9]", "");
        if (!cpfValido(digitos)) throw new BusinessValidationException("Cadastre um CPF válido em Minha conta antes de pagar por Pix.");
        return digitos;
    }

    static boolean cpfValido(String digitos) {
        if (!digitos.matches("[0-9]{11}") || digitos.chars().distinct().count() == 1) return false;
        for (int tamanho = 9; tamanho <= 10; tamanho++) {
            int soma = 0;
            for (int i = 0; i < tamanho; i++) soma += (digitos.charAt(i) - '0') * (tamanho + 1 - i);
            if ((soma * 10 % 11) % 10 != digitos.charAt(tamanho) - '0') return false;
        }
        return true;
    }

    private Pedido dono(Long id, String subject) {
        Pedido pedido = pedidos.findByIdOptional(id, LockModeType.PESSIMISTIC_WRITE)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado."));
        if (subject == null || !subject.equals(pedido.getKeycloakSubject())) throw new ForbiddenException();
        return pedido;
    }

    private void conferir(Pedido pedido, JsonNode dados) {
        if ((pedido.getPixId() != null && pedido.getPixId() != dados.path("id").asLong())
                || !pedido.getNumeroPedido().equals(dados.path("external_reference").asText())
                || !"pix".equals(dados.path("payment_method_id").asText())
                || !"BRL".equals(dados.path("currency_id").asText())
                || !dados.path("transaction_amount").isNumber()
                || pedido.getValores().total().compareTo(new BigDecimal(dados.path("transaction_amount").asText())) != 0) {
            throw new BusinessValidationException("O pagamento retornado não corresponde ao pedido.");
        }
    }

    Cobranca aplicar(Pedido pedido, JsonNode dados) {
        conferir(pedido, dados);
        String estado = dados.path("status").asText();
        pedido.setPixStatus(estado);
        if ("PENDENTE".equals(pedido.getStatus())) {
            if ("approved".equals(estado)) {
                pedido.setStatus("PAGO");
            } else if ("cancelled".equals(estado) || "rejected".equals(estado)) {
                estoquePedido.liberarReserva(pedido);
                pedido.setStatus("CANCELADO");
            }
        }
        var qr = dados.path("point_of_interaction").path("transaction_data");
        boolean pendente = "PENDENTE".equals(pedido.getStatus()) && ("pending".equals(estado) || "in_process".equals(estado));
        return new Cobranca(estado, pedido.getStatus(), pendente ? qr.path("qr_code").asText(null) : null,
                pendente ? qr.path("qr_code_base64").asText(null) : null);
    }

    private Cobranca estado(Pedido p) { return new Cobranca(p.getPixStatus(), p.getStatus(), null, null); }
}

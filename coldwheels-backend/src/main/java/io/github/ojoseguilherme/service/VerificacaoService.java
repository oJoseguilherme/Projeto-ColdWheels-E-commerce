package io.github.ojoseguilherme.service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;

import io.github.ojoseguilherme.messaging.VerificacaoProducer;
import io.github.ojoseguilherme.model.CodigoVerificacao;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;

@ApplicationScoped
public class VerificacaoService {

    private static final int EXPIRA_MINUTOS = 5;
    private static final int MAX_TENTATIVAS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    @Inject
    VerificacaoProducer producer;

    @Transactional
    public void gerarEEnviarCodigo(
            String identificador,
            String destinoEmail,
            String canal,
            String finalidade,
            String nomeUsuario,
            String payloadPendente) {

        if (destinoEmail == null || destinoEmail.isBlank()) {
            throw erro(Response.Status.BAD_REQUEST, "E-mail de destino obrigatório para envio do código.");
        }

        // Invalida códigos anteriores pendentes para a mesma finalidade
        List<CodigoVerificacao> anteriores = CodigoVerificacao.list(
                "identificador = ?1 and finalidade = ?2 and usado = false",
                identificador, finalidade);
        for (CodigoVerificacao ant : anteriores) {
            ant.usado = true;
        }

        String codigo = String.format("%06d", RANDOM.nextInt(1_000_000));
        byte[] saltBytes = new byte[16];
        RANDOM.nextBytes(saltBytes);
        String salt = Base64.getUrlEncoder().withoutPadding().encodeToString(saltBytes);

        CodigoVerificacao registro = new CodigoVerificacao();
        registro.identificador = identificador;
        registro.destinoEmail = destinoEmail.trim().toLowerCase();
        registro.canal = canal != null && !canal.isBlank() ? canal.trim().toUpperCase() : "EMAIL";
        registro.finalidade = finalidade;
        registro.salt = salt;
        registro.codigoHash = sha256(salt + ":" + codigo);
        registro.criadoEm = Instant.now();
        registro.expiraEm = registro.criadoEm.plus(Duration.ofMinutes(EXPIRA_MINUTOS));
        registro.usado = false;
        registro.tentativas = 0;
        registro.payloadPendente = payloadPendente;
        registro.persist();

        // Publica evento assíncrono no RabbitMQ para despacho de e-mail
        producer.publicarCodigo(
                registro.destinoEmail,
                registro.canal,
                finalidade,
                codigo,
                nomeUsuario,
                EXPIRA_MINUTOS);
    }

    @Transactional
    public CodigoVerificacao validarCodigo(String identificador, String finalidade, String codigoDigitado) {
        if (codigoDigitado == null || !codigoDigitado.trim().matches("\\d{6}")) {
            throw erro(Response.Status.BAD_REQUEST, "Informe um código válido de 6 dígitos.");
        }

        CodigoVerificacao registro = CodigoVerificacao.find(
                "identificador = ?1 and finalidade = ?2 and usado = false order by criadoEm desc",
                identificador, finalidade).firstResult();

        if (registro == null) {
            throw erro(Response.Status.BAD_REQUEST, "Nenhum código ativo encontrado. Solicite um novo código.");
        }

        if (Instant.now().isAfter(registro.expiraEm)) {
            registro.usado = true;
            throw erro(Response.Status.BAD_REQUEST, "Este código expirou. Solicite um novo código.");
        }

        if (registro.tentativas >= MAX_TENTATIVAS) {
            registro.usado = true;
            throw erro(Response.Status.TOO_MANY_REQUESTS, "Muitas tentativas incorretas. Solicite um novo código.");
        }

        String hashInformado = sha256(registro.salt + ":" + codigoDigitado.trim());
        boolean igual = MessageDigest.isEqual(
                hashInformado.getBytes(StandardCharsets.UTF_8),
                registro.codigoHash.getBytes(StandardCharsets.UTF_8));

        if (!igual) {
            registro.tentativas++;
            int restantes = MAX_TENTATIVAS - registro.tentativas;
            throw erro(Response.Status.BAD_REQUEST,
                    restantes > 0
                            ? "Código incorreto. Você ainda tem " + restantes + " tentativa(s)."
                            : "Código bloqueado por excesso de tentativas. Solicite um novo código.");
        }

        registro.usado = true;
        return registro;
    }

    public static String mascararEmail(String email) {
        if (email == null || !email.contains("@")) return "***";
        String[] partes = email.split("@", 2);
        String local = partes[0];
        String visivel = local.length() <= 2 ? local.substring(0, 1) : local.substring(0, 2);
        return visivel + "***@" + partes[1];
    }

    private String sha256(String valor) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(valor.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("Erro ao calcular hash SHA-256", e);
        }
    }

    private WebApplicationException erro(Response.Status status, String mensagem) {
        return new WebApplicationException(
                Response.status(status).entity(Map.of("erro", mensagem)).build());
    }
}

package io.github.ojoseguilherme.security;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

import io.github.ojoseguilherme.security.KeycloakAdminService.PerfilGoogle;
import io.github.ojoseguilherme.security.KeycloakAdminService.TokenPayload;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.Response;

@ApplicationScoped
public class FluxoGoogle {
    private static final Duration VALIDADE = Duration.ofMinutes(5);
    private static final int LIMITE = 1024;

    public record Autorizacao(String desafio, String titular, String redirectUri) {}
    public record Revisao(String desafio, String titular, TokenPayload tokens, PerfilGoogle perfil, boolean novoCadastro) {}
    private record Etapa<T>(T dados, Instant expiraEm) {}
    private final Map<String, Etapa<Autorizacao>> autorizacoes = new HashMap<>();
    private final Map<String, Etapa<Revisao>> revisoes = new HashMap<>();

    public synchronized void iniciar(String estado, Autorizacao dados) {
        limpar();
        verificarCapacidade();
        if (autorizacoes.containsKey(estado)) throw erro(409, "Autorização já iniciada.");
        autorizacoes.put(estado, new Etapa<>(dados, Instant.now().plus(VALIDADE)));
    }

    public synchronized Autorizacao receber(String estado, String verificador, String titular) {
        limpar();
        var etapa = autorizacoes.get(estado);
        if (etapa == null || !Objects.equals(etapa.dados().titular(), titular)
                || !corresponde(etapa.dados().desafio(), verificador)) throw expirado();
        autorizacoes.remove(estado);
        return etapa.dados();
    }

    public synchronized String revisar(Revisao dados) {
        limpar();
        verificarCapacidade();
        String id = UUID.randomUUID().toString();
        revisoes.put(id, new Etapa<>(dados, Instant.now().plus(VALIDADE)));
        return id;
    }

    public synchronized Revisao concluir(String id, String verificador, String titular) {
        limpar();
        var etapa = revisoes.get(id);
        if (etapa == null || !Objects.equals(etapa.dados().titular(), titular)
                || !corresponde(etapa.dados().desafio(), verificador)) throw expirado();
        revisoes.remove(id);
        return etapa.dados();
    }

    private void limpar() {
        Instant agora = Instant.now();
        autorizacoes.values().removeIf(etapa -> !agora.isBefore(etapa.expiraEm()));
        revisoes.values().removeIf(etapa -> !agora.isBefore(etapa.expiraEm()));
    }

    private void verificarCapacidade() {
        if (autorizacoes.size() + revisoes.size() >= LIMITE) {
            throw erro(503, "Há muitas solicitações em andamento. Tente novamente em alguns minutos.");
        }
    }

    static boolean corresponde(String desafio, String verificador) {
        try {
            byte[] calculado = MessageDigest.getInstance("SHA-256").digest(verificador.getBytes(StandardCharsets.US_ASCII));
            return MessageDigest.isEqual(desafio.getBytes(StandardCharsets.US_ASCII),
                    Base64.getUrlEncoder().withoutPadding().encode(calculado));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível.", e);
        }
    }

    public static String fotoPermitida(String valor) {
        if (valor == null || valor.isBlank() || valor.length() > 2048) return null;
        try {
            URI uri = URI.create(valor);
            String host = uri.getHost();
            if ("https".equalsIgnoreCase(uri.getScheme()) && host != null
                    && host.toLowerCase(java.util.Locale.ROOT).endsWith(".googleusercontent.com")
                    && uri.getUserInfo() == null && (uri.getPort() == -1 || uri.getPort() == 443)) {
                return uri.toASCIIString();
            }
        } catch (IllegalArgumentException ignored) {
            // Dados de perfil malformados ficam sem foto.
        }
        return null;
    }

    public static WebApplicationException erro(int status, String mensagem) {
        return new WebApplicationException(Response.status(status).entity(Map.of("message", mensagem)).build());
    }

    private WebApplicationException expirado() {
        return erro(400, "A confirmação expirou ou já foi usada. Inicie novamente com o Google.");
    }
}

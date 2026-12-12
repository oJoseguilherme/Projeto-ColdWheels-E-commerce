package io.github.ojoseguilherme.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.ServiceUnavailableException;
import org.eclipse.microprofile.config.inject.ConfigProperty;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;

@ApplicationScoped
public class MercadoPagoClient {
    private static final URI PAGAMENTOS = URI.create("https://api.mercadopago.com/v1/payments");
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();

    @Inject ObjectMapper json;
    @ConfigProperty(name = "coldwheels.pix.access-token") Optional<String> token;

    public boolean ativo() {
        return token.filter(s -> !s.isBlank()).isPresent();
    }

    public JsonNode criar(String chave, Map<String, Object> corpo) {
        return executar(requisicao(PAGAMENTOS)
                .header("Content-Type", "application/json")
                .header("X-Idempotency-Key", chave)
                .POST(HttpRequest.BodyPublishers.ofString(encode(corpo))).build());
    }

    public JsonNode consultar(long id) {
        return executar(requisicao(URI.create(PAGAMENTOS + "/" + id)).GET().build());
    }

    private HttpRequest.Builder requisicao(URI uri) {
        if (!ativo()) throw indisponivel();
        return HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(9))
                .header("Authorization", "Bearer " + token.orElseThrow());
    }

    private JsonNode executar(HttpRequest req) {
        try {
            var resposta = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (resposta.statusCode() < 200 || resposta.statusCode() >= 300) throw indisponivel();
            return json.readTree(resposta.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw indisponivel();
        } catch (IOException e) {
            throw indisponivel();
        }
    }

    private String encode(Map<String, Object> corpo) {
        try { return json.writeValueAsString(corpo); }
        catch (IOException e) { throw new IllegalStateException("Falha ao montar pagamento Pix.", e); }
    }

    private ServiceUnavailableException indisponivel() {
        return new ServiceUnavailableException("Pix indisponível no provedor. Tente novamente pelo mesmo pedido.");
    }
}

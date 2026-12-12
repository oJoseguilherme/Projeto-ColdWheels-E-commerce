package io.github.ojoseguilherme.messaging;

import org.eclipse.microprofile.reactive.messaging.Channel;
import org.eclipse.microprofile.reactive.messaging.Emitter;
import java.util.concurrent.TimeUnit;
import jakarta.ws.rs.ServiceUnavailableException;

import io.vertx.core.json.JsonObject;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

@ApplicationScoped
public class VerificacaoProducer {

    @Inject
    @Channel("verificacao-out")
    Emitter<JsonObject> emitter;

    public void publicarCodigo(
            String destinoEmail,
            String canal,
            String finalidade,
            String codigo,
            String nomeUsuario,
            int expiraMinutos) {
        JsonObject payload = new JsonObject()
                .put("destinoEmail", destinoEmail)
                .put("canal", canal)
                .put("finalidade", finalidade)
                .put("codigo", codigo)
                .put("nomeUsuario", nomeUsuario != null ? nomeUsuario : "Colecionador")
                .put("expiraMinutos", expiraMinutos);

        try {
            emitter.send(payload).toCompletableFuture().get(5, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ServiceUnavailableException("Envio do código indisponível.", 60L, e);
        } catch (java.util.concurrent.ExecutionException | java.util.concurrent.TimeoutException | IllegalStateException e) {
            throw new ServiceUnavailableException("Envio do código indisponível.", 60L, e);
        }
    }
}

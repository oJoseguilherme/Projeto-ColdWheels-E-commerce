package io.github.ojoseguilherme.messaging;

import org.eclipse.microprofile.reactive.messaging.Channel;
import org.eclipse.microprofile.reactive.messaging.Emitter;
import org.jboss.logging.Logger;

import io.vertx.core.json.JsonObject;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

@ApplicationScoped
public class VerificacaoProducer {

    private static final Logger LOG = Logger.getLogger(VerificacaoProducer.class);

    @Inject
    @Channel("verificacao-out")
    Emitter<String> emitter;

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

        LOG.infof("[RabbitMQ Producer] Publicando OTP na fila coldwheels.verificacao (canal=%s, finalidade=%s, destino=%s)",
                canal, finalidade, destinoEmail);
        emitter.send(payload.encode());
    }
}

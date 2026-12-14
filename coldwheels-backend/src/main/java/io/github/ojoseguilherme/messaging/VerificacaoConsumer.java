package io.github.ojoseguilherme.messaging;

import org.eclipse.microprofile.reactive.messaging.Incoming;
import org.jboss.logging.Logger;

import io.quarkus.mailer.Mail;
import io.quarkus.mailer.MailerName;
import io.quarkus.mailer.reactive.ReactiveMailer;
import io.smallrye.mutiny.Uni;
import io.vertx.core.json.JsonObject;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

@ApplicationScoped
public class VerificacaoConsumer {

    private static final Logger LOG = Logger.getLogger(VerificacaoConsumer.class);

    @Inject
    ReactiveMailer mailer;

    @Inject
    @MailerName("mailpit")
    ReactiveMailer mailpitMailer;

    @Incoming("verificacao-in")
    public Uni<Void> consumirCodigo(JsonObject payload) {
        String destinoEmail = payload.getString("destinoEmail");
        String canal = payload.getString("canal", "EMAIL");
        String finalidade = payload.getString("finalidade", "VERIFICACAO");
        String codigo = payload.getString("codigo");
        String nomeUsuario = payload.getString("nomeUsuario", "Colecionador");
        int expiraMinutos = payload.getInteger("expiraMinutos", 5);

        String tituloAcao = descreverFinalidade(finalidade);
        String assunto = "ColdWheels — Seu código de verificação: " + codigo;

        String html = """
            <!DOCTYPE html>
            <html lang="pt-BR">
            <body style="margin:0;padding:24px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
              <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 24px rgba(15,23,42,0.08);">
                <div style="background:linear-gradient(135deg,#0284c7,#0c4a6e);padding:24px 28px;color:#ffffff;">
                  <div style="font-size:12px;letter-spacing:1.4px;text-transform:uppercase;opacity:0.85;font-weight:700;">COLDWHEELS SEGURANÇA</div>
                  <h1 style="margin:6px 0 0;font-size:22px;font-weight:800;">Código de verificação</h1>
                </div>
                <div style="padding:28px;">
                  <p style="margin:0 0 12px;font-size:15px;">Olá, <strong>%s</strong>!</p>
                  <p style="margin:0 0 20px;font-size:14px;color:#475569;line-height:1.55;">
                    Use o código abaixo para confirmar: <strong>%s</strong> (canal solicitado: <strong>%s</strong>).
                  </p>
                  <div style="background:#f0f9ff;border:1.5px dashed #38bdf8;border-radius:12px;padding:18px;text-align:center;margin:0 0 20px;">
                    <span style="font-size:34px;font-weight:800;letter-spacing:10px;color:#0369a1;font-family:monospace;">%s</span>
                  </div>
                  <p style="margin:0 0 8px;font-size:13px;color:#64748b;">
                    Este código expira em <strong>%d minutos</strong> e pode ser usado apenas uma vez.
                  </p>
                  <p style="margin:0;font-size:12px;color:#94a3b8;">
                    Se você não solicitou esta verificação na ColdWheels, pode ignorar este e-mail com segurança.
                  </p>
                </div>
              </div>
            </body>
            </html>
            """.formatted(escaparHtml(nomeUsuario), tituloAcao, escaparHtml(canal), codigo, expiraMinutos);

        boolean ehDominioLocal = destinoEmail != null && destinoEmail.toLowerCase().endsWith(".local");

        Uni<Void> envioMailpit = mailpitMailer.send(Mail.withHtml(destinoEmail, assunto, html))
                .onFailure().invoke(e -> LOG.warnf("Falha ao enviar cópia ao Mailpit (causa=%s)", e.getClass().getSimpleName()))
                .onFailure().recoverWithNull();

        if (ehDominioLocal) {
            return envioMailpit;
        }

        Uni<Void> envioExterno = mailer.send(Mail.withHtml(destinoEmail, assunto, html))
                .invoke(() -> LOG.debugf("Código enviado (finalidade=%s)", finalidade))
                .onFailure().invoke(e -> LOG.warnf("Falha no envio do código (finalidade=%s, causa=%s)",
                        finalidade, e.getClass().getSimpleName()))
                .onFailure().recoverWithNull();

        return Uni.combine().all().unis(envioMailpit, envioExterno).discardItems();
    }

    private String descreverFinalidade(String finalidade) {
        return switch (finalidade) {
            case "LOGIN_2FA" -> "Verificação em dois fatores no login";
            case "REGISTRO_2FA" -> "Confirmação de criação de conta";
            case "PERFIL_NOME" -> "Alteração de Nome e sobrenome";
            case "PERFIL_CPF" -> "Alteração de Número do CPF";
            case "PERFIL_EMAIL" -> "Alteração de E-mail de comunicação";
            case "PERFIL_TELEFONE" -> "Alteração de Telefone de verificação";
            default -> "Validação da sua conta ColdWheels";
        };
    }

    private String escaparHtml(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }
}

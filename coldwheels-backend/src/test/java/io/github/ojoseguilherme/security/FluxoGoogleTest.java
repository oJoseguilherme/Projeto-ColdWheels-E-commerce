package io.github.ojoseguilherme.security;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

import jakarta.ws.rs.WebApplicationException;

class FluxoGoogleTest {
    private static final String VERIFICADOR = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    private static final String DESAFIO = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

    @Test
    void vinculoSoAceitaTitularEVerificadorDaAutorizacaoOriginal() {
        var fluxo = new FluxoGoogle();
        var autorizacao = new FluxoGoogle.Autorizacao(DESAFIO, "titular", "http://localhost:4200/auth/callback");
        fluxo.iniciar("estado", autorizacao);

        assertThrows(WebApplicationException.class, () -> fluxo.receber("estado", VERIFICADOR, "outra-conta"));
        assertThrows(WebApplicationException.class, () -> fluxo.receber("estado", "outro-verificador", "titular"));
        assertSame(autorizacao, fluxo.receber("estado", VERIFICADOR, "titular"));
        assertThrows(WebApplicationException.class, () -> fluxo.receber("estado", VERIFICADOR, "titular"));
    }

    @Test
    void revisaoPodeSerConcluidaUmaVezPeloMesmoNavegador() {
        var fluxo = new FluxoGoogle();
        var revisao = new FluxoGoogle.Revisao(DESAFIO, null,
                new KeycloakAdminService.TokenPayload("token", "refresh", 300),
                new KeycloakAdminService.PerfilGoogle("Nome", null), true);
        String id = fluxo.revisar(revisao);
        assertThrows(WebApplicationException.class, () -> fluxo.concluir(id, "outro-verificador", null));
        assertSame(revisao, fluxo.concluir(id, VERIFICADOR, null));
        assertThrows(WebApplicationException.class, () -> fluxo.concluir(id, VERIFICADOR, null));
    }

    @Test
    void somenteFotosHttpsDosServidoresDoGoogleSaoAceitas() {
        String esperada = "https://lh3.googleusercontent.com/a/foto";
        assertEquals(esperada, FluxoGoogle.fotoPermitida(esperada));
        assertNull(FluxoGoogle.fotoPermitida("http://lh3.googleusercontent.com/a/foto"));
        assertNull(FluxoGoogle.fotoPermitida("https://lh3.googleusercontent.com.example.org/foto"));
        assertNull(FluxoGoogle.fotoPermitida("https://lh3.googleusercontent.com:8080/foto"));
        assertNull(FluxoGoogle.fotoPermitida("https://usuario@lh3.googleusercontent.com/foto"));
    }
}

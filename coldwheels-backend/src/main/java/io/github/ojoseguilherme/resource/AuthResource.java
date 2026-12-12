package io.github.ojoseguilherme.resource;

import java.util.List;
import java.util.Map;

import org.eclipse.microprofile.jwt.JsonWebToken;

import io.github.ojoseguilherme.dto.ClienteRequestDTO;
import io.github.ojoseguilherme.model.PerfilUsuario;
import io.github.ojoseguilherme.repository.ClienteRepository;
import io.github.ojoseguilherme.security.KeycloakAdminService;
import io.github.ojoseguilherme.security.FluxoGoogle;
import io.github.ojoseguilherme.service.PerfisUsuario;
import io.github.ojoseguilherme.service.ClienteService;
import io.github.ojoseguilherme.service.VerificacaoService;
import io.quarkus.security.identity.SecurityIdentity;
import jakarta.annotation.security.PermitAll;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.ws.rs.Consumes;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.POST;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@Path("/auth")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class AuthResource {

    @Inject SecurityIdentity identity;
    @Inject JsonWebToken jwt;
    @Inject ClienteRepository clientes;
    @Inject ClienteService clienteService;
    @Inject KeycloakAdminService keycloak;
    @Inject VerificacaoService verificacaoService;
    @Inject FluxoGoogle fluxoGoogle;
    @Inject PerfisUsuario perfis;

    public record Sessao(
            boolean autenticado,
            String subject,
            String nome,
            String email,
            List<String> roles,
            boolean cadastroCompleto,
            String fotoPerfilUrl) {}

    public record LoginRequest(
            @NotBlank(message = "Informe o e-mail.") @Email(message = "E-mail inválido.") @Size(max = 160) String email,
            @NotBlank(message = "Informe a senha.") String senha,
            String codigo2fa) {}

    public record RegistroRequest(
            @NotBlank(message = "Informe seu nome.") @Size(max = 120) String nome,
            @NotBlank(message = "Informe seu e-mail.") @Email(message = "E-mail inválido.") @Size(max = 160) String email,
            @NotBlank(message = "Informe uma senha.")
            @Size(min = 8, message = "A senha deve ter pelo menos 8 caracteres.")
            @Pattern(
                regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).+$",
                message = "A senha deve conter pelo menos 1 letra maiúscula, 1 minúscula e 1 número."
            )
            String senha,
            String codigo2fa) {}

    public record Desafio2FAResponse(
            boolean requer2fa,
            String emailMascarado,
            String mensagem) {}

    public record RefreshRequest(@NotBlank(message = "Refresh token obrigatório.") String refreshToken) {}

    public record LogoutRequest(String refreshToken) {}

    public record GoogleInicio(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{43}") String desafio,
            @NotBlank @Pattern(regexp = "[A-Za-z0-9_-]{32,128}") String estado,
            @NotBlank @Size(max = 350) String redirectUri,
            boolean vincular) {}

    public record GoogleCallbackRequest(
            @NotBlank @Size(max = 4096) String code,
            @NotBlank @Pattern(regexp = "[A-Za-z0-9._~-]{43,128}") String codeVerifier,
            @NotBlank @Size(max = 128) String estado,
            boolean vincular) {}

    public record GoogleConfirmacao(
            @NotBlank @Size(max = 40) String id,
            @NotBlank @Pattern(regexp = "[A-Za-z0-9._~-]{43,128}") String codeVerifier,
            boolean vincular,
            @NotNull Boolean usarDadosGoogle,
            @Size(max = 120) String nomeCadastro) {}

    public record GoogleRevisao(String id, String conta, String nomeAtual, String fotoAtual,
            String nomeGoogle, String fotoGoogle, boolean novoCadastro) {}

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            long expiresIn,
            Sessao sessao) {}

    @POST
    @Path("/login")
    @PermitAll
    @Transactional
    public Response login(@Valid @NotNull LoginRequest req) {
        var tokens = keycloak.autenticar(req.email(), req.senha());
        var sessao = montarSessao(tokens.accessToken());

        String emailNorm = req.email().trim().toLowerCase();
        PerfilUsuario perfil = PerfilUsuario.buscarPorSubject(sessao.subject());
        boolean exigir2fa = perfil == null || perfil.twoFactorAtivo;

        if (exigir2fa) {
            if (req.codigo2fa() == null || req.codigo2fa().isBlank()) {
                // Invalida o token temporário antes do 2FA ser concluído
                if (tokens.refreshToken() != null && !tokens.refreshToken().isBlank()) {
                    try { keycloak.encerrarSessao(tokens.refreshToken()); } catch (Exception ignored) {}
                }
                String emailDestino = sessao.email().isBlank() ? emailNorm : sessao.email();
                verificacaoService.gerarEEnviarCodigo(
                        emailNorm,
                        emailDestino,
                        "EMAIL",
                        "LOGIN_2FA",
                        sessao.nome(),
                        null);
                return Response.status(Response.Status.ACCEPTED)
                        .entity(new Desafio2FAResponse(
                                true,
                                VerificacaoService.mascararEmail(emailDestino),
                                "Enviamos um código de 6 dígitos para o seu e-mail."))
                        .build();
            }
            try {
                verificacaoService.validarCodigo(emailNorm, "LOGIN_2FA", req.codigo2fa());
            } catch (jakarta.ws.rs.WebApplicationException e) {
                keycloak.encerrarSessao(tokens.refreshToken());
                throw e;
            }
        }

        return Response.ok(new AuthResponse(
                tokens.accessToken(),
                tokens.refreshToken(),
                tokens.expiresIn(),
                sessao)).build();
    }

    @POST
    @Path("/google/iniciar")
    @PermitAll
    public Response googleInicio(@Valid @NotNull GoogleInicio req) {
        String titular = titularDoVinculo(req.vincular());
        String url = keycloak.montarUrlLoginGoogle(req.desafio(), req.estado(), req.redirectUri(), req.vincular());
        fluxoGoogle.iniciar(req.estado(), new FluxoGoogle.Autorizacao(req.desafio(), titular, req.redirectUri()));
        return Response.ok(Map.of("url", url)).build();
    }

    @POST
    @Path("/google/callback")
    @PermitAll
    @Transactional
    public Response googleCallback(@Valid @NotNull GoogleCallbackRequest req) {
        String titular = titularDoVinculo(req.vincular());
        var etapa = fluxoGoogle.receber(req.estado(), req.codeVerifier(), titular);
        var tokens = keycloak.trocarCodigoAutorizacao(req.code(), req.codeVerifier(), etapa.redirectUri());
        try {
            var sessao = montarSessao(tokens.accessToken());
            if (sessao.roles().contains("ADMIN") || !sessao.roles().contains("CLIENTE")
                    || (titular == null && !keycloak.sessaoVeioDoGoogle(tokens.accessToken()))
                    || (titular != null && !titular.equals(sessao.subject()))) {
                throw FluxoGoogle.erro(403, "Confirme a conta de cliente correta. Administradores entram com e-mail e senha.");
            }

            var perfil = PerfilUsuario.buscarPorSubject(sessao.subject());
            if (titular == null && perfil != null && Boolean.TRUE.equals(perfil.googlePerfilRevisado)) {
                return Response.ok(respostaGoogle(tokens, sessao)).build();
            }

            var dados = keycloak.lerPerfilGoogle(sessao.subject(), tokens.accessToken(), titular != null);
            var candidatos = new KeycloakAdminService.PerfilGoogle(limitarNome(dados.nome()),
                    FluxoGoogle.fotoPermitida(dados.fotoUrl()));
            boolean novoCadastro = titular == null && perfil == null && !sessao.cadastroCompleto();
            String id = fluxoGoogle.revisar(new FluxoGoogle.Revisao(etapa.desafio(), titular, tokens, candidatos, novoCadastro));
            return Response.ok(new GoogleRevisao(id, sessao.email(), sessao.nome(), sessao.fotoPerfilUrl(),
                    candidatos.nome(), candidatos.fotoUrl(), novoCadastro)).build();
        } catch (RuntimeException e) {
            if (titular == null) keycloak.encerrarSessao(tokens.refreshToken());
            throw e;
        }
    }

    @POST
    @Path("/google/confirmar")
    @PermitAll
    @Transactional
    public Response googleConfirmar(@Valid @NotNull GoogleConfirmacao req) {
        String titular = titularDoVinculo(req.vincular());
        var revisao = fluxoGoogle.concluir(req.id(), req.codeVerifier(), titular);
        var tokens = revisao.tokens();
        try {
            if (titular == null) tokens = keycloak.renovarToken(tokens.refreshToken());
            var user = keycloak.extrairUsuarioDoAccessToken(tokens.accessToken());
            if (user.roles().contains("ADMIN") || !user.roles().contains("CLIENTE")
                    || (titular != null && !titular.equals(user.id()))) {
                throw FluxoGoogle.erro(403, "A conta de cliente mudou. Inicie novamente.");
            }
            var perfil = perfis.obterOuCriar(user.id(), user.nome(), user.email(), null);
            if (revisao.novoCadastro() && req.nomeCadastro() != null && !req.nomeCadastro().isBlank()
                    && !Boolean.TRUE.equals(perfil.googlePerfilRevisado)) {
                perfil.nomeCompleto = req.nomeCadastro().strip();
                perfil.nomePreferencia = perfil.nomeCompleto;
            }
            if (req.usarDadosGoogle()) {
                if (!revisao.novoCadastro() && !revisao.perfil().nome().isBlank()) {
                    if (java.util.Objects.equals(perfil.nomePreferencia, perfil.nomeCompleto)) {
                        perfil.nomePreferencia = revisao.perfil().nome();
                    }
                    perfil.nomeCompleto = revisao.perfil().nome();
                }
                if (revisao.perfil().fotoUrl() != null) perfil.fotoPerfilUrl = revisao.perfil().fotoUrl();
            }
            perfil.googlePerfilRevisado = true;
            var sessao = montarSessao(tokens.accessToken());
            return Response.ok(titular == null ? respostaGoogle(tokens, sessao) : sessao).build();
        } catch (RuntimeException e) {
            if (titular == null) keycloak.encerrarSessao(tokens.refreshToken());
            throw e;
        }
    }

    @POST
    @Path("/google/cancelar")
    @PermitAll
    public Response googleCancelar(@Valid @NotNull GoogleConfirmacao req) {
        var revisao = fluxoGoogle.concluir(req.id(), req.codeVerifier(), titularDoVinculo(req.vincular()));
        if (revisao.titular() == null) keycloak.encerrarSessao(revisao.tokens().refreshToken());
        return Response.noContent().build();
    }

    private String titularDoVinculo(boolean vincular) {
        if (!vincular) return null;
        if (identity.isAnonymous()) throw FluxoGoogle.erro(401, "Entre na conta ColdWheels para vincular o Google.");
        if (!identity.hasRole("CLIENTE") || identity.hasRole("ADMIN") || jwt.getSubject() == null) {
            throw FluxoGoogle.erro(403, "O vínculo com Google está disponível para contas de cliente.");
        }
        return jwt.getSubject();
    }

    private AuthResponse respostaGoogle(KeycloakAdminService.TokenPayload tokens, Sessao sessao) {
        return new AuthResponse(tokens.accessToken(), tokens.refreshToken(), tokens.expiresIn(), sessao);
    }

    private String limitarNome(String valor) {
        String nome = valor.strip();
        return nome.codePoints().limit(120).collect(StringBuilder::new, StringBuilder::appendCodePoint,
                StringBuilder::append).toString();
    }

    @POST
    @Path("/registrar")
    @PermitAll
    @Transactional
    public Response registrar(@Valid @NotNull RegistroRequest req) {
        String emailNorm = req.email().trim().toLowerCase();
        if (req.codigo2fa() == null || req.codigo2fa().isBlank()) {
            verificacaoService.gerarEEnviarCodigo(
                    emailNorm,
                    emailNorm,
                    "EMAIL",
                    "REGISTRO_2FA",
                    req.nome().trim(),
                    null);
            return Response.status(Response.Status.ACCEPTED)
                    .entity(new Desafio2FAResponse(
                            true,
                            VerificacaoService.mascararEmail(emailNorm),
                            "Enviamos um código de 6 dígitos para confirmar seu e-mail."))
                    .build();
        }

        verificacaoService.validarCodigo(emailNorm, "REGISTRO_2FA", req.codigo2fa());

        keycloak.criarUsuario(req.nome(), req.email(), req.senha(), "CLIENTE");
        var tokens = keycloak.autenticar(req.email(), req.senha());
        var sessao = montarSessao(tokens.accessToken());

        if (PerfilUsuario.buscarPorSubject(sessao.subject()) == null) {
            PerfilUsuario perfil = new PerfilUsuario();
            perfil.keycloakSubject = sessao.subject();
            perfil.nomeCompleto = req.nome().trim();
            perfil.nomePreferencia = req.nome().trim();
            perfil.emailComunicacao = emailNorm;
            perfil.nomeUsuario = emailNorm.contains("@")
                    ? emailNorm.substring(0, emailNorm.indexOf('@')).toUpperCase()
                    : "COLECIONADOR";
            perfil.nomeVerificado = true;
            perfil.emailVerificado = true;
            perfil.twoFactorAtivo = true;
            perfil.persist();
        }

        return Response.status(Response.Status.CREATED).entity(new AuthResponse(
                tokens.accessToken(),
                tokens.refreshToken(),
                tokens.expiresIn(),
                sessao)).build();
    }

    @POST
    @Path("/refresh")
    @PermitAll
    @Transactional
    public Response refresh(@Valid @NotNull RefreshRequest req) {
        var tokens = keycloak.renovarToken(req.refreshToken());
        var sessao = montarSessao(tokens.accessToken());
        return Response.ok(new AuthResponse(
                tokens.accessToken(),
                tokens.refreshToken(),
                tokens.expiresIn(),
                sessao)).build();
    }

    @POST
    @Path("/logout")
    @PermitAll
    public Response logout(LogoutRequest req) {
        if (req != null && req.refreshToken() != null && !req.refreshToken().isBlank()) {
            keycloak.encerrarSessao(req.refreshToken());
        }
        return Response.noContent().build();
    }

    @GET
    @Path("/me")
    @PermitAll
    @Transactional
    public Sessao me() {
        if (identity.isAnonymous()) {
            return new Sessao(false, "", "", "", List.of(), false, null);
        }
        var roles = List.of("ADMIN", "CLIENTE").stream().filter(identity::hasRole).toList();
        String subject = jwt != null && jwt.getSubject() != null ? jwt.getSubject() : "";
        String nome = jwt != null ? jwt.getClaim("name") : null;
        String email = jwt != null ? jwt.getClaim("email") : null;
        if (nome == null || nome.isBlank()) {
            nome = identity.getPrincipal().getName();
        }
        boolean completo = identity.hasRole("ADMIN")
                || (!subject.isBlank() && clientes.count("keycloakSubject", subject) > 0);
        return comPerfil(subject, nome, email == null ? "" : email, roles, completo);
    }

    @POST
    @Path("/perfil")
    @RolesAllowed({"CLIENTE", "ADMIN"})
    @Transactional
    public Response completarPerfil(@Valid @NotNull ClienteRequestDTO dados) {
        String email = jwt != null ? jwt.getClaim("email") : null;
        if (email == null || !email.equalsIgnoreCase(dados.email().trim())) {
            return Response.status(400).entity(Map.of("message", "Use o e-mail da sua conta.")).build();
        }
        String subject = jwt.getSubject();
        if (clientes.count("keycloakSubject", subject) > 0) {
            return Response.status(409).entity(Map.of("message", "Sua conta já possui cadastro.")).build();
        }
        var perfil = clienteService.create(dados);
        clientes.findById(perfil.id()).setKeycloakSubject(subject);
        clientes.flush();
        return Response.status(201).entity(perfil).build();
    }

    private Sessao montarSessao(String accessToken) {
        var user = keycloak.extrairUsuarioDoAccessToken(accessToken);
        boolean completo = user.roles().contains("ADMIN")
                || (!user.id().isBlank() && clientes.count("keycloakSubject", user.id()) > 0);
        return comPerfil(user.id(), user.nome(), user.email(), user.roles(), completo);
    }

    private Sessao comPerfil(String subject, String nome, String email, List<String> roles, boolean completo) {
        var perfil = PerfilUsuario.buscarPorSubject(subject);
        if (perfil == null) return new Sessao(true, subject, nome, email, roles, completo, null);
        String nomeExibido = perfil.nomeCompleto != null && !perfil.nomeCompleto.isBlank() ? perfil.nomeCompleto : nome;
        return new Sessao(true, subject, nomeExibido, email, roles, completo, perfil.fotoPerfilUrl);
    }
}

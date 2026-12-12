package io.github.ojoseguilherme.resource;

import java.util.List;
import java.util.Map;

import org.eclipse.microprofile.jwt.JsonWebToken;

import io.github.ojoseguilherme.dto.ClienteRequestDTO;
import io.github.ojoseguilherme.model.PerfilUsuario;
import io.github.ojoseguilherme.repository.ClienteRepository;
import io.github.ojoseguilherme.security.KeycloakAdminService;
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
import jakarta.ws.rs.QueryParam;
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

    public record Sessao(
            boolean autenticado,
            String subject,
            String nome,
            String email,
            List<String> roles,
            boolean cadastroCompleto) {}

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

    public record GoogleCallbackRequest(
            @NotBlank(message = "Código de autorização obrigatório.") String code,
            @NotBlank(message = "Verificador PKCE obrigatório.") String codeVerifier,
            String redirectUri) {}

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

    @GET
    @Path("/google/url")
    @PermitAll
    public Response googleUrl(
            @QueryParam("codeChallenge") String codeChallenge,
            @QueryParam("state") String state,
            @QueryParam("redirectUri") String redirectUri) {
        String url = keycloak.montarUrlLoginGoogle(codeChallenge, state, redirectUri);
        return Response.ok(Map.of("url", url, "configurado", true)).build();
    }

    @POST
    @Path("/google/callback")
    @PermitAll
    @Transactional
    public Response googleCallback(@Valid @NotNull GoogleCallbackRequest req) {
        var tokens = keycloak.trocarCodigoAutorizacao(req.code(), req.codeVerifier(), req.redirectUri());
        var sessao = montarSessao(tokens.accessToken());
        return Response.ok(new AuthResponse(
                tokens.accessToken(),
                tokens.refreshToken(),
                tokens.expiresIn(),
                sessao)).build();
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
            return new Sessao(false, "", "", "", List.of(), false);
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
        return new Sessao(true, subject, nome, email == null ? "" : email, roles, completo);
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
        return new Sessao(true, user.id(), user.nome(), user.email(), user.roles(), completo);
    }
}

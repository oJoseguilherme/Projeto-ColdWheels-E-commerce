package io.github.ojoseguilherme.security;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.eclipse.microprofile.config.inject.ConfigProperty;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.ws.rs.WebApplicationException;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

@ApplicationScoped
public class KeycloakAdminService {

    @ConfigProperty(name = "coldwheels.keycloak.url", defaultValue = "http://localhost:8180")
    String keycloakUrl;

    @ConfigProperty(name = "coldwheels.keycloak.realm", defaultValue = "coldwheels")
    String realm;

    @ConfigProperty(name = "quarkus.oidc.client-id", defaultValue = "coldwheels-web")
    String clientId;

    @ConfigProperty(name = "quarkus.oidc.credentials.secret")
    String clientSecret;

    @ConfigProperty(name = "coldwheels.keycloak.admin-username", defaultValue = "kcadmin")
    String keycloakAdminUsername;

    @ConfigProperty(name = "coldwheels.keycloak.admin-password", defaultValue = "")
    String keycloakAdminPassword;

    @Inject
    ObjectMapper objectMapper;

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    public record TokenPayload(String accessToken, String refreshToken, long expiresIn) {}

    public record UsuarioKeycloak(
            String id,
            String nome,
            String email,
            boolean enabled,
            List<String> roles) {}

    public TokenPayload autenticar(String email, String senha) {
        Map<String, String> form = new LinkedHashMap<>();
        form.put("grant_type", "password");
        form.put("client_id", clientId);
        form.put("client_secret", clientSecret);
        form.put("username", email.trim().toLowerCase());
        form.put("password", senha);
        form.put("scope", "openid profile email");

        HttpResponse<String> resp = postForm(tokenEndpoint(), form);
        if (resp.statusCode() == 401 || resp.statusCode() == 400) {
            throw erro(401, "E-mail ou senha inválidos.");
        }
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw erro(503, "Não foi possível autenticar no servidor de identidade.");
        }
        return parseToken(resp.body());
    }

    public TokenPayload renovarToken(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            throw erro(400, "Refresh token obrigatório.");
        }
        Map<String, String> form = new LinkedHashMap<>();
        form.put("grant_type", "refresh_token");
        form.put("client_id", clientId);
        form.put("client_secret", clientSecret);
        form.put("refresh_token", refreshToken);

        HttpResponse<String> resp = postForm(tokenEndpoint(), form);
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw erro(401, "Sessão expirada. Faça login novamente.");
        }
        return parseToken(resp.body());
    }

    public void encerrarSessao(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) {
            return;
        }
        Map<String, String> form = new LinkedHashMap<>();
        form.put("client_id", clientId);
        form.put("client_secret", clientSecret);
        form.put("refresh_token", refreshToken);
        try {
            postForm(logoutEndpoint(), form);
        } catch (Exception ignored) {
            // Se o token já expirou no Keycloak, apenas encerra localmente
        }
    }

    public UsuarioKeycloak extrairUsuarioDoAccessToken(String accessToken) {
        try {
            String[] parts = accessToken.split("\\.");
            if (parts.length < 2) {
                throw erro(500, "Token inválido retornado pelo Keycloak.");
            }
            byte[] decoded = Base64.getUrlDecoder().decode(parts[1]);
            JsonNode claims = objectMapper.readTree(decoded);
            String sub = claims.path("sub").asText("");
            String email = claims.path("email").asText(claims.path("preferred_username").asText(""));
            String nome = claims.path("name").asText("");
            if (nome.isBlank()) {
                String first = claims.path("given_name").asText("");
                String last = claims.path("family_name").asText("");
                nome = (first + " " + last).trim();
            }
            if (nome.isBlank()) {
                nome = email;
            }
            List<String> roles = new ArrayList<>();
            JsonNode realmRoles = claims.path("realm_access").path("roles");
            if (realmRoles.isArray()) {
                for (JsonNode r : realmRoles) {
                    String role = r.asText();
                    if ("ADMIN".equals(role) || "CLIENTE".equals(role)) {
                        roles.add(role);
                    }
                }
            }
            return new UsuarioKeycloak(sub, nome, email, true, roles);
        } catch (WebApplicationException e) {
            throw e;
        } catch (Exception e) {
            throw erro(500, "Falha ao ler dados do token de autenticação.");
        }
    }

    public String criarUsuario(String nomeCompleto, String email, String senha, String role) {
        String adminToken = obterTokenServico();
        String emailLimpo = email.trim().toLowerCase();
        String[] partes = separarNome(nomeCompleto, emailLimpo);

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("username", emailLimpo);
        body.put("email", emailLimpo);
        body.put("firstName", partes[0]);
        body.put("lastName", partes[1]);
        body.put("enabled", true);
        body.put("emailVerified", true);
        body.put("credentials", List.of(Map.of(
                "type", "password",
                "value", senha,
                "temporary", false)));

        HttpResponse<String> resp = sendJson("POST", adminBase() + "/users", adminToken, body);
        if (resp.statusCode() == 409) {
            throw erro(409, "Já existe uma conta cadastrada com este e-mail.");
        }
        if (resp.statusCode() == 400) {
            throw erro(400, extrairMensagemKeycloak(resp.body(), "Dados inválidos para cadastro. Verifique a senha (mínimo 6 caracteres)."));
        }
        if (resp.statusCode() != 201) {
            throw erro(502, "Não foi possível criar o usuário no Keycloak (HTTP " + resp.statusCode() + ").");
        }

        String location = resp.headers().firstValue("Location").orElse("");
        String userId = location.contains("/") ? location.substring(location.lastIndexOf('/') + 1) : "";
        if (userId.isBlank()) {
            throw erro(502, "Usuário criado, mas o Keycloak não retornou o identificador.");
        }

        if (role != null && !role.isBlank()) {
            atribuirRealmRole(adminToken, userId, role);
        }
        return userId;
    }

    public List<UsuarioKeycloak> listarUsuariosPorRole(String role) {
        String adminToken = obterTokenServico();
        HttpResponse<String> resp = sendGet(adminBase() + "/roles/" + urlEncode(role) + "/users?max=200", adminToken);
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw erro(502, "Não foi possível consultar usuários no Keycloak.");
        }
        try {
            JsonNode arr = objectMapper.readTree(resp.body());
            List<UsuarioKeycloak> lista = new ArrayList<>();
            if (arr.isArray()) {
                for (JsonNode u : arr) {
                    String id = u.path("id").asText("");
                    String email = u.path("email").asText(u.path("username").asText(""));
                    String first = u.path("firstName").asText("");
                    String last = u.path("lastName").asText("");
                    String nome = (first + " " + last).trim();
                    if (nome.isBlank()) {
                        nome = email;
                    }
                    boolean enabled = u.path("enabled").asBoolean(true);
                    lista.add(new UsuarioKeycloak(id, nome, email, enabled, List.of(role)));
                }
            }
            return lista;
        } catch (Exception e) {
            throw erro(500, "Erro ao processar lista de usuários do Keycloak.");
        }
    }

    public void atualizarStatusUsuario(String userId, boolean enabled) {
        if (userId == null || userId.isBlank()) {
            return;
        }
        String adminToken = obterTokenServico();
        HttpResponse<String> resp = sendJson("PUT", adminBase() + "/users/" + urlEncode(userId), adminToken,
                Map.of("enabled", enabled));
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw erro(502, "Não foi possível atualizar o status do usuário no Keycloak.");
        }
    }

    public void excluirUsuario(String userId) {
        if (userId == null || userId.isBlank()) {
            return;
        }
        String adminToken = obterTokenServico();
        HttpResponse<String> resp = sendDelete(adminBase() + "/users/" + urlEncode(userId), adminToken);
        if (resp.statusCode() != 204 && resp.statusCode() != 404) {
            throw erro(502, "Não foi possível remover o usuário no Keycloak.");
        }
    }

    private void atribuirRealmRole(String adminToken, String userId, String roleName) {
        HttpResponse<String> roleResp = sendGet(adminBase() + "/roles/" + urlEncode(roleName), adminToken);
        if (roleResp.statusCode() < 200 || roleResp.statusCode() >= 300) {
            throw erro(502, "Role " + roleName + " não encontrada no Keycloak.");
        }
        try {
            JsonNode roleObj = objectMapper.readTree(roleResp.body());
            Map<String, Object> roleRef = Map.of(
                    "id", roleObj.path("id").asText(),
                    "name", roleObj.path("name").asText());
            HttpResponse<String> mapResp = sendJson(
                    "POST",
                    adminBase() + "/users/" + urlEncode(userId) + "/role-mappings/realm",
                    adminToken,
                    List.of(roleRef));
            if (mapResp.statusCode() < 200 || mapResp.statusCode() >= 300) {
                throw erro(502, "Falha ao atribuir permissão " + roleName + " ao usuário.");
            }
        } catch (WebApplicationException e) {
            throw e;
        } catch (Exception e) {
            throw erro(500, "Falha ao processar role do Keycloak.");
        }
    }

    private String obterTokenServico() {
        if (keycloakAdminPassword != null && !keycloakAdminPassword.isBlank()) {
            Map<String, String> form = new LinkedHashMap<>();
            form.put("grant_type", "password");
            form.put("client_id", "admin-cli");
            form.put("username", keycloakAdminUsername);
            form.put("password", keycloakAdminPassword);

            HttpResponse<String> resp = postForm(baseLimpa() + "/realms/master/protocol/openid-connect/token", form);
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                return parseToken(resp.body()).accessToken();
            }
        }

        Map<String, String> form = new LinkedHashMap<>();
        form.put("grant_type", "client_credentials");
        form.put("client_id", clientId);
        form.put("client_secret", clientSecret);

        HttpResponse<String> resp = postForm(tokenEndpoint(), form);
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw erro(503, "Serviço de administração do Keycloak indisponível.");
        }
        return parseToken(resp.body()).accessToken();
    }

    private TokenPayload parseToken(String json) {
        try {
            JsonNode node = objectMapper.readTree(json);
            return new TokenPayload(
                    node.path("access_token").asText(""),
                    node.path("refresh_token").asText(""),
                    node.path("expires_in").asLong(300));
        } catch (Exception e) {
            throw erro(500, "Resposta inválida do servidor de autenticação.");
        }
    }

    private HttpResponse<String> postForm(String url, Map<String, String> form) {
        StringBuilder sb = new StringBuilder();
        for (var entry : form.entrySet()) {
            if (!sb.isEmpty()) {
                sb.append('&');
            }
            sb.append(urlEncode(entry.getKey())).append('=').append(urlEncode(entry.getValue()));
        }
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(sb.toString()))
                .build();
        return executar(req);
    }

    private HttpResponse<String> sendGet(String url, String bearer) {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + bearer)
                .GET()
                .build();
        return executar(req);
    }

    private HttpResponse<String> sendDelete(String url, String bearer) {
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + bearer)
                .DELETE()
                .build();
        return executar(req);
    }

    private HttpResponse<String> sendJson(String method, String url, String bearer, Object payload) {
        try {
            String json = objectMapper.writeValueAsString(payload);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + bearer)
                    .header("Content-Type", "application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString(json))
                    .build();
            return executar(req);
        } catch (WebApplicationException e) {
            throw e;
        } catch (Exception e) {
            throw erro(500, "Erro ao serializar requisição para o Keycloak.");
        }
    }

    private HttpResponse<String> executar(HttpRequest req) {
        try {
            return http.send(req, HttpResponse.BodyHandlers.ofString());
        } catch (Exception e) {
            throw erro(503, "Não foi possível conectar ao Keycloak em " + keycloakUrl);
        }
    }

    private String extrairMensagemKeycloak(String body, String padrao) {
        try {
            JsonNode n = objectMapper.readTree(body);
            if (n.hasNonNull("errorMessage")) {
                return n.get("errorMessage").asText();
            }
            if (n.hasNonNull("error_description")) {
                return n.get("error_description").asText();
            }
        } catch (Exception ignored) {
        }
        return padrao;
    }

    private String[] separarNome(String nomeCompleto, String fallback) {
        String limpo = nomeCompleto == null ? "" : nomeCompleto.trim();
        if (limpo.isBlank()) {
            limpo = fallback.split("@")[0];
        }
        int espaco = limpo.indexOf(' ');
        if (espaco < 0) {
            return new String[] { limpo, "" };
        }
        return new String[] { limpo.substring(0, espaco).trim(), limpo.substring(espaco + 1).trim() };
    }

    private String baseLimpa() {
        return keycloakUrl.endsWith("/") ? keycloakUrl.substring(0, keycloakUrl.length() - 1) : keycloakUrl;
    }

    private String tokenEndpoint() {
        return baseLimpa() + "/realms/" + realm + "/protocol/openid-connect/token";
    }

    private String logoutEndpoint() {
        return baseLimpa() + "/realms/" + realm + "/protocol/openid-connect/logout";
    }

    private String adminBase() {
        return baseLimpa() + "/admin/realms/" + realm;
    }

    private String urlEncode(String v) {
        return URLEncoder.encode(v == null ? "" : v, StandardCharsets.UTF_8);
    }

    private WebApplicationException erro(int status, String mensagem) {
        return new WebApplicationException(
                Response.status(status)
                        .type(MediaType.APPLICATION_JSON)
                        .entity(Map.of("message", mensagem))
                        .build());
    }
}

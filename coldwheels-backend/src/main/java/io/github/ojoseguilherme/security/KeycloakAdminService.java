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
import java.util.Optional;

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

    @ConfigProperty(name = "coldwheels.frontend", defaultValue = "http://localhost:4200")
    String frontendUrl;

    @ConfigProperty(name = "coldwheels.google.client-id")
    Optional<String> googleClientId;

    @ConfigProperty(name = "coldwheels.google.client-secret")
    Optional<String> googleClientSecret;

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

    private static final String GOOGLE_FLOW = "ColdWheels - primeiro acesso Google";
    private boolean googlePreparado;

    public record PerfilGoogle(String nome, String fotoUrl) {}

    public boolean googleConfigurado() {
        return googleClientId.map(s -> !s.isBlank()).orElse(false)
                && googleClientSecret.map(s -> !s.isBlank()).orElse(false);
    }

    public String montarUrlLoginGoogle(String codeChallenge, String state, String redirectUri, boolean vincular) {
        if (!googleConfigurado()) {
            throw erro(503, "Login com Google ainda não configurado. Informe CW_GOOGLE_CLIENT_ID e CW_GOOGLE_CLIENT_SECRET em keycloak-dev.env.");
        }
        String redirectLimpo = validarRedirectUri(redirectUri);
        if (codeChallenge == null || codeChallenge.isBlank() || state == null || state.isBlank()) {
            throw erro(400, "Parâmetros PKCE obrigatórios.");
        }

        prepararGoogle(redirectLimpo);

        return baseLimpa() + "/realms/" + realm + "/protocol/openid-connect/auth"
                + "?client_id=" + urlEncode(clientId)
                + "&response_type=code"
                + "&scope=" + urlEncode("openid profile email")
                + "&redirect_uri=" + urlEncode(redirectLimpo)
                + (vincular ? "&kc_action=idp_link%3Agoogle" : "&kc_idp_hint=google")
                + "&prompt=login"
                + "&code_challenge=" + urlEncode(codeChallenge.trim())
                + "&code_challenge_method=S256"
                + "&state=" + urlEncode(state.trim());
    }

    public TokenPayload trocarCodigoAutorizacao(String code, String codeVerifier, String redirectUri) {
        if (code == null || code.isBlank() || codeVerifier == null || codeVerifier.isBlank()) {
            throw erro(400, "Código de autorização e verificador PKCE são obrigatórios.");
        }
        String redirectLimpo = validarRedirectUri(redirectUri);

        Map<String, String> form = new LinkedHashMap<>();
        form.put("grant_type", "authorization_code");
        form.put("client_id", clientId);
        form.put("client_secret", clientSecret);
        form.put("code", code.trim());
        form.put("code_verifier", codeVerifier.trim());
        form.put("redirect_uri", redirectLimpo);

        HttpResponse<String> resp = postForm(tokenEndpoint(), form);
        if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
            throw erro(401, extrairMensagemKeycloak(resp.body(), "Não foi possível concluir o login com o Google."));
        }
        return parseToken(resp.body());
    }

    private String validarRedirectUri(String redirectUri) {
        String baseFront = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
        String esperado = baseFront + "/auth/callback";
        if (redirectUri == null || redirectUri.isBlank()) {
            return esperado;
        }
        String limpo = redirectUri.trim();
        if (!limpo.equals(esperado)) {
            throw erro(400, "URI de redirecionamento não permitida.");
        }
        return limpo;
    }

    private synchronized void prepararGoogle(String redirectUri) {
        if (googlePreparado) return;
        String admin = obterTokenMasterAdmin();
        if (admin == null) {
            throw erro(503, "O Keycloak precisa de um administrador configurado para ativar o Google.");
        }
        String root = adminBase();
        prepararIdentidadeVisual(root, admin);
        var clients = lerJson(sendGet(root + "/clients?clientId=" + urlEncode(clientId), admin));
        if (!clients.isArray() || clients.isEmpty()) {
            throw erro(503, "O cliente ColdWheels não está disponível no Keycloak.");
        }
        var cliente = (com.fasterxml.jackson.databind.node.ObjectNode) clients.get(0);
        String clientPath = root + "/clients/" + urlEncode(cliente.path("id").asText());
        var redirects = (com.fasterxml.jackson.databind.node.ArrayNode) cliente.withArray("redirectUris");
        if (java.util.stream.StreamSupport.stream(redirects.spliterator(), false)
                .noneMatch(item -> redirectUri.equals(item.asText()))) {
            redirects.add(redirectUri);
            exigirSucesso(sendJson("PUT", clientPath, admin, cliente));
        }

        prepararFluxoGoogle(root, admin);
        String providers = root + "/identity-provider/instances";
        String provider = providers + "/google";
        var existente = sendGet(provider, admin);
        var idp = existente.statusCode() == 404 ? objectMapper.createObjectNode()
                : (com.fasterxml.jackson.databind.node.ObjectNode) lerJson(existente);
        idp.put("alias", "google").put("displayName", "Google").put("providerId", "google")
                .put("enabled", true).put("trustEmail", true).put("storeToken", false)
                .put("addReadTokenRoleOnCreate", false).put("linkOnly", false).put("hideOnLogin", true)
                .put("firstBrokerLoginFlowAlias", GOOGLE_FLOW);
        idp.withObjectProperty("config")
                .put("clientId", googleClientId.orElseThrow().trim())
                .put("clientSecret", googleClientSecret.orElseThrow().trim())
                .put("defaultScope", "openid profile email").put("syncMode", "IMPORT")
                .put("validateSignature", "true").put("disableUserInfo", "false")
                .put("prompt", "select_account");
        exigirSucesso(sendJson(existente.statusCode() == 404 ? "POST" : "PUT",
                existente.statusCode() == 404 ? providers : provider, admin, idp));

        String idpMappers = provider + "/mappers";
        registrarMapper(idpMappers, admin, Map.of("name", "cw-google-name", "identityProviderAlias", "google",
                "identityProviderMapper", "google-user-attribute-mapper", "config",
                Map.of("syncMode", "FORCE", "jsonField", "name", "userAttribute", "cw_google_name")));
        registrarMapper(idpMappers, admin, Map.of("name", "cw-google-picture", "identityProviderAlias", "google",
                "identityProviderMapper", "google-user-attribute-mapper", "config",
                Map.of("syncMode", "FORCE", "jsonField", "picture", "userAttribute", "cw_google_picture")));
        registrarMapper(clientPath + "/protocol-mappers/models", admin, Map.of("name", "cw-login-provider",
                "protocol", "openid-connect", "protocolMapper", "oidc-usersessionmodel-note-mapper", "config",
                Map.of("user.session.note", "identity_provider", "claim.name", "cw_login_provider",
                        "jsonType.label", "String", "access.token.claim", "true")));
        registrarAtributoGoogle(clientPath, admin, "cw_google_name");
        registrarAtributoGoogle(clientPath, admin, "cw_google_picture");
        googlePreparado = true;
    }

    private void prepararIdentidadeVisual(String root, String admin) {
        var realmAtual = lerJson(sendGet(root, admin));
        if (!"coldwheels".equals(realmAtual.path("loginTheme").asText())) {
            exigirSucesso(sendJson("PUT", root, admin, Map.of("loginTheme", "coldwheels")));
        }

        // O Google pode fornecer apenas um nome. O sobrenome fica opcional sem alterar os outros campos.
        String perfil = root + "/users/profile";
        JsonNode config = lerJson(sendGet(perfil, admin));
        for (JsonNode atributo : config.path("attributes")) {
            if ("lastName".equals(atributo.path("name").asText()) && atributo.has("required")) {
                ((com.fasterxml.jackson.databind.node.ObjectNode) atributo).remove("required");
                exigirSucesso(sendJson("PUT", perfil, admin, config));
                break;
            }
        }
    }

    private void prepararFluxoGoogle(String root, String admin) {
        String flows = root + "/authentication/flows";
        String alias = urlEncode(GOOGLE_FLOW).replace("+", "%20");
        var existentes = lerJson(sendGet(flows, admin));
        boolean criado = java.util.stream.StreamSupport.stream(existentes.spliterator(), false)
                .anyMatch(flow -> GOOGLE_FLOW.equals(flow.path("alias").asText()));
        if (!criado) {
            exigirSucesso(sendJson("POST", flows + "/first%20broker%20login/copy", admin,
                    Map.of("newName", GOOGLE_FLOW)));
        }
        // A conta encontrada nunca é vinculada só por possuir o mesmo e-mail.
        for (JsonNode execucao : lerJson(sendGet(flows + "/" + alias + "/executions", admin))) {
            if ("idp-email-verification".equals(execucao.path("providerId").asText())
                    && !"DISABLED".equals(execucao.path("requirement").asText())) {
                ((com.fasterxml.jackson.databind.node.ObjectNode) execucao).put("requirement", "DISABLED");
                exigirSucesso(sendJson("PUT", flows + "/" + alias + "/executions", admin, execucao));
            }
        }
    }

    private void registrarMapper(String path, String admin, Map<String, Object> definicao) {
        for (JsonNode mapper : lerJson(sendGet(path, admin))) {
            if (definicao.get("name").equals(mapper.path("name").asText())) {
                var atualizado = new LinkedHashMap<>(definicao);
                atualizado.put("id", mapper.path("id").asText());
                exigirSucesso(sendJson("PUT", path + "/" + urlEncode(mapper.path("id").asText()), admin, atualizado));
                return;
            }
        }
        exigirSucesso(sendJson("POST", path, admin, definicao));
    }

    private void registrarAtributoGoogle(String clientPath, String admin, String atributo) {
        registrarMapper(clientPath + "/protocol-mappers/models", admin, Map.of("name", atributo,
                "protocol", "openid-connect", "protocolMapper", "oidc-usermodel-attribute-mapper", "config",
                Map.of("user.attribute", atributo, "claim.name", atributo, "jsonType.label", "String",
                        "userinfo.token.claim", "true", "access.token.claim", "false",
                        "id.token.claim", "false")));
    }

    public PerfilGoogle lerPerfilGoogle(String subject, String accessToken, boolean conferirVinculo) {
        if (conferirVinculo) {
            String user = adminBase() + "/users/" + urlEncode(subject);
            boolean vinculado = java.util.stream.StreamSupport.stream(
                    lerJson(sendGet(user + "/federated-identity", obterTokenServico())).spliterator(), false)
                    .anyMatch(item -> "google".equals(item.path("identityProvider").asText()));
            if (!vinculado) throw erro(409, "A conta ColdWheels ainda não está vinculada ao Google.");
        }
        var dados = lerJson(sendGet(baseLimpa() + "/realms/" + realm + "/protocol/openid-connect/userinfo", accessToken));
        if (!subject.equals(dados.path("sub").asText())) throw erro(502, "O perfil retornado pelo Keycloak é inválido.");
        return new PerfilGoogle(dados.path("cw_google_name").asText(""), dados.path("cw_google_picture").asText(""));
    }

    public boolean sessaoVeioDoGoogle(String accessToken) {
        return "google".equals(claims(accessToken).path("cw_login_provider").asText());
    }

    private JsonNode lerJson(HttpResponse<String> resposta) {
        exigirSucesso(resposta);
        try {
            return objectMapper.readTree(resposta.body());
        } catch (java.io.IOException e) {
            throw erro(502, "O Keycloak retornou uma resposta inválida.");
        }
    }

    private void exigirSucesso(HttpResponse<?> resposta) {
        if (resposta.statusCode() < 200 || resposta.statusCode() >= 300) {
            throw erro(503, "Não foi possível configurar ou consultar o Google no Keycloak (HTTP "
                    + resposta.statusCode() + ").");
        }
    }

    private String obterTokenMasterAdmin() {
        if (keycloakAdminPassword == null || keycloakAdminPassword.isBlank()) {
            return null;
        }
        Map<String, String> form = new LinkedHashMap<>();
        form.put("grant_type", "password");
        form.put("client_id", "admin-cli");
        form.put("username", keycloakAdminUsername);
        form.put("password", keycloakAdminPassword);
        HttpResponse<String> resp = postForm(baseLimpa() + "/realms/master/protocol/openid-connect/token", form);
        if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
            return parseToken(resp.body()).accessToken();
        }
        return null;
    }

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
            JsonNode claims = claims(accessToken);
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

    private JsonNode claims(String token) {
        try {
            // Exclusivo para tokens obtidos diretamente do endpoint autenticado do Keycloak.
            return objectMapper.readTree(Base64.getUrlDecoder().decode(token.split("\\.")[1]));
        } catch (Exception e) {
            throw erro(502, "Token inválido retornado pelo Keycloak.");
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
        List<UsuarioKeycloak> lista = new ArrayList<>();
        final int tamanhoPagina = 100;
        for (int inicio = 0; ; inicio += tamanhoPagina) {
            HttpResponse<String> resp = sendGet(adminBase() + "/roles/" + urlEncode(role)
                    + "/users?first=" + inicio + "&max=" + tamanhoPagina, adminToken);
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                throw erro(502, "Não foi possível consultar usuários no Keycloak.");
            }
            try {
                JsonNode arr = objectMapper.readTree(resp.body());
                if (!arr.isArray()) throw erro(502, "Resposta de usuários inválida no Keycloak.");
                for (JsonNode u : arr) {
                    String id = u.path("id").asText("");
                    String email = u.path("email").asText(u.path("username").asText(""));
                    String nome = (u.path("firstName").asText("") + " " + u.path("lastName").asText("")).trim();
                    lista.add(new UsuarioKeycloak(id, nome.isBlank() ? email : nome, email,
                            u.path("enabled").asBoolean(true), List.of(role)));
                }
                if (arr.size() < tamanhoPagina) return lista;
            } catch (com.fasterxml.jackson.core.JsonProcessingException e) {
                throw erro(502, "Erro ao processar lista de usuários do Keycloak.");
            }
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

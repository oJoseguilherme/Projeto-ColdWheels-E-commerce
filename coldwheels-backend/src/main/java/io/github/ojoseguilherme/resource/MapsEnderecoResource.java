package io.github.ojoseguilherme.resource;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.security.RolesAllowed;
import jakarta.inject.Inject;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.ws.rs.*;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;

import java.io.IOException;
import java.net.URI;
import java.net.URLDecoder;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Path("/enderecos/maps")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
@RolesAllowed({"CLIENTE", "ADMIN"})
public class MapsEnderecoResource {

    private static final Set<String> HOSTS_PERMITIDOS = Set.of(
            "maps.app.goo.gl",
            "goo.gl",
            "google.com",
            "www.google.com",
            "maps.google.com",
            "google.com.br",
            "www.google.com.br",
            "maps.google.com.br",
            "consent.google.com"
    );

    private static final Pattern URL_PATTERN = Pattern.compile("https?://\\S+");
    private static final Pattern COORD_DIRETA = Pattern.compile("^\\s*(-?\\d{1,2}\\.\\d+)\\s*,\\s*(-?\\d{1,3}\\.\\d+)\\s*$");
    private static final Pattern PIN_3D_4D = Pattern.compile("!3d(-?\\d+\\.\\d+)!4d(-?\\d+\\.\\d+)");
    private static final Pattern AT_COORD = Pattern.compile("@(-?\\d+\\.\\d+),(-?\\d+\\.\\d+)");
    private static final Pattern QUERY_COORD = Pattern.compile("[?&](?:q|ll|query|center)=(-?\\d+\\.\\d+)(?:%2C|,)(-?\\d+\\.\\d+)");
    private static final Pattern PLACE_NOME = Pattern.compile("/maps/place/([^/@?]+)");

    private static final Map<String, String> ESTADOS_UF = Map.ofEntries(
            Map.entry("acre", "AC"), Map.entry("alagoas", "AL"), Map.entry("amapa", "AP"), Map.entry("amapá", "AP"),
            Map.entry("amazonas", "AM"), Map.entry("bahia", "BA"), Map.entry("ceara", "CE"), Map.entry("ceará", "CE"),
            Map.entry("distrito federal", "DF"), Map.entry("espirito santo", "ES"), Map.entry("espírito santo", "ES"),
            Map.entry("goias", "GO"), Map.entry("goiás", "GO"), Map.entry("maranhao", "MA"), Map.entry("maranhão", "MA"),
            Map.entry("mato grosso", "MT"), Map.entry("mato grosso do sul", "MS"), Map.entry("minas gerais", "MG"),
            Map.entry("para", "PA"), Map.entry("pará", "PA"), Map.entry("paraiba", "PB"), Map.entry("paraíba", "PB"),
            Map.entry("parana", "PR"), Map.entry("paraná", "PR"), Map.entry("pernambuco", "PE"), Map.entry("piaui", "PI"),
            Map.entry("piauí", "PI"), Map.entry("rio de janeiro", "RJ"), Map.entry("rio grande do norte", "RN"),
            Map.entry("rio grande do sul", "RS"), Map.entry("rondonia", "RO"), Map.entry("rondônia", "RO"),
            Map.entry("roraima", "RR"), Map.entry("santa catarina", "SC"), Map.entry("sao paulo", "SP"),
            Map.entry("são paulo", "SP"), Map.entry("sergipe", "SE"), Map.entry("tocantins", "TO")
    );

    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .followRedirects(HttpClient.Redirect.NEVER)
            .build();

    @Inject
    ObjectMapper json;

    public record ResolverMapsRequest(@NotBlank String url) {}

    public record EnderecoMapsResponse(
            String nomeLocal,
            String cep,
            String logradouro,
            String numero,
            String bairro,
            String cidade,
            String uf,
            Double latitude,
            Double longitude
    ) {}

    @POST
    public EnderecoMapsResponse resolver(@Valid @NotNull ResolverMapsRequest req) {
        String entrada = req.url().trim();
        double[] coords = extrairCoordenadasDiretas(entrada);
        String nomeExtraido = null;

        if (coords == null) {
            String urlInicial = extrairUrl(entrada);
            if (urlInicial == null) {
                throw badRequest("Cole um link válido do Google Maps (ex: https://maps.app.goo.gl/...).");
            }
            String urlFinal = expandirRedirecionamentos(urlInicial);
            coords = extrairCoordenadasDaUrl(urlFinal);
            nomeExtraido = extrairNomePlace(urlFinal);

            if (coords == null && nomeExtraido != null && !nomeExtraido.isBlank()) {
                JsonNode busca = buscarNominatimPorTexto(nomeExtraido);
                if (busca != null) {
                    return montarResposta(busca, nomeExtraido);
                }
            }
        }

        if (coords == null) {
            throw badRequest("Não foi possível identificar a localização nesse link. Tente copiar o link em Compartilhar no Google Maps.");
        }

        JsonNode reverso = buscarNominatimReverso(coords[0], coords[1]);
        if (reverso == null) {
            throw badRequest("Não foi possível obter o endereço para esse ponto do mapa.");
        }
        return montarResposta(reverso, nomeExtraido);
    }

    @GET
    @Path("/reverso")
    public EnderecoMapsResponse reverso(@QueryParam("lat") Double lat, @QueryParam("lon") Double lon) {
        if (lat == null || lon == null || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
            throw badRequest("Coordenadas inválidas.");
        }
        JsonNode reverso = buscarNominatimReverso(lat, lon);
        if (reverso == null) {
            throw badRequest("Não foi possível obter o endereço para esse ponto do mapa.");
        }
        return montarResposta(reverso, null);
    }

    private String extrairUrl(String texto) {
        Matcher m = URL_PATTERN.matcher(texto);
        if (!m.find()) return null;
        return m.group().replaceAll("[),.;]+$", "");
    }

    private double[] extrairCoordenadasDiretas(String texto) {
        Matcher m = COORD_DIRETA.matcher(texto);
        if (!m.matches()) return null;
        return validarCoords(m.group(1), m.group(2));
    }

    private double[] extrairCoordenadasDaUrl(String url) {
        for (Pattern p : new Pattern[]{PIN_3D_4D, AT_COORD, QUERY_COORD}) {
            Matcher m = p.matcher(url);
            if (m.find()) {
                double[] coords = validarCoords(m.group(1), m.group(2));
                if (coords != null) return coords;
            }
        }
        return null;
    }

    private double[] validarCoords(String latStr, String lonStr) {
        try {
            double lat = Double.parseDouble(latStr);
            double lon = Double.parseDouble(lonStr);
            if (lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180) {
                return new double[]{lat, lon};
            }
        } catch (NumberFormatException ignored) {
        }
        return null;
    }

    private String extrairNomePlace(String url) {
        Matcher m = PLACE_NOME.matcher(url);
        if (!m.find()) return null;
        try {
            return URLDecoder.decode(m.group(1).replace('+', ' '), StandardCharsets.UTF_8).trim();
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private String expandirRedirecionamentos(String urlInicial) {
        URI atual = validarUriPermitida(urlInicial);
        for (int i = 0; i < 6; i++) {
            if (extrairCoordenadasDaUrl(atual.toString()) != null && !"maps.app.goo.gl".equalsIgnoreCase(atual.getHost())) {
                return atual.toString();
            }
            try {
                HttpRequest request = HttpRequest.newBuilder(atual)
                        .timeout(Duration.ofSeconds(6))
                        .header("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ColdWheels/1.0")
                        .GET()
                        .build();
                HttpResponse<String> resp = http.send(request, HttpResponse.BodyHandlers.ofString());
                int code = resp.statusCode();
                if (code >= 300 && code < 400) {
                    String loc = resp.headers().firstValue("location").orElse(null);
                    if (loc == null || loc.isBlank()) break;
                    atual = validarUriPermitida(atual.resolve(loc).toString());
                    continue;
                }
                if (extrairCoordenadasDaUrl(atual.toString()) == null && resp.body() != null) {
                    double[] doBody = extrairCoordenadasDaUrl(resp.body());
                    if (doBody != null) {
                        return atual + "#@" + doBody[0] + "," + doBody[1];
                    }
                }
                break;
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw badRequest("Tempo esgotado ao ler o link do Google Maps.");
            } catch (IOException e) {
                throw badRequest("Não foi possível acessar o link do Google Maps.");
            }
        }
        return atual.toString();
    }

    private URI validarUriPermitida(String raw) {
        try {
            URI uri = URI.create(raw);
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (scheme == null || (!"https".equalsIgnoreCase(scheme) && !"http".equalsIgnoreCase(scheme))
                    || host == null || !HOSTS_PERMITIDOS.contains(host.toLowerCase(Locale.ROOT))) {
                throw badRequest("Use apenas links oficiais do Google Maps (maps.app.goo.gl ou google.com/maps).");
            }
            return uri;
        } catch (IllegalArgumentException e) {
            throw badRequest("Link do Google Maps inválido.");
        }
    }

    private JsonNode buscarNominatimReverso(double lat, double lon) {
        String url = String.format(Locale.ROOT,
                "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=%.6f&lon=%.6f&addressdetails=1&accept-language=pt-BR",
                lat, lon);
        return consultarNominatim(url);
    }

    private JsonNode buscarNominatimPorTexto(String texto) {
        String url = "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=br&addressdetails=1&accept-language=pt-BR&q="
                + URLEncoder.encode(texto, StandardCharsets.UTF_8);
        JsonNode root = consultarNominatim(url);
        return root != null && root.isArray() && !root.isEmpty() ? root.get(0) : null;
    }

    private JsonNode consultarNominatim(String url) {
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(7))
                    .header("User-Agent", "ColdWheels/1.0 (contato@coldwheels.local)")
                    .header("Accept", "application/json")
                    .GET()
                    .build();
            HttpResponse<String> resp = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) return null;
            return json.readTree(resp.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        } catch (IOException e) {
            return null;
        }
    }

    private EnderecoMapsResponse montarResposta(JsonNode node, String nomeFallback) {
        JsonNode addr = node.path("address");
        String nomeLocal = primeiroPreenchido(nomeFallback, texto(node, "name"), texto(addr, "amenity"), texto(addr, "building"));
        String cep = texto(addr, "postcode");
        String logradouro = primeiroPreenchido(
                texto(addr, "road"),
                texto(addr, "pedestrian"),
                texto(addr, "footway"),
                texto(addr, "residential"),
                nomeLocal
        );
        String numero = primeiroPreenchido(texto(addr, "house_number"), "S/N");
        String bairro = primeiroPreenchido(
                texto(addr, "suburb"),
                texto(addr, "neighbourhood"),
                texto(addr, "quarter"),
                texto(addr, "city_district"),
                "Centro"
        );
        String cidade = primeiroPreenchido(
                texto(addr, "city"),
                texto(addr, "town"),
                texto(addr, "municipality"),
                texto(addr, "village")
        );
        String uf = resolverUf(addr);
        Double lat = parseDouble(node.path("lat").asText(null));
        Double lon = parseDouble(node.path("lon").asText(null));

        return new EnderecoMapsResponse(nomeLocal, cep, logradouro, numero, bairro, cidade, uf, lat, lon);
    }

    private String resolverUf(JsonNode addr) {
        String iso = texto(addr, "ISO3166-2-lvl4");
        if (iso.length() == 5 && iso.startsWith("BR-")) {
            return iso.substring(3).toUpperCase(Locale.ROOT);
        }
        String estado = texto(addr, "state").toLowerCase(Locale.ROOT);
        if (ESTADOS_UF.containsKey(estado)) {
            return ESTADOS_UF.get(estado);
        }
        return estado.length() == 2 ? estado.toUpperCase(Locale.ROOT) : "";
    }

    private String texto(JsonNode node, String campo) {
        String v = node.path(campo).asText("");
        return v == null ? "" : v.trim();
    }

    private String primeiroPreenchido(String... valores) {
        for (String v : valores) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return "";
    }

    private Double parseDouble(String v) {
        if (v == null || v.isBlank()) return null;
        try { return Double.parseDouble(v); } catch (NumberFormatException e) { return null; }
    }

    private WebApplicationException badRequest(String msg) {
        return new WebApplicationException(Response.status(Response.Status.BAD_REQUEST)
                .entity(Map.of("erro", msg)).build());
    }
}

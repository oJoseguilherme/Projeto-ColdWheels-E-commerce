package io.github.ojoseguilherme.service;

import jakarta.persistence.LockModeType;
import java.security.SecureRandom;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.eclipse.microprofile.config.inject.ConfigProperty;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Base64;

import io.github.ojoseguilherme.dto.AtualizarLocalizacaoRequestDTO;
import io.github.ojoseguilherme.dto.LinkEntregadorResponseDTO;
import io.github.ojoseguilherme.dto.RastreamentoResponseDTO;
import io.github.ojoseguilherme.exception.BusinessValidationException;
import io.github.ojoseguilherme.exception.ResourceNotFoundException;
import io.github.ojoseguilherme.model.Pedido;
import io.github.ojoseguilherme.model.RastreamentoEntrega;
import io.github.ojoseguilherme.repository.PedidoRepository;
import io.github.ojoseguilherme.repository.RastreamentoEntregaRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.ForbiddenException;

@ApplicationScoped
public class RastreamentoEntregaService {

    private static final SecureRandom RANDOM = new SecureRandom();
    private static final int MAX_TENTATIVAS = 5;
    @ConfigProperty(name = "coldwheels.entrega.segredo")
    String segredoEntrega;

    private static final long VALIDADE_HORAS = 12L;
    private static final DateTimeFormatter ISO = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    @Inject
    PedidoRepository pedidoRepository;

    @Inject
    RastreamentoEntregaRepository rastreamentoRepository;

    @Transactional
    public LinkEntregadorResponseDTO iniciarOuGerarLink(Long pedidoId) {
        Pedido pedido = pedidoRepository.findByIdOptional(pedidoId, LockModeType.PESSIMISTIC_WRITE)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado com id: " + pedidoId));

        if (pedido.getValores() != null && "PENDENTE".equals(pedido.getStatus())) {
            throw new BusinessValidationException("Confirme o pagamento antes de iniciar a entrega.");
        }
        if ("ENTREGUE".equalsIgnoreCase(pedido.getStatus()) || "CANCELADO".equalsIgnoreCase(pedido.getStatus())) {
            throw new BusinessValidationException(
                    "Não é possível iniciar rastreamento para um pedido com status " + pedido.getStatus() + ".");
        }

        if (pedido.getKeycloakSubject() == null
                && (pedido.getCliente() == null || pedido.getCliente().getKeycloakSubject() == null)) {
            throw new BusinessValidationException("O pedido precisa estar associado a uma conta de cliente para confirmar a entrega.");
        }
        LocalDateTime agora = LocalDateTime.now();
        RastreamentoEntrega rastreamento = rastreamentoRepository.findByPedidoId(pedidoId)
                .orElseGet(() -> {
                    RastreamentoEntrega novo = new RastreamentoEntrega();
                    novo.setPedido(pedido);
                    return novo;
                });

        rastreamento.setTokenEntregador(gerarTokenSeguro());
        rastreamento.setStatusCompartilhamento("ATIVO");
        rastreamento.setExpiraEm(agora.plusHours(VALIDADE_HORAS));
        rastreamento.setConcluidoEm(null);
        rastreamento.zerarTentativasCodigo();
        rastreamento.setLatitude(null);
        rastreamento.setLongitude(null);
        rastreamento.setPrecisaoMetros(null);
        rastreamento.setUltimaAtualizacao(null);

        pedido.setStatus("ENVIADO");

        if (rastreamento.getId() == null) {
            rastreamentoRepository.persist(rastreamento);
        }

        return toLinkDTO(rastreamento);
    }

    @Transactional
    public LinkEntregadorResponseDTO obterLinkAdmin(Long pedidoId) {
        RastreamentoEntrega rastreamento = rastreamentoRepository.findByPedidoId(pedidoId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Rastreamento ainda não foi iniciado para o pedido " + pedidoId + "."));
        return toLinkDTO(rastreamento);
    }

    @Transactional
    public RastreamentoResponseDTO revogar(Long pedidoId) {
        bloquearPedido(pedidoId);
        RastreamentoEntrega rastreamento = rastreamentoRepository.findByPedidoId(pedidoId)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Rastreamento não encontrado para o pedido " + pedidoId + "."));

        rastreamento.setStatusCompartilhamento("REVOGADO");
        rastreamento.setConcluidoEm(LocalDateTime.now());
        rastreamento.setTokenEntregador("rev_" + gerarTokenSeguro());
        return toResponseDTO(rastreamento);
    }

    @Transactional
    public void encerrarSeExistir(Long pedidoId, String motivoStatus) {
        rastreamentoRepository.findByPedidoId(pedidoId).ifPresent(r -> {
            if ("ATIVO".equalsIgnoreCase(r.getStatusCompartilhamento())) {
                r.setStatusCompartilhamento(motivoStatus);
                r.setConcluidoEm(LocalDateTime.now());
                r.setTokenEntregador("inv_" + gerarTokenSeguro());
            }
        });
    }

    @Transactional
    public RastreamentoResponseDTO consultarPorToken(String token) {
        RastreamentoEntrega rastreamento = validarTokenAtivo(token, false);
        return toResponseDTO(rastreamento);
    }

    @Transactional
    public RastreamentoResponseDTO atualizarLocalizacao(String token, AtualizarLocalizacaoRequestDTO dto) {
        if (dto == null || dto.latitude() == null || dto.longitude() == null) {
            throw new BusinessValidationException("Coordenadas inválidas.");
        }
        if (Double.isNaN(dto.latitude()) || Double.isInfinite(dto.latitude())
                || Double.isNaN(dto.longitude()) || Double.isInfinite(dto.longitude())) {
            throw new BusinessValidationException("Coordenadas numéricas inválidas.");
        }

        RastreamentoEntrega rastreamento = validarTokenAtivo(token, true);
        rastreamento.setLatitude(dto.latitude());
        rastreamento.setLongitude(dto.longitude());
        rastreamento.setPrecisaoMetros(dto.precisaoMetros());
        rastreamento.setUltimaAtualizacao(LocalDateTime.now());
        return toResponseDTO(rastreamento);
    }

    @Transactional(dontRollbackOn = BusinessValidationException.class)
    public RastreamentoResponseDTO concluirPorToken(String token, String codigo) {
        RastreamentoEntrega rastreamento = validarTokenAtivo(token, true);
        if (rastreamento.getTentativasCodigo() >= MAX_TENTATIVAS) {
            throw new BusinessValidationException("Código bloqueado. Solicite à loja um novo link de entrega.");
        }
        if (!MessageDigest.isEqual(codigo(rastreamento).getBytes(StandardCharsets.UTF_8), codigo.getBytes(StandardCharsets.UTF_8))) {
            rastreamento.registrarTentativaCodigo();
            throw new BusinessValidationException(rastreamento.getTentativasCodigo() >= MAX_TENTATIVAS
                    ? "Código bloqueado. Solicite à loja um novo link de entrega." : "Código de entrega incorreto.");
        }
        LocalDateTime agora = LocalDateTime.now();

        rastreamento.setStatusCompartilhamento("CONCLUIDO");
        rastreamento.setConcluidoEm(agora);
        rastreamento.setTokenEntregador("done_" + gerarTokenSeguro());

        Pedido pedido = rastreamento.getPedido();
        if (pedido != null) {
            pedido.setStatus("ENTREGUE");
        }

        return toResponseDTO(rastreamento);
    }

    @Transactional
    public RastreamentoResponseDTO consultarParaUsuario(Long pedidoId, String subject, boolean isAdmin) {
        Pedido pedido = pedidoRepository.findByIdOptional(pedidoId)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado com id: " + pedidoId));

        verificarDono(pedido, subject, isAdmin);
        return rastreamentoRepository.findByPedidoId(pedidoId)
                .map(r -> toResponseDTO(r, enderecoDestino(pedido)))
                .orElseGet(() -> new RastreamentoResponseDTO(
                        pedido.getId(),
                        pedido.getNumeroPedido(),
                        pedido.getStatus(),
                        "NAO_INICIADO",
                        false,
                        null,
                        null,
                        null,
                        null,
                        null,
                        pedido.getLatitudeDestino(), pedido.getLongitudeDestino(), enderecoDestino(pedido),
                        null
                ));
    }

    @Transactional
    public String codigoParaDono(Long pedidoId, String subject) {
        Pedido pedido = bloquearPedido(pedidoId);
        verificarDono(pedido, subject, false);
        RastreamentoEntrega r = rastreamentoRepository.findByPedidoId(pedidoId)
                .orElseThrow(() -> new ResourceNotFoundException("Rastreamento não iniciado."));
        if (r.getTentativasCodigo() >= MAX_TENTATIVAS) {
            throw new BusinessValidationException("Código bloqueado. Solicite à loja um novo link de entrega.");
        }
        return codigo(validarTokenAtivo(r.getTokenEntregador(), false));
    }

    @Transactional
    public RastreamentoResponseDTO salvarDestino(Long pedidoId, String subject, boolean admin, AtualizarLocalizacaoRequestDTO dto) {
        Pedido pedido = bloquearPedido(pedidoId);
        verificarDono(pedido, subject, admin);
        if ("ENTREGUE".equals(pedido.getStatus()) || "CANCELADO".equals(pedido.getStatus())) {
            throw new BusinessValidationException("O pedido já foi encerrado.");
        }
        if (!Double.isFinite(dto.latitude()) || !Double.isFinite(dto.longitude())) {
            throw new BusinessValidationException("Coordenadas inválidas.");
        }
        pedido.definirDestino(dto.latitude(), dto.longitude());
        return consultarParaUsuario(pedidoId, subject, admin);
    }

    private Pedido bloquearPedido(Long id) {
        return pedidoRepository.findByIdOptional(id, LockModeType.PESSIMISTIC_WRITE)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado."));
    }

    private void verificarDono(Pedido pedido, String subject, boolean admin) {
        String dono = pedido.getKeycloakSubject();
        if (dono == null && pedido.getCliente() != null) dono = pedido.getCliente().getKeycloakSubject();
        if (!admin && (subject == null || !subject.equals(dono))) throw new ForbiddenException();
    }

    private String codigo(RastreamentoEntrega r) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(segredoEntrega.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] digest = mac.doFinal(("entrega:" + r.getTokenEntregador()).getBytes(StandardCharsets.UTF_8));
            int valor = Math.floorMod(ByteBuffer.wrap(digest).getInt(), 1_000_000);
            return String.format(Locale.ROOT, "%06d", valor);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("Falha ao gerar código de entrega.", e);
        }
    }

    private RastreamentoEntrega validarTokenAtivo(String token, boolean escrita) {
        if (token == null || token.isBlank() || token.startsWith("rev_") || token.startsWith("done_") || token.startsWith("inv_")) {
            throw new ResourceNotFoundException("Link de entrega inválido ou já encerrado.");
        }

        RastreamentoEntrega rastreamento = rastreamentoRepository.findByTokenEntregador(token.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Link de entrega inválido ou revogado."));

        if (escrita) {
            bloquearPedido(rastreamento.getPedido().getId());
            rastreamentoRepository.getEntityManager().refresh(rastreamento);
            if (!token.trim().equals(rastreamento.getTokenEntregador())) {
                throw new ResourceNotFoundException("Link de entrega inválido ou revogado.");
            }
        }

        if (!"ATIVO".equals(statusCompartilhamento(rastreamento))) {
            throw new BusinessValidationException(
                    "Este link de rastreamento não está mais ativo (" + statusCompartilhamento(rastreamento) + ").");
        }

        if (!"ENVIADO".equals(rastreamento.getPedido().getStatus())) {
            throw new BusinessValidationException("Este pedido não está em entrega.");
        }

        return rastreamento;
    }

    private String statusCompartilhamento(RastreamentoEntrega r) {
        if ("ATIVO".equals(r.getStatusCompartilhamento()) && r.getExpiraEm() != null
                && LocalDateTime.now().isAfter(r.getExpiraEm())) return "EXPIRADO";
        return r.getStatusCompartilhamento();
    }

    private String gerarTokenSeguro() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private LinkEntregadorResponseDTO toLinkDTO(RastreamentoEntrega r) {
        Pedido p = r.getPedido();
        boolean ativo = "ATIVO".equals(statusCompartilhamento(r));
        return new LinkEntregadorResponseDTO(
                p != null ? p.getId() : null,
                p != null ? p.getNumeroPedido() : "",
                p != null ? p.getStatus() : "",
                statusCompartilhamento(r),
                ativo ? r.getTokenEntregador() : null,
                r.getExpiraEm() != null ? r.getExpiraEm().format(ISO) : null,
                ativo
        );
    }

    private String enderecoDestino(Pedido pedido) {
        var endereco = pedido.getEnderecoEntrega();
        if (endereco == null) return null;
        return "%s, %s · %s · %s/%s".formatted(endereco.logradouro(), endereco.numero(),
                endereco.bairro(), endereco.cidade(), endereco.uf());
    }

    private RastreamentoResponseDTO toResponseDTO(RastreamentoEntrega r) {
        return toResponseDTO(r, null);
    }

    private RastreamentoResponseDTO toResponseDTO(RastreamentoEntrega r, String endereco) {
        Pedido p = r.getPedido();
        boolean ativo = "ATIVO".equals(statusCompartilhamento(r));
        return new RastreamentoResponseDTO(
                p != null ? p.getId() : null,
                p != null ? p.getNumeroPedido() : "",
                p != null ? p.getStatus() : "",
                statusCompartilhamento(r),
                ativo,
                ativo ? r.getLatitude() : null,
                ativo ? r.getLongitude() : null,
                ativo ? r.getPrecisaoMetros() : null,
                ativo && r.getUltimaAtualizacao() != null ? r.getUltimaAtualizacao().format(ISO) : null,
                r.getConcluidoEm() != null ? r.getConcluidoEm().format(ISO) : null,
                p != null ? p.getLatitudeDestino() : null,
                p != null ? p.getLongitudeDestino() : null,
                endereco,
                r.getExpiraEm() != null ? r.getExpiraEm().format(ISO) : null
        );
    }
}

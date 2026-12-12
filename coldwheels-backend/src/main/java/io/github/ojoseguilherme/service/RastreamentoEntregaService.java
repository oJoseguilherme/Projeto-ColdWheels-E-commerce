package io.github.ojoseguilherme.service;

import jakarta.persistence.LockModeType;
import java.security.SecureRandom;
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
        verificarExpiracao(rastreamento);
        return toLinkDTO(rastreamento);
    }

    @Transactional
    public RastreamentoResponseDTO revogar(Long pedidoId) {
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
        RastreamentoEntrega rastreamento = validarTokenAtivo(token);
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

        RastreamentoEntrega rastreamento = validarTokenAtivo(token);
        rastreamento.setLatitude(dto.latitude());
        rastreamento.setLongitude(dto.longitude());
        rastreamento.setPrecisaoMetros(dto.precisaoMetros());
        rastreamento.setUltimaAtualizacao(LocalDateTime.now());
        return toResponseDTO(rastreamento);
    }

    @Transactional
    public RastreamentoResponseDTO concluirPorToken(String token) {
        RastreamentoEntrega rastreamento = validarTokenAtivo(token);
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

        if (!isAdmin) {
            boolean donoDireto = subject != null && subject.equals(pedido.getKeycloakSubject());
            String donoCliente = (pedido.getCliente() != null) ? pedido.getCliente().getKeycloakSubject() : null;
            if (!donoDireto && (subject == null || donoCliente == null || !subject.equals(donoCliente))) {
                throw new ForbiddenException("Você não tem permissão para consultar o rastreamento deste pedido.");
            }
        }

        return rastreamentoRepository.findByPedidoId(pedidoId)
                .map(r -> {
                    verificarExpiracao(r);
                    return toResponseDTO(r);
                })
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
                        null
                ));
    }

    private RastreamentoEntrega validarTokenAtivo(String token) {
        if (token == null || token.isBlank() || token.startsWith("rev_") || token.startsWith("done_") || token.startsWith("inv_")) {
            throw new ResourceNotFoundException("Link de entrega inválido ou já encerrado.");
        }

        RastreamentoEntrega rastreamento = rastreamentoRepository.findByTokenEntregador(token.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Link de entrega inválido ou revogado."));

        verificarExpiracao(rastreamento);

        if (!"ATIVO".equalsIgnoreCase(rastreamento.getStatusCompartilhamento())) {
            throw new BusinessValidationException(
                    "Este link de rastreamento não está mais ativo (" + rastreamento.getStatusCompartilhamento() + ").");
        }

        Pedido pedido = rastreamento.getPedido();
        if (pedido != null && ("ENTREGUE".equalsIgnoreCase(pedido.getStatus())
                || "CANCELADO".equalsIgnoreCase(pedido.getStatus()))) {
            rastreamento.setStatusCompartilhamento("CONCLUIDO");
            rastreamento.setConcluidoEm(LocalDateTime.now());
            rastreamento.setTokenEntregador("inv_" + gerarTokenSeguro());
            throw new BusinessValidationException("Este pedido já foi finalizado (" + pedido.getStatus() + ").");
        }

        return rastreamento;
    }

    private void verificarExpiracao(RastreamentoEntrega rastreamento) {
        if ("ATIVO".equalsIgnoreCase(rastreamento.getStatusCompartilhamento())
                && rastreamento.getExpiraEm() != null
                && LocalDateTime.now().isAfter(rastreamento.getExpiraEm())) {
            rastreamento.setStatusCompartilhamento("EXPIRADO");
            rastreamento.setConcluidoEm(LocalDateTime.now());
        }
    }

    private String gerarTokenSeguro() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private LinkEntregadorResponseDTO toLinkDTO(RastreamentoEntrega r) {
        Pedido p = r.getPedido();
        boolean ativo = "ATIVO".equalsIgnoreCase(r.getStatusCompartilhamento());
        return new LinkEntregadorResponseDTO(
                p != null ? p.getId() : null,
                p != null ? p.getNumeroPedido() : "",
                p != null ? p.getStatus() : "",
                r.getStatusCompartilhamento(),
                ativo ? r.getTokenEntregador() : null,
                r.getExpiraEm() != null ? r.getExpiraEm().format(ISO) : null,
                ativo
        );
    }

    private RastreamentoResponseDTO toResponseDTO(RastreamentoEntrega r) {
        Pedido p = r.getPedido();
        boolean ativo = "ATIVO".equalsIgnoreCase(r.getStatusCompartilhamento());
        return new RastreamentoResponseDTO(
                p != null ? p.getId() : null,
                p != null ? p.getNumeroPedido() : "",
                p != null ? p.getStatus() : "",
                r.getStatusCompartilhamento(),
                ativo,
                r.getLatitude(),
                r.getLongitude(),
                r.getPrecisaoMetros(),
                r.getUltimaAtualizacao() != null ? r.getUltimaAtualizacao().format(ISO) : null,
                r.getConcluidoEm() != null ? r.getConcluidoEm().format(ISO) : null,
                r.getExpiraEm() != null ? r.getExpiraEm().format(ISO) : null
        );
    }
}

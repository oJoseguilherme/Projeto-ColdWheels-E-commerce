package io.github.ojoseguilherme.service;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Comparator;
import java.util.Locale;
import java.util.UUID;
import io.github.ojoseguilherme.model.ValoresCheckout;
import jakarta.persistence.LockModeType;

import io.github.ojoseguilherme.dto.ItemPedidoRequestDTO;
import io.github.ojoseguilherme.dto.ItemPedidoResponseDTO;
import io.github.ojoseguilherme.dto.PedidoRequestDTO;
import io.github.ojoseguilherme.dto.CheckoutRequestDTO;
import io.github.ojoseguilherme.dto.PedidoResponseDTO;
import io.github.ojoseguilherme.dto.StatusPedidoRequestDTO;
import io.github.ojoseguilherme.exception.BusinessValidationException;
import io.github.ojoseguilherme.exception.DuplicateResourceException;
import io.github.ojoseguilherme.exception.ResourceNotFoundException;
import io.github.ojoseguilherme.model.Carrinho;
import io.github.ojoseguilherme.model.Cliente;
import io.github.ojoseguilherme.model.ItemPedido;
import io.github.ojoseguilherme.model.Pedido;
import io.github.ojoseguilherme.model.Pista;
import io.github.ojoseguilherme.repository.CarrinhoRepository;
import io.github.ojoseguilherme.repository.ClienteRepository;
import io.github.ojoseguilherme.repository.PedidoRepository;
import io.github.ojoseguilherme.repository.PistaRepository;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import jakarta.ws.rs.ForbiddenException;

@ApplicationScoped
public class PedidoServiceImpl implements PedidoService {

    @Inject EnderecosLoja enderecos;
    @Inject PagamentoPix pix;
    @Inject EstoquePedido estoquePedido;

    @Inject
    PedidoRepository pedidoRepository;

    @Inject
    ClienteRepository clienteRepository;

    @Inject
    CarrinhoRepository carrinhoRepository;

    @Inject
    PistaRepository pistaRepository;

    @Inject
    RastreamentoEntregaService rastreamentoEntregaService;

    @Override
    @Transactional
    public List<PedidoResponseDTO> listarTodos(String termo, String status) {
        List<Pedido> pedidos = pedidoRepository.listAll();

        if (status != null && !status.trim().isEmpty() && !"TODOS".equalsIgnoreCase(status)) {
            pedidos = pedidos.stream()
                    .filter(p -> p.getStatus().equalsIgnoreCase(status))
                    .toList();
        }

        if (termo != null && !termo.trim().isEmpty()) {
            String t = termo.toLowerCase().trim();
            pedidos = pedidos.stream()
                    .filter(p -> {
                        String num = p.getNumeroPedido() != null ? p.getNumeroPedido().toLowerCase() : "";
                        String nomeCli = (p.getCliente() != null && p.getCliente().getPessoa() != null)
                                ? p.getCliente().getPessoa().getNome().toLowerCase() : "";
                        String emailCli = (p.getCliente() != null && p.getCliente().getPessoa() != null)
                                ? p.getCliente().getPessoa().getEmail().toLowerCase() : "";
                        return num.contains(t) || nomeCli.contains(t) || emailCli.contains(t);
                    })
                    .toList();
        }

        return pedidos.stream()
                .map(this::toResponseDTO)
                .toList();
    }

    @Override
    @Transactional
    public PedidoResponseDTO buscarPorId(Long id) {
        Pedido pedido = pedidoRepository.findByIdOptional(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado com id: " + id));
        return toResponseDTO(pedido);
    }

    @Override
    @Transactional
    public PedidoResponseDTO criar(PedidoRequestDTO dto) {
        if (dto.numeroPedido() != null && pedidoRepository.findByNumeroPedido(dto.numeroPedido()).isPresent()) {
            throw new DuplicateResourceException("Já existe um pedido com o número: " + dto.numeroPedido());
        }

        Cliente cliente = null;
        if (dto.idCliente() != null) {
            cliente = clienteRepository.findByIdOptional(dto.idCliente())
                    .orElseThrow(() -> new ResourceNotFoundException("Cliente não encontrado com id: " + dto.idCliente()));
        }

        Pedido pedido = new Pedido();
        String numero = dto.numeroPedido() != null ? dto.numeroPedido() : "CW-" + UUID.randomUUID().toString().substring(0, 24);
        pedido.setNumeroPedido(numero);
        pedido.setCliente(cliente);
        pedido.setStatus(dto.status() != null ? dto.status().toUpperCase() : "PENDENTE");
        pedido.setDataPedido(LocalDateTime.now());

        validarStatus(pedido.getStatus());
        adicionarItens(pedido, dto.itens(), !"CANCELADO".equals(pedido.getStatus()));

        pedidoRepository.persist(pedido);
        return toResponseDTO(pedido);
    }

    @Override
    @Transactional
    public PedidoResponseDTO atualizarStatus(Long id, StatusPedidoRequestDTO dto) {
        Pedido pedido = pedidoRepository.findByIdOptional(id, LockModeType.PESSIMISTIC_WRITE)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado com id: " + id));
        String novoStatus = dto.status().toUpperCase(Locale.ROOT);
        validarStatus(novoStatus);
        if (novoStatus.equals(pedido.getStatus())) return toResponseDTO(pedido);
        if ("ENTREGUE".equals(novoStatus) || "ENTREGUE".equals(pedido.getStatus())) {
            throw new BusinessValidationException("A conclusão depende do código de entrega do cliente.");
        }
        if (pedido.isPixReal()) {
            if ("CANCELADO".equals(novoStatus)) pix.validarCancelamento(pedido);
            if ("PENDENTE".equals(novoStatus)) {
                throw new BusinessValidationException("O status do pagamento Pix não pode voltar para pendente.");
            }
        }
        if ("CANCELADO".equals(pedido.getStatus()) && !"CANCELADO".equals(novoStatus)) {
            throw new BusinessValidationException("Um pedido cancelado não pode ser reaberto.");
        }
        if ("ENVIADO".equals(pedido.getStatus()) && !"CANCELADO".equals(novoStatus)) {
            throw new BusinessValidationException("Um pedido enviado só pode ser concluído com o código de entrega.");
        }
        if ("CANCELADO".equals(novoStatus)) estoquePedido.liberarReserva(pedido);
        if (pedido.getValores() != null && "PENDENTE".equals(pedido.getStatus())
                && ("ENVIADO".equals(novoStatus) || "ENTREGUE".equals(novoStatus))) {
            throw new BusinessValidationException("Confirme o pagamento antes de enviar o pedido.");
        }
        pedido.setStatus(novoStatus);
        if ("CANCELADO".equals(novoStatus)) {
            rastreamentoEntregaService.encerrarSeExistir(id, "REVOGADO");
        }
        return toResponseDTO(pedido);
    }

    @Override
    @Transactional
    public List<PedidoResponseDTO> listarDoCliente(String keycloakSubject) {
        if (keycloakSubject == null || keycloakSubject.isBlank()) {
            return List.of();
        }
        return pedidoRepository
                .list("select p from Pedido p left join p.cliente c where c.keycloakSubject = ?1 or p.keycloakSubject = ?1 order by p.dataPedido desc", keycloakSubject)
                .stream()
                .map(this::toResponseDTO)
                .toList();
    }

    @Override
    @Transactional
    public PedidoResponseDTO criarParaUsuario(
            String keycloakSubject,
            String nomeToken,
            String emailToken,
            CheckoutRequestDTO dto) {
        if (keycloakSubject == null || keycloakSubject.isBlank()) {
            throw new BusinessValidationException("Usuário não autenticado.");
        }

        enderecos.bloquearConta(keycloakSubject);
        var anterior = pedidoRepository.find("keycloakSubject = ?1 and tentativaCheckout = ?2", keycloakSubject, dto.tentativa()).firstResultOptional();
        if (anterior.isPresent()) return toResponseDTO(anterior.get());
        var endereco = enderecos.buscar(keycloakSubject, dto.enderecoId());
        Pedido pedido = new Pedido();
        pedido.setNumeroPedido("CW-" + UUID.randomUUID().toString().substring(0, 24));
        pedido.identificarCheckout(dto.tentativa(), dto.pagamento());
        pedido.setCliente(clienteRepository.find("keycloakSubject", keycloakSubject).firstResult());
        pedido.setKeycloakSubject(keycloakSubject);
        pedido.setNomeComprador(nomeToken);
        pedido.setEmailComprador(emailToken);
        pedido.setStatus("PENDENTE");
        pedido.setDataPedido(LocalDateTime.now());
        if ("PIX".equals(dto.pagamento())) pix.preparar(pedido, keycloakSubject);
        BigDecimal subtotal = adicionarItens(pedido, dto.itens(), true);
        ValoresCheckout valores = ValoresCheckout.calcular(subtotal, dto.modalidade(), dto.cupom());
        if (valores.total().compareTo(dto.totalEsperado()) != 0) {
            throw new BusinessValidationException("O valor da compra mudou. Atualize os itens do carrinho antes de confirmar.");
        }
        pedido.definirEntrega(endereco.dados, valores);
        if (endereco.dados.latitude() != null && endereco.dados.longitude() != null) {
            pedido.definirDestino(endereco.dados.latitude(), endereco.dados.longitude());
        }
        pedidoRepository.persist(pedido);
        return toResponseDTO(pedido);
    }

    @Override
    @Transactional
    public PedidoResponseDTO buscarPorIdParaUsuario(Long id, String keycloakSubject, boolean isAdmin) {
        Pedido pedido = pedidoRepository.findByIdOptional(id)
                .orElseThrow(() -> new ResourceNotFoundException("Pedido não encontrado com id: " + id));
        if (!isAdmin) {
            boolean donoDireto = keycloakSubject != null && keycloakSubject.equals(pedido.getKeycloakSubject());
            boolean donoCliente = keycloakSubject != null
                    && pedido.getCliente() != null
                    && keycloakSubject.equals(pedido.getCliente().getKeycloakSubject());
            if (!donoDireto && !donoCliente) {
                throw new ForbiddenException("Você não tem permissão para acessar este pedido.");
            }
        }
        return toResponseDTO(pedido);
    }

    private void validarStatus(String status) {
        if (!List.of("PENDENTE", "PAGO", "ENVIADO", "ENTREGUE", "CANCELADO").contains(status)) {
            throw new BusinessValidationException("Status de pedido inválido.");
        }
    }

    private BigDecimal adicionarItens(Pedido pedido, List<ItemPedidoRequestDTO> itens, boolean reservar) {
        BigDecimal subtotal = BigDecimal.ZERO;
        var ordem = Comparator.comparing(ItemPedidoRequestDTO::tipoProduto, String.CASE_INSENSITIVE_ORDER)
                .thenComparing(ItemPedidoRequestDTO::idProduto);
        for (var entrada : itens.stream().sorted(ordem).toList()) {
            ItemPedido item = new ItemPedido();
            int quantidade = entrada.quantidade();
            if ("CARRINHO".equalsIgnoreCase(entrada.tipoProduto())) {
                Carrinho produto = carrinhoRepository.findByIdOptional(entrada.idProduto(), LockModeType.PESSIMISTIC_WRITE)
                        .orElseThrow(() -> new ResourceNotFoundException("Carrinho não encontrado."));
                if (reservar) produto.setEstoque(reservar(produto.getEstoque(), quantidade));
                item.setCarrinho(produto);
                item.setPrecoUnitario(BigDecimal.valueOf(produto.getPreco()));
            } else {
                Pista produto = pistaRepository.findByIdOptional(entrada.idProduto(), LockModeType.PESSIMISTIC_WRITE)
                        .orElseThrow(() -> new ResourceNotFoundException("Pista não encontrada."));
                if (reservar) produto.setEstoque(reservar(produto.getEstoque(), quantidade));
                item.setPista(produto);
                item.setPrecoUnitario(produto.getPreco());
            }
            item.setQuantidade(quantidade);
            pedido.adicionarItem(item);
            subtotal = subtotal.add(item.getPrecoUnitario().multiply(BigDecimal.valueOf(quantidade)));
        }
        pedido.setEstoqueReservado(reservar);
        return subtotal;
    }

    private int reservar(Integer disponivel, int quantidade) {
        if (disponivel == null || disponivel < quantidade) {
            throw new BusinessValidationException("Estoque insuficiente para a quantidade solicitada.");
        }
        return disponivel - quantidade;
    }

    private PedidoResponseDTO toResponseDTO(Pedido pedido) {
        String nomeCliente = (pedido.getCliente() != null && pedido.getCliente().getPessoa() != null)
                ? pedido.getCliente().getPessoa().getNome()
                : (pedido.getNomeComprador() != null && !pedido.getNomeComprador().isBlank()
                        ? pedido.getNomeComprador()
                        : "Cliente ColdWheels");
        String emailCliente = (pedido.getCliente() != null && pedido.getCliente().getPessoa() != null)
                ? pedido.getCliente().getPessoa().getEmail()
                : (pedido.getEmailComprador() != null && !pedido.getEmailComprador().isBlank()
                        ? pedido.getEmailComprador()
                        : "contato@coldwheels.com");

        int itensTotais = 0;
        BigDecimal quantiaTotal = BigDecimal.ZERO;
        List<ItemPedidoResponseDTO> itensDTO = new ArrayList<>();

        if (pedido.getItens() != null) {
            for (ItemPedido item : pedido.getItens()) {
                itensTotais += item.getQuantidade();
                BigDecimal sub = item.getPrecoUnitario().multiply(BigDecimal.valueOf(item.getQuantidade()));
                quantiaTotal = quantiaTotal.add(sub);

                String tipo = item.getCarrinho() != null ? "CARRINHO" : "PISTA";
                Long idProd = item.getCarrinho() != null ? item.getCarrinho().getId() : (item.getPista() != null ? item.getPista().getId() : 0L);
                String nomeProd = item.getCarrinho() != null ? item.getCarrinho().getNome() : (item.getPista() != null ? item.getPista().getNome() : "Produto");

                itensDTO.add(new ItemPedidoResponseDTO(
                    item.getId(),
                    tipo,
                    idProd,
                    nomeProd,
                    item.getQuantidade(),
                    item.getPrecoUnitario().doubleValue(),
                    sub.doubleValue()
                ));
            }
        }

        String dataIso = pedido.getDataPedido() != null
                ? pedido.getDataPedido().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                : LocalDateTime.now().format(DateTimeFormatter.ISO_LOCAL_DATE_TIME);

        return new PedidoResponseDTO(
            pedido.getId(),
            pedido.getNumeroPedido(),
            nomeCliente,
            emailCliente,
            dataIso,
            itensTotais,
            (pedido.getValores() == null ? quantiaTotal : pedido.getValores().total()).doubleValue(),
            pedido.getStatus(),
            itensDTO, pedido.getEnderecoEntrega(), pedido.getValores(), pedido.getPagamento(), pedido.isPixReal()
        );
    }
}

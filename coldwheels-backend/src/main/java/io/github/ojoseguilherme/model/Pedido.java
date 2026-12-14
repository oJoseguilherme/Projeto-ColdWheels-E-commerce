package io.github.ojoseguilherme.model;

import jakarta.persistence.UniqueConstraint;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import io.github.ojoseguilherme.dto.DadosEnderecoLoja;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;

@Entity
@Table(name = "pedido", uniqueConstraints = @UniqueConstraint(name = "uk_pedido_tentativa", columnNames = {"keycloak_subject", "tentativa_checkout"}))
public class Pedido extends DefaultEntity {

    @Column(name = "numero_pedido", length = 30, nullable = false, unique = true)
    private String numeroPedido;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "id_cliente")
    private Cliente cliente;

    @Column(name = "keycloak_subject", length = 128)
    private String keycloakSubject;

    @Column(name = "nome_comprador", length = 120)
    private String nomeComprador;

    @Column(name = "email_comprador", length = 254)
    private String emailComprador;

    @Column(length = 20, nullable = false)
    private String status; // 'PENDENTE', 'PAGO', 'ENVIADO', 'ENTREGUE', 'CANCELADO'

    @Column(name = "data_pedido", nullable = false)
    private LocalDateTime dataPedido;

    @OneToMany(mappedBy = "pedido", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.LAZY)
    private List<ItemPedido> itens = new ArrayList<>();

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "endereco_entrega")
    private DadosEnderecoLoja enderecoEntrega;

    @JdbcTypeCode(SqlTypes.JSON)
    private ValoresCheckout valores;

    @Column(name = "estoque_reservado")
    private Boolean estoqueReservado;

    public DadosEnderecoLoja getEnderecoEntrega() { return enderecoEntrega; }
    public ValoresCheckout getValores() { return valores; }
    public void definirEntrega(DadosEnderecoLoja endereco, ValoresCheckout valores) {
        this.enderecoEntrega = endereco;
        this.valores = valores;
    }
    public boolean temReserva() { return Boolean.TRUE.equals(estoqueReservado); }
    public void setEstoqueReservado(boolean reservado) { this.estoqueReservado = reservado; }

    @Column(name = "tentativa_checkout")
    private UUID tentativaCheckout;
    private String pagamento;
    @Column(name = "pix_real") private Boolean pixReal;
    @Column(name = "pix_solicitado") private Boolean pixSolicitado;
    @Column(name = "pix_id", unique = true) private Long pixId;
    @Column(name = "pix_cpf", length = 11) private String pixCpf;
    @Column(name = "pix_status", length = 32) private String pixStatus;
    @Column(name = "pix_expira_em") private java.time.Instant pixExpiraEm;
    @Column(name = "latitude_destino") private Double latitudeDestino;
    @Column(name = "longitude_destino") private Double longitudeDestino;

    public boolean isPixReal() { return Boolean.TRUE.equals(pixReal); }
    public void setPixReal(boolean valor) { pixReal = valor; }
    public boolean isPixSolicitado() { return Boolean.TRUE.equals(pixSolicitado); }
    public void marcarPixSolicitado(java.time.Instant expiracao) {
        pixSolicitado = true;
        pixExpiraEm = expiracao;
    }
    public java.time.Instant getPixExpiraEm() { return pixExpiraEm; }
    public Long getPixId() { return pixId; }
    public void setPixId(Long valor) { pixId = valor; }
    public String getPixCpf() { return pixCpf; }
    public void setPixCpf(String valor) { pixCpf = valor; }
    public String getPixStatus() { return pixStatus; }
    public void setPixStatus(String valor) { pixStatus = valor; }
    public Double getLatitudeDestino() { return latitudeDestino; }
    public Double getLongitudeDestino() { return longitudeDestino; }
    public void definirDestino(Double latitude, Double longitude) {
        latitudeDestino = latitude;
        longitudeDestino = longitude;
    }
    public void identificarCheckout(UUID tentativa, String pagamento) {
        this.tentativaCheckout = tentativa;
        this.pagamento = pagamento;
    }
    public String getPagamento() { return pagamento; }

    public String getNumeroPedido() {
        return numeroPedido;
    }

    public void setNumeroPedido(String numeroPedido) {
        this.numeroPedido = numeroPedido;
    }

    public Cliente getCliente() {
        return cliente;
    }

    public void setCliente(Cliente cliente) {
        this.cliente = cliente;
    }

    public String getKeycloakSubject() {
        return keycloakSubject;
    }

    public void setKeycloakSubject(String keycloakSubject) {
        this.keycloakSubject = keycloakSubject;
    }

    public String getNomeComprador() {
        return nomeComprador;
    }

    public void setNomeComprador(String nomeComprador) {
        this.nomeComprador = nomeComprador;
    }

    public String getEmailComprador() {
        return emailComprador;
    }

    public void setEmailComprador(String emailComprador) {
        this.emailComprador = emailComprador;
    }

    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public LocalDateTime getDataPedido() {
        return dataPedido;
    }

    public void setDataPedido(LocalDateTime dataPedido) {
        this.dataPedido = dataPedido;
    }

    public List<ItemPedido> getItens() {
        return itens;
    }

    public void setItens(List<ItemPedido> itens) {
        this.itens = itens;
    }

    public void adicionarItem(ItemPedido item) {
        item.setPedido(this);
        this.itens.add(item);
    }
}

package io.github.ojoseguilherme.model;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "rastreamento_entrega")
public class RastreamentoEntrega extends DefaultEntity {
    @jakarta.persistence.Column(name = "tentativas_codigo")
    private Integer tentativasCodigo;

    public int getTentativasCodigo() { return tentativasCodigo == null ? 0 : tentativasCodigo; }
    public void zerarTentativasCodigo() { tentativasCodigo = 0; }
    public void registrarTentativaCodigo() { tentativasCodigo = getTentativasCodigo() + 1; }


    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "id_pedido", nullable = false, unique = true)
    private Pedido pedido;

    @Column(name = "token_entregador", length = 96, nullable = false, unique = true)
    private String tokenEntregador;

    @Column(name = "status_compartilhamento", length = 20, nullable = false)
    private String statusCompartilhamento; // ATIVO, CONCLUIDO, REVOGADO, EXPIRADO

    @Column(name = "latitude")
    private Double latitude;

    @Column(name = "longitude")
    private Double longitude;

    @Column(name = "precisao_metros")
    private Double precisaoMetros;

    @Column(name = "ultima_atualizacao")
    private LocalDateTime ultimaAtualizacao;

    @Column(name = "expira_em", nullable = false)
    private LocalDateTime expiraEm;

    @Column(name = "concluido_em")
    private LocalDateTime concluidoEm;

    public Pedido getPedido() {
        return pedido;
    }

    public void setPedido(Pedido pedido) {
        this.pedido = pedido;
    }

    public String getTokenEntregador() {
        return tokenEntregador;
    }

    public void setTokenEntregador(String tokenEntregador) {
        this.tokenEntregador = tokenEntregador;
    }

    public String getStatusCompartilhamento() {
        return statusCompartilhamento;
    }

    public void setStatusCompartilhamento(String statusCompartilhamento) {
        this.statusCompartilhamento = statusCompartilhamento;
    }

    public Double getLatitude() {
        return latitude;
    }

    public void setLatitude(Double latitude) {
        this.latitude = latitude;
    }

    public Double getLongitude() {
        return longitude;
    }

    public void setLongitude(Double longitude) {
        this.longitude = longitude;
    }

    public Double getPrecisaoMetros() {
        return precisaoMetros;
    }

    public void setPrecisaoMetros(Double precisaoMetros) {
        this.precisaoMetros = precisaoMetros;
    }

    public LocalDateTime getUltimaAtualizacao() {
        return ultimaAtualizacao;
    }

    public void setUltimaAtualizacao(LocalDateTime ultimaAtualizacao) {
        this.ultimaAtualizacao = ultimaAtualizacao;
    }

    public LocalDateTime getExpiraEm() {
        return expiraEm;
    }

    public void setExpiraEm(LocalDateTime expiraEm) {
        this.expiraEm = expiraEm;
    }

    public LocalDateTime getConcluidoEm() {
        return concluidoEm;
    }

    public void setConcluidoEm(LocalDateTime concluidoEm) {
        this.concluidoEm = concluidoEm;
    }
}

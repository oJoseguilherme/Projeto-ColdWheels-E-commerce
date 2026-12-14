ALTER TABLE pedido
    ADD COLUMN IF NOT EXISTS pix_real boolean,
    ADD COLUMN IF NOT EXISTS pix_solicitado boolean,
    ADD COLUMN IF NOT EXISTS pix_id bigint,
    ADD COLUMN IF NOT EXISTS pix_cpf varchar(11),
    ADD COLUMN IF NOT EXISTS pix_status varchar(32),
    ADD COLUMN IF NOT EXISTS pix_expira_em timestamp with time zone,
    ADD COLUMN IF NOT EXISTS latitude_destino double precision,
    ADD COLUMN IF NOT EXISTS longitude_destino double precision;
CREATE UNIQUE INDEX IF NOT EXISTS uk_pedido_pix_id ON pedido (pix_id);
ALTER TABLE rastreamento_entrega ADD COLUMN IF NOT EXISTS tentativas_codigo integer;

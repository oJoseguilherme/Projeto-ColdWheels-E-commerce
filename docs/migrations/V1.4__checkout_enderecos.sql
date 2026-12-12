BEGIN;
CREATE TABLE IF NOT EXISTS endereco_loja (
    id uuid PRIMARY KEY,
    titular varchar(255) NOT NULL,
    dados jsonb NOT NULL,
    padrao boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS idx_endereco_loja_titular ON endereco_loja (titular);
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS endereco_entrega jsonb;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS valores jsonb;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS estoque_reservado boolean;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS tentativa_checkout uuid;
ALTER TABLE pedido ADD COLUMN IF NOT EXISTS pagamento varchar(255);
CREATE UNIQUE INDEX IF NOT EXISTS uk_pedido_tentativa ON pedido (keycloak_subject, tentativa_checkout);
COMMIT;

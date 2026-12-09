ALTER TABLE cliente ADD COLUMN IF NOT EXISTS keycloak_subject VARCHAR(128);
CREATE UNIQUE INDEX IF NOT EXISTS ux_cliente_keycloak_subject ON cliente(keycloak_subject);

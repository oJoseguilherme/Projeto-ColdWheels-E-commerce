ALTER TABLE perfil_usuario ADD COLUMN IF NOT EXISTS foto_perfil_url varchar(2048);
ALTER TABLE perfil_usuario ADD COLUMN IF NOT EXISTS google_perfil_revisado boolean;

# ColdWheels — Trabalho 06

## Executar no Windows

Use o PostgreSQL do projeto com a base `coldwheels`, o Docker Desktop, o JDK 25 e o Node 24.19 ou compatível com o Angular do projeto. Use `localhost` nos três serviços.

1. Na raiz deste projeto, com o PostgreSQL e o Docker em execução, abra o PowerShell.

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\iniciar-keycloak.ps1
   ```

   O script inicia RustFS, Keycloak, RabbitMQ e Mailpit, espera o realm responder e inicia o Quarkus em modo de desenvolvimento. Na primeira execução, gera segredos aleatórios em `%LOCALAPPDATA%\ColdWheels\keycloak-dev.env`. Reutilize esse arquivo nas próximas execuções. Ele fica fora do repositório. Se o PostgreSQL estiver em outra base ou endereço, ajuste as variáveis `DB_URL` (JDBC) e `DB_REACTIVE_URL` (PostgreSQL reativo), além de `DB_USERNAME` e `DB_PASSWORD`, no terminal do backend.

2. Em outro PowerShell na raiz, execute o frontend.

   ```powershell
   cd coldwheels-frontend
   npm ci
   npm start
   ```

3. Abra http://localhost:4200. Entre ou cadastre-se pela interface da loja. Obtenha o código no Mailpit local em http://localhost:8025 e informe-o no formulário. A mesma caixa recebe o código do login administrativo no ambiente de desenvolvimento.

4. A conta administrativa da loja é `admin@coldwheels.local`. Para consultar a senha inicial em sua máquina:

   ```powershell
   (ConvertFrom-StringData (Get-Content "$env:LOCALAPPDATA\ColdWheels\keycloak-dev.env" -Raw)).CW_ADMIN_PASSWORD
   ```

   O console local de identidades escuta em http://localhost:8180/admin. Para administrá-lo, use `kcadmin` e a chave `CW_KC_ADMIN_PASSWORD` do mesmo arquivo. O cadastro público concede CLIENTE. A atribuição de ADMIN exige acesso administrativo ao realm.

## Autenticação e acesso

O Angular envia login e cadastro à API Quarkus. O backend autentica pelo Keycloak e solicita a confirmação por e-mail. O RabbitMQ encaminha o código ao serviço que envia pelo Mailpit local. As chamadas à API usam o token Bearer. O backend fornece endpoints para renovar e encerrar a sessão. O login com Google depende da configuração do provedor no Keycloak.

O catálogo e as imagens de produtos são públicos. Os CRUDs administrativos exigem ADMIN. O checkout e os endereços exigem autenticação. O cliente consulta apenas os pedidos e endereços associados ao seu identificador no Keycloak.

O Compose usa configuração de desenvolvimento e portas de loopback. Os papéis e o cliente confidencial constam em `keycloak/coldwheels-realm.json`. No perfil de desenvolvimento, o Hibernate atualiza a coluna de vínculo. Para aplicação em banco com migrações manuais, o SQL está em `docs/migrations/V1.3__cliente_keycloak.sql`. O ambiente de produção exige HTTPS e URLs de retorno específicas do domínio.

## Testes

Para testar o backend e as novas regras de navegação e de envio de credenciais:

```powershell
cd coldwheels-backend
.\mvnw.cmd test
cd ..\coldwheels-frontend
npm run build
npm test -- --watch=false --include="src/app/auth/*.spec.ts"
```

Para testar cadastro, login com código, checkout concorrente e isolamento de endereços, mantenha os serviços locais em execução e use uma **base de teste**. Defina a variável CW_ADMIN_PASSWORD no PowerShell com a senha administrativa local e execute, a partir da raiz:

    node --test tests/checkout/checkout.test.mjs

A suíte de navegador em tests/keycloak usa a mesma variável e os serviços locais. No diretório da suíte, instale as dependências com npm install, instale o Chromium com npx playwright install chromium e execute npm test em uma base de teste.

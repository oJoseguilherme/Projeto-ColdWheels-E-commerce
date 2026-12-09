# ColdWheels — Trabalho 06

## Executar no Windows

Use o PostgreSQL do projeto com a base `coldwheels`, o Docker Desktop, o JDK 25 e o Node 24.19 ou compatível com o Angular do projeto. Use `localhost` nos três serviços.

1. Na raiz deste projeto, com o PostgreSQL e o Docker em execução, abra o PowerShell.

   ```powershell
   powershell -ExecutionPolicy Bypass -File .\iniciar-keycloak.ps1
   ```

   O script inicia o RustFS e o Keycloak, espera o realm responder e inicia o Quarkus em modo de desenvolvimento. Na primeira execução, gera segredos aleatórios em `%LOCALAPPDATA%\ColdWheels\keycloak-dev.env`. Reutilize esse arquivo nas próximas execuções. Ele fica fora do repositório. Se o PostgreSQL estiver em outra base ou endereço, ajuste as variáveis `DB_URL` (JDBC) e `DB_REACTIVE_URL` (PostgreSQL reativo), além de `DB_USERNAME` e `DB_PASSWORD`, no terminal do backend.

2. Em outro PowerShell na raiz, execute o frontend.

   ```powershell
   cd coldwheels-frontend
   npm ci
   npm start
   ```

3. Abra http://localhost:4200 e clique em **Entrar ou criar conta**. Para cadastrar um cliente, escolha o link de cadastro do Keycloak. Após autenticar, informe CPF e endereço no formulário da loja. O cliente pode consultar o catálogo. Usuários antigos do banco continuam disponíveis no painel administrativo. O vínculo com uma identidade usa o identificador estável do Keycloak. Dados preexistentes com mesmo e-mail ou CPF exigem conciliação pelo responsável pelo cadastro.

4. A conta administrativa da loja é `admin@coldwheels.local`. Para consultar a senha inicial em sua máquina:

   ```powershell
   (ConvertFrom-StringData (Get-Content "$env:LOCALAPPDATA\ColdWheels\keycloak-dev.env" -Raw)).CW_ADMIN_PASSWORD
   ```

   O console local de identidades escuta em http://localhost:8180/admin. Para administrá-lo, use `kcadmin` e a chave `CW_KC_ADMIN_PASSWORD` do mesmo arquivo. O cadastro público concede CLIENTE. A atribuição de ADMIN exige acesso administrativo ao realm.

## Autenticação e acesso

O Angular consulta `GET /auth/me`, inicia o login em `GET /auth/login` e encerra a sessão em `GET /auth/logout`. O navegador abre a página de identificação do provedor por redirecionamento. O Quarkus realiza a troca e a renovação dos tokens usando Authorization Code com PKCE. A interface recebe um cookie HttpOnly e os dados de apresentação do usuário. Os tokens ficam na tabela de sessões mantida pela extensão OIDC do Quarkus. As senhas pertencem ao Keycloak.

O recurso `POST /auth/perfil` associa o cadastro do e-commerce ao usuário autenticado em uma transação. O catálogo, as imagens de produto e as consultas geográficas permitem CLIENTE e ADMIN. Os CRUDs administrativos exigem ADMIN por padrão. A API responde 401 para uma solicitação protegida sem autenticação e 403 para acesso sem permissão. O interceptor inclui credenciais apenas nas requisições à API ColdWheels. Requisições de alteração com cookie exigem o cabeçalho de proteção enviado pelo interceptor.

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

Para testar no navegador, mantenha os três serviços abertos e execute em uma **base local de teste**. A suíte cria um usuário CLIENTE e um cadastro com dados fictícios a cada execução. Usa o administrador local para testar login, acesso, ausência de CSRF e invalidação da sessão após logout.

```powershell
cd tests\keycloak
npm install
npx playwright install chromium
npm test
```

## Registrar esta versão no Git

O pacote contém todos os arquivos de código. No PowerShell aberto na raiz **extraída** do ZIP, use estes comandos para importar a versão numa cópia nova do repositório. O diretório de destino deve estar livre.

```powershell
$fonte = (Get-Location).Path
$clone = Join-Path (Split-Path $fonte -Parent) 'ColdWheels-Git-Trabalho06'
git clone https://github.com/oJoseguilherme/Projeto-ColdWheels-E-commerce.git $clone
if ($LASTEXITCODE) { throw 'Falha ao clonar.' }
Set-Location $clone
git switch -c feature/trabalho-06-keycloak 7a6050d9daa0bc5c7b835d71e4d10e81fcdcb445
if ($LASTEXITCODE) { throw 'Falha ao criar a branch.' }
git --work-tree="$fonte" add -A -- .
git diff --cached --stat
```

Após conferir a lista, execute `git commit -m "Integra autenticacao e autorizacao com Keycloak"` e `git push -u origin feature/trabalho-06-keycloak`. Faça a importação antes de instalar dependências ou gerar configurações locais na pasta de entrega.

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

## Ativar o login com Google no Windows

1. No Google Cloud, selecione seu projeto, configure a tela de consentimento do Google Auth Platform e crie um cliente OAuth do tipo **Aplicativo da Web**. Se estiver no modo de teste, adicione as contas Google da dupla como usuários de teste.
2. Cadastre esta **URI de redirecionamento autorizada** no cliente Google:

   ```text
   http://localhost:8180/realms/coldwheels/broker/google/endpoint
   ```

   O retorno do navegador à loja, http://localhost:4200/auth/callback, é configurado no **Keycloak**. Se usar outro domínio, autorize no Google a URL pública do broker e configure FRONTEND_URL, KEYCLOAK_URL e KEYCLOAK_ISSUER no backend. Use HTTPS fora do localhost.
3. Abra o arquivo local de configuração com o comando abaixo e adicione as chaves CW_GOOGLE_CLIENT_ID e CW_GOOGLE_CLIENT_SECRET, uma por linha no formato chave=valor. Use os valores do cliente web do projeto e mantenha o arquivo fora do Git.

   ```powershell
   notepad "$env:LOCALAPPDATA\ColdWheels\keycloak-dev.env"
   ```

4. Reinicie o backend pelo script iniciar-keycloak.ps1. A primeira tentativa de entrar pelo Google configura o provedor na instalação existente do Keycloak. Preserve o volume do Keycloak.

O botão **Continuar com o Google** abre o Google por meio do Keycloak. Se o e-mail já corresponder a uma conta ColdWheels, o Keycloak exige a autenticação na conta existente para confirmar o vínculo. Para vincular um Google com outro e-mail, entre na conta ColdWheels primeiro e abra **Minha conta → Privacidade e Segurança**. Depois da autenticação, escolha se a loja deve usar o nome e a foto do Google ou manter os dados atuais. O vínculo mantém o identificador da conta, os pedidos, os endereços e o e-mail de login. O login administrativo continua usando o processo com e-mail, senha e código.

O Hibernate cria as novas colunas de perfil no modo de desenvolvimento. Se o schema for gerenciado manualmente, aplique também docs/migrations/V1.5__perfil_google.sql.


O carrinho, os favoritos e as preferências locais usam o identificador da conta. O carrinho de visitante tem sua própria lista e só passa para a conta quando o usuário escolhe importar os itens. Dados de versões antigas que estavam no armazenamento compartilhado do navegador não são atribuídos automaticamente. Os endereços e os pedidos reais continuam no banco, vinculados à conta.


### Cadastro e tema do ColdWheels

No primeiro acesso com Google, um cliente novo revisa o e-mail, confirma seu nome e escolhe se quer usar a foto. Depois de concluir o cadastro, as entradas pelo mesmo Google vão direto para a loja. Se o e-mail já pertencer a uma conta local, o Keycloak pede autenticação na conta existente antes de vincular. A tela da loja permite escolher quais dados usar.

O Docker Compose monta o tema a partir de keycloak/themes/coldwheels. Em um ambiente local já configurado, reinicie com iniciar-keycloak.ps1 para aplicar a nova montagem. A primeira tentativa com Google também atualiza o tema do realm persistido e torna o sobrenome opcional. A tela de seleção da conta Google pertence ao próprio Google.

### Pix com Mercado Pago e confirmação de entrega

1. Use uma conta recebedora brasileira do Mercado Pago e crie uma aplicação **Checkout API**. No backend, configure `CW_MP_ACCESS_TOKEN` com o **Access Token de produção**. No Windows com `iniciar-keycloak.ps1`, a variável pode ser adicionada em `%LOCALAPPDATA%\ColdWheels\keycloak-dev.env`. CPF válido em **Minha conta → Dados pessoais** é necessário para gerar o Pix.
2. Para confirmar pagamentos também com o navegador fechado, configure **Webhooks → Pagamentos** no painel Mercado Pago com a URL pública HTTPS do backend, por exemplo `https://loja.exemplo.com/api/pix/webhook` quando o proxy remove o prefixo `/api`. A rota no Quarkus é `POST /pix/webhook`. Salve a assinatura secreta do webhook em `CW_MP_WEBHOOK_SECRET` no backend. O endereço local `localhost` não recebe webhooks externos. Com o checkout aberto, a tela consulta a cobrança a cada 4 segundos.
3. Reinicie o backend. Em produção, aplique `docs/migrations/V1.6__pix_entrega.sql` antes de iniciar a aplicação e defina um valor longo e aleatório para `CW_ENTREGA_SEGREDO`. Preserve o valor durante entregas em andamento. No modo de desenvolvimento, as colunas são criadas pelo Hibernate.

O QR e o código copia e cola vêm do Mercado Pago. O pedido só é marcado como pago após confirmar no provedor o valor, a moeda e a referência. Cartão e boleto continuam demonstrativos. Se houver uma falha temporária, o comprador pode retomar a mesma cobrança em **Meus pedidos**. Quando o provedor confirma que a cobrança foi recusada ou cancelada, a reserva é liberada. Um Pix pago exige tratamento de estorno antes de cancelar o pedido.

Após pagar, o titular pode marcar o endereço no mapa em **Meus pedidos → Marcar destino**. No envio, a loja gera o link do entregador. O titular abre **Rastrear entrega → Ver código da entrega** e informa os seis dígitos ao receber o pedido. Cinco tentativas incorretas bloqueiam o código. A loja pode gerar um novo link para reiniciar a verificação. A tela administrativa de clientes atualiza os cadastros a cada cinco segundos enquanto está aberta.

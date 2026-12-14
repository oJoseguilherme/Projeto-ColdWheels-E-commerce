[CmdletBinding()]
param([switch]$SomenteDocker)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$diretorio = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'ColdWheels'
$arquivo = Join-Path $diretorio 'keycloak-dev.env'
[void][IO.Directory]::CreateDirectory($diretorio)
if (-not (Test-Path -LiteralPath $arquivo)) {
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $valores = foreach ($chave in 'CW_OIDC_SECRET','CW_ADMIN_PASSWORD','CW_KC_ADMIN_PASSWORD') {
            $bytes = New-Object byte[] 32
            $rng.GetBytes($bytes)
            $chave + '=' + [BitConverter]::ToString($bytes).Replace('-','')
        }
        [IO.File]::WriteAllLines($arquivo, [string[]]$valores)
    } finally { $rng.Dispose() }
}
$pares = ConvertFrom-StringData ((Get-Content -LiteralPath $arquivo) -join [Environment]::NewLine)
foreach ($chave in 'CW_OIDC_SECRET','CW_ADMIN_PASSWORD','CW_KC_ADMIN_PASSWORD') {
    if ([string]::IsNullOrWhiteSpace($pares[$chave])) { throw "Configuracao incompleta em $arquivo" }
    [Environment]::SetEnvironmentVariable($chave, $pares[$chave], 'Process')
}
foreach ($chaveOpcional in 'CW_GOOGLE_CLIENT_ID','CW_GOOGLE_CLIENT_SECRET','CW_MP_ACCESS_TOKEN','CW_MP_WEBHOOK_SECRET','CW_ENTREGA_SEGREDO') {
    if (-not [string]::IsNullOrWhiteSpace($pares[$chaveOpcional])) {
        [Environment]::SetEnvironmentVariable($chaveOpcional, $pares[$chaveOpcional], 'Process')
    }
}
$rustfs = & docker ps -aq --filter 'name=^/coldwheels-rustfs$'
if ($LASTEXITCODE -ne 0) { throw 'Abra o Docker Desktop e tente novamente.' }
if ($rustfs) {
    # Uma copia extraida em outra pasta pode ter outro nome de projeto Compose.
    # Reutilize o RustFS anterior e seu volume, inclusive quando o servico estiver parado.
    $detalhes = (& docker inspect $rustfs | ConvertFrom-Json)
    if ($LASTEXITCODE -ne 0 -or -not $detalhes) { throw 'Falha ao identificar o RustFS existente.' }
    $projeto = @($detalhes)[0].Config.Labels.'com.docker.compose.project'
    if (-not @($detalhes)[0].State.Running) {
        & docker start $rustfs
        if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar o RustFS existente.' }
    }
    if ($projeto -and $projeto -ne '<no value>') {
        & docker compose --project-name $projeto up -d keycloak rabbitmq mailpit
    } else {
        & docker compose up -d keycloak rabbitmq mailpit
    }
} else {
    & docker compose up -d
}
if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar o Docker Compose.' }
$pronto = $false
for ($i = 0; $i -lt 90; $i++) {
    try {
        $oidc = Invoke-RestMethod -Uri 'http://localhost:8180/realms/coldwheels/.well-known/openid-configuration' -TimeoutSec 3
        if ($oidc.issuer -eq 'http://localhost:8180/realms/coldwheels') { $pronto = $true; break }
    } catch { Start-Sleep -Seconds 2 }
}
if (-not $pronto) { throw 'Keycloak ainda nao respondeu. Consulte docker compose logs keycloak.' }
Write-Host "Keycloak pronto. A senha de admin@coldwheels.local fica em CW_ADMIN_PASSWORD no arquivo $arquivo."
if (-not $SomenteDocker) {
    Remove-Item Env:CW_ADMIN_PASSWORD
    Push-Location coldwheels-backend
    try {
        & .\mvnw.cmd quarkus:dev
        if ($LASTEXITCODE -ne 0) { throw 'O backend encerrou com erro.' }
    } finally { Pop-Location }
}

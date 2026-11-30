param([int]$Porta = 18080, [int]$PortaBanco = 33326)
$ErrorActionPreference = 'Stop'
$rootDir = $PSScriptRoot
$localDir = Join-Path $rootDir '.local'
$dataDir = Join-Path $localDir 'mysql'
$jar = Join-Path $rootDir 'backend/target/fio-certo-1.0.0.jar'
$bin = (Get-Command mysqld.exe -ErrorAction SilentlyContinue).Source
if (!$bin) {
    $bin = Get-ChildItem "$env:ProgramFiles/MySQL/MySQL Server */bin/mysqld.exe" |
        Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (!(Test-Path -LiteralPath $jar)) { throw 'Compile o projeto com mvn package na pasta backend.' }
if (!$bin) { throw 'Instale MySQL Server 8 ou use Docker Compose.' }
$java = (Get-Command java.exe).Source
$null = New-Item -ItemType Directory -Force -Path $localDir
function NovoSegredo {
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-','')
}
function PortaAberta([int]$Numero) {
    $socket = New-Object Net.Sockets.TcpClient
    try { $socket.Connect('127.0.0.1',$Numero); return $true } catch { return $false } finally { $socket.Dispose() }
}
function ServicoProprio([string]$Nome,[string]$Executavel) {
    $arquivo = Join-Path $localDir "$Nome.pid"
    if (!(Test-Path -LiteralPath $arquivo)) {return $false}
    $proc = Get-Process -Id ([int](Get-Content -LiteralPath $arquivo)) -ErrorAction SilentlyContinue
    if (!$proc -or $proc.ProcessName -ne $Executavel) {return $false}
    $cli = (Get-CimInstance Win32_Process -Filter "ProcessId=$($proc.Id)").CommandLine
    $destino = if ($Nome -eq 'api') {$jar} else {$dataDir}
    return $cli -and $cli.Replace('/','\').Contains($destino.Replace('/','\'))
}
if (PortaAberta $Porta) {
    if (ServicoProprio 'api' 'java') { Write-Output "Fio Certo em http://localhost:$Porta"; return }
    throw "A porta $Porta esta ocupada por outro processo."
}
if ((PortaAberta $PortaBanco) -and !(ServicoProprio 'banco' 'mysqld')) { throw "Escolha uma porta de banco livre." }
$credentialFile = Join-Path $localDir 'banco.xml'
if (!(Test-Path -LiteralPath $credentialFile)) {
    if(Test-Path -LiteralPath $dataDir){throw 'A pasta do banco existe sem sua credencial local.'}
    $key = ConvertTo-SecureString (NovoSegredo) -AsPlainText -Force
    (New-Object Management.Automation.PSCredential('fioapp',$key)) | Export-Clixml -LiteralPath $credentialFile
}
$credential = Import-Clixml -LiteralPath $credentialFile
$bootstrap = Join-Path $localDir 'inicializar.sql'
$readyFile = Join-Path $localDir 'configurado'
if (!(PortaAberta $PortaBanco)) {
    if (!(Test-Path -LiteralPath $dataDir)) {
        & $bin --no-defaults --initialize-insecure "--datadir=$dataDir"
        if ($LASTEXITCODE -ne 0) {throw 'Falha ao inicializar o banco local.'}
    }
    $dbArgs = @('--no-defaults',"`"--datadir=$dataDir`"",'--bind-address=127.0.0.1',"--port=$PortaBanco",'--mysqlx=OFF','--skip-log-bin')
    if (!(Test-Path -LiteralPath $readyFile)) {
        $adminFile = Join-Path $localDir 'admin.xml'
        if (!(Test-Path -LiteralPath $adminFile)) {
            (New-Object Management.Automation.PSCredential('root',(ConvertTo-SecureString (NovoSegredo) -AsPlainText -Force))) | Export-Clixml -LiteralPath $adminFile
        }
        $admin = Import-Clixml -LiteralPath $adminFile
        $sql = @(
            "ALTER USER 'root'@'localhost' IDENTIFIED BY '$($admin.GetNetworkCredential().Password)';",
            'CREATE DATABASE IF NOT EXISTS fiocerto CHARACTER SET utf8mb4;',
            "CREATE USER IF NOT EXISTS 'fioapp'@'localhost' IDENTIFIED BY '$($credential.GetNetworkCredential().Password)';",
            "GRANT ALL ON fiocerto.* TO 'fioapp'@'localhost';"
        )
        [IO.File]::WriteAllLines($bootstrap,$sql,[Text.UTF8Encoding]::new($false))
        $dbArgs+="`"--init-file=$bootstrap`""
    }
    try {
        $db=Start-Process -FilePath $bin -ArgumentList $dbArgs -WindowStyle Hidden -PassThru
        $db.Id | Set-Content -LiteralPath (Join-Path $localDir 'banco.pid')
        for($i=0;$i -lt 75 -and !(PortaAberta $PortaBanco);$i++){if($db.HasExited){throw 'Falha ao iniciar MySQL.'};Start-Sleep -Milliseconds 400}
        if(!(PortaAberta $PortaBanco)){throw 'MySQL nao respondeu.'}
    } finally {
        if(Test-Path -LiteralPath $bootstrap){Remove-Item -LiteralPath $bootstrap}
    }
}
$env:DB_URL="jdbc:mysql://127.0.0.1:$PortaBanco/fiocerto?allowPublicKeyRetrieval=true&useSSL=false"
$env:DB_USER='fioapp'
$env:DB_PASSWORD=$credential.GetNetworkCredential().Password
$env:COOKIE_SECURE='false'
$env:PORT="$Porta"
try {
    $api=Start-Process -FilePath $java -ArgumentList @('-jar',"`"$jar`"",'--server.address=127.0.0.1') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $localDir 'api.log') -RedirectStandardError (Join-Path $localDir 'api-erro.log')
    $api.Id | Set-Content -LiteralPath (Join-Path $localDir 'api.pid')
    for($i=0;$i -lt 90;$i++){
        if($api.HasExited){throw "A API encerrou. Consulte $localDir/api.log."}
        try { $null=Invoke-WebRequest -UseBasicParsing "http://127.0.0.1:$Porta/" -TimeoutSec 2; break } catch {Start-Sleep -Milliseconds 400}
    }
    if(!(PortaAberta $Porta)){throw 'A API local nao respondeu.'}
    $null=New-Item -ItemType File -Force -Path $readyFile
    Write-Output "Fio Certo em http://localhost:$Porta"
} finally { Remove-Item Env:DB_PASSWORD -ErrorAction SilentlyContinue }

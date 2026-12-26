# Launch WarRoom as a 16:9 Windows 11 mouse window.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$latest = Join-Path $env:USERPROFILE "WarRoom Builds\LATEST"
New-Item -ItemType Directory -Force -Path $latest | Out-Null

$env:PATH = "C:\Program Files\nodejs;C:\Program Files\Git\cmd;" + $env:PATH
Set-Location $root

function Test-Port([int]$Port) {
	try {
		$tcp = New-Object System.Net.Sockets.TcpClient
		$iar = $tcp.BeginConnect("127.0.0.1", $Port, $null, $null)
		$ok = $iar.AsyncWaitHandle.WaitOne(400)
		$tcp.Close()
		return $ok
	} catch {
		return $false
	}
}

if (-not (Test-Port 8787)) {
	Start-Process -FilePath "npx" -ArgumentList @("tsx", "src/server/index.ts") -WorkingDirectory $root -WindowStyle Hidden
	$tries = 0
	while (-not (Test-Port 8787) -and $tries -lt 40) {
		Start-Sleep -Milliseconds 250
		$tries++
	}
}

$edge = @(
	"${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
	"$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
	"$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $edge) {
	throw "Edge or Chrome not found. Open http://127.0.0.1:8787/?pc=1 yourself."
}

$args = @(
	"--app=http://127.0.0.1:8787/?pc=1",
	"--window-size=1280,720",
	"--window-position=80,40",
	"--disable-features=Translate"
)
Start-Process -FilePath $edge -ArgumentList $args
Write-Host "WarRoom PC mouse window: 1280x720"
Write-Host "Hover a country, left-click it, click a move. Right-click undoes."

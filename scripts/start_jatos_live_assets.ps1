param(
  [string]$ContainerName = "jatos-local",
  [string]$Image = "jatos/jatos:latest",
  [int]$Port = 9000,
  [string]$VolumeName = "jatos_data",
  [string]$StudyAssetsDir = "rapm_component",
  [switch]$NoLiveAssets
)

$ErrorActionPreference = "Stop"

$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$target = "/opt/jatos_data/study_assets_root/$StudyAssetsDir"

function Test-DockerReady {
  docker info *> $null
  return $LASTEXITCODE -eq 0
}

if (-not (Test-DockerReady)) {
  throw "Docker is not ready. Start Docker Desktop and run this script again."
}

$existing = docker ps -a --filter "name=^/$ContainerName$" --format "{{.Names}}"
if ($existing -eq $ContainerName) {
  docker rm -f $ContainerName | Out-Null
}

$volumeExists = docker volume ls --filter "name=^$VolumeName$" --format "{{.Name}}"
if ($volumeExists -ne $VolumeName) {
  docker volume create $VolumeName | Out-Null
}

$runArgs = @(
  "run",
  "-d",
  "--name", $ContainerName,
  "-p", "${Port}:9000",
  "-v", "${VolumeName}:/opt/jatos_data",
  $Image
)

if (-not $NoLiveAssets) {
  $image = $runArgs[-1]
  $runArgs = $runArgs[0..($runArgs.Count - 2)] + @("-v", "${repoRoot}:${target}:ro", $image)
}

docker @runArgs | Out-Null

$deadline = (Get-Date).AddSeconds(60)
do {
  Start-Sleep -Seconds 2
  try {
    $response = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:$Port/ping" -TimeoutSec 2
    if ($response.Content -match "pong") {
      Write-Host "JATOS is running at http://127.0.0.1:$Port/jatos/login"
      if ($NoLiveAssets) {
        Write-Host "Live assets are disabled."
      } else {
        Write-Host "Live assets: $repoRoot -> $target"
      }
      exit 0
    }
  } catch {
    # Keep waiting until the deadline.
  }
} while ((Get-Date) -lt $deadline)

docker logs --tail 80 $ContainerName
throw "JATOS did not become ready within 60 seconds."

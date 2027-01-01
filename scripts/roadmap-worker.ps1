param([switch]$Configure)
$ErrorActionPreference='Stop'
$folder=Join-Path $env:LOCALAPPDATA 'EduPath-Worker'
$file=Join-Path $folder 'worker.dpapi'
if ($Configure) {
  if (Test-Path $file) { throw 'Existing worker configuration; do not overwrite it.' }
  New-Item -ItemType Directory -Path $folder -Force | Out-Null
  $secret=[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).TrimEnd('=').Replace('+','-').Replace('/','_')
  $protected=ConvertFrom-SecureString (ConvertTo-SecureString $secret -AsPlainText -Force)
  [IO.File]::WriteAllText($file,$protected)
  $secret | railway variable set EDUPATH_WORKER_TOKEN --stdin --skip-deploys -s EduPath -e production | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Secret upload failed. Check Railway before proceeding.' }
  $remote=railway variables -s EduPath -e production --json | ConvertFrom-Json
  if ($remote.EDUPATH_WORKER_TOKEN -cne $secret) { throw 'Worker secret not confirmed.' }
  Write-Host 'Worker secret stored and verified.'
  return
}
$protected=ConvertTo-SecureString ([IO.File]::ReadAllText($file))
[Net.NetworkCredential]::new('worker',$protected).Password | node "$PSScriptRoot/roadmap-worker.mjs"

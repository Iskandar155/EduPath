# Windows: create a short-lived, user-private TLS identity for one interface.
param([string]$Address='127.0.0.1',[string]$Phone,[switch]$Verify,[switch]$Unpair)
$ErrorActionPreference='Stop'
if (-not (Get-NetIPAddress -AddressFamily IPv4 -IPAddress $Address)) { throw 'Select a private address on this PC' }
$folder=Join-Path $env:LOCALAPPDATA 'EduPath-FYP'
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$directory=[IO.DirectoryInfo]::new($folder)
$acl=[IO.FileSystemAclExtensions]::GetAccessControl($directory,[Security.AccessControl.AccessControlSections]::Access)
$acl.SetAccessRuleProtection($true,$false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
  [Security.Principal.WindowsIdentity]::GetCurrent().User,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
[IO.FileSystemAclExtensions]::SetAccessControl($directory,$acl)
$pfx=Join-Path $folder 'server.pfx'
$certificate=Join-Path $folder 'EduPath-FYP.cer'
$now=[DateTimeOffset]::UtcNow
if (!$Verify -and !$Phone -and !$Unpair) {
  $renew=$true
  if ((Test-Path $pfx) -and (Test-Path $certificate)) {
    $previous=[Security.Cryptography.X509Certificates.X509Certificate2]::new($pfx,'',[Security.Cryptography.X509Certificates.X509KeyStorageFlags]::EphemeralKeySet)
    $renew=$previous.Subject -ne "CN=$Address" -or $previous.NotAfter.ToUniversalTime() -lt $now.AddHours(2).UtcDateTime
    $previous.Dispose()
  }
  if ($renew) {
    $ca=[Security.Cryptography.RSA]::Create(3072)
    $key=[Security.Cryptography.RSA]::Create(2048)
    $hash=[Security.Cryptography.HashAlgorithmName]::SHA256
    $padding=[Security.Cryptography.RSASignaturePadding]::Pkcs1
    $root=[Security.Cryptography.X509Certificates.CertificateRequest]::new('CN=EduPath FYP Local Only',$ca,$hash,$padding)
    $root.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($true,$true,0,$true))
    $root.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new('KeyCertSign, CrlSign',$true))
    $issuer=$root.CreateSelfSigned($now.AddMinutes(-5),$now.AddDays(8))
    $leaf=[Security.Cryptography.X509Certificates.CertificateRequest]::new("CN=$Address",$key,$hash,$padding)
    $san=[Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
    $san.AddIpAddress([ipaddress]$Address)
    $leaf.CertificateExtensions.Add($san.Build())
    $leaf.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($false,$false,0,$true))
    $eku=[Security.Cryptography.OidCollection]::new()
    [void]$eku.Add([Security.Cryptography.Oid]::new('1.3.6.1.5.5.7.3.1'))
    $leaf.CertificateExtensions.Add([Security.Cryptography.X509Certificates.X509EnhancedKeyUsageExtension]::new($eku,$false))
    $cert=$leaf.Create($issuer,$now.AddMinutes(-4),$now.AddDays(7),[guid]::NewGuid().ToByteArray())
    $server=[Security.Cryptography.X509Certificates.RSACertificateExtensions]::CopyWithPrivateKey($cert,$key)
    [IO.File]::WriteAllBytes($pfx,$server.Export('Pfx',''))
    [IO.File]::WriteAllBytes($certificate,$issuer.Export('Cert'))
    $issuer.Dispose()
    $ca.Dispose()
    $server.Dispose()
    $key.Dispose()
  }
  Write-Host 'Public certificate SHA-256:' (Get-FileHash $certificate).Hash
}
if ($Verify) { node "$PSScriptRoot/local-fyp.mjs" $Address verify }
elseif ($Unpair) { node "$PSScriptRoot/local-fyp.mjs" $Address pair }
elseif ($Phone) { node "$PSScriptRoot/local-fyp.mjs" $Address pair $Phone }
else { node "$PSScriptRoot/local-fyp.mjs" $Address }

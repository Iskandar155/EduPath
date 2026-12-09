param([Parameter(Mandatory=$true)][string]$CaptureDirectory)
$target = (Resolve-Path -LiteralPath $CaptureDirectory).Path
$manifest = Join-Path $target 'capture.json'
$records = @(Get-Content -LiteralPath $manifest -Raw | ConvertFrom-Json)
foreach ($record in $records) {
    if ($record.status -ne 'FAILED' -or $record.id -notlike 'uitm-*') { continue }
    $record | Add-Member -NotePropertyName previousFailure -NotePropertyValue $record.error -Force
    try {
        # Uses Windows default TLS verification; never skips certificate checks.
        $response = Invoke-WebRequest -Uri $record.requestedUrl -TimeoutSec 45
        $bytes = $response.RawContentStream.ToArray()
        $pdf = [Text.Encoding]::ASCII.GetString($bytes, 0, [Math]::Min(4,$bytes.Length)) -eq '%PDF'
        $ext = if ($pdf) { '.pdf' } else { '.html' }
        $name = $record.id + $ext
        $path = Join-Path $target $name
        if (Test-Path -LiteralPath $path) { throw 'Capture already exists; refusing overwrite' }
        [IO.File]::WriteAllBytes($path, $bytes)
        $record.status = 'FETCHED'
        foreach ($entry in @{
            file=$name; bytes=$bytes.Length; sha256=(Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLower();
            format=$(if($pdf){'PDF'}else{'HTML'}); httpStatus=[int]$response.StatusCode;
            finalUrl=$response.BaseResponse.RequestMessage.RequestUri.AbsoluteUri;
            retryRetrievedAt=[DateTime]::UtcNow.ToString('o'); transport='PowerShell Windows TLS'
        }.GetEnumerator()) { $record | Add-Member -NotePropertyName $entry.Key -NotePropertyValue $entry.Value -Force }
    } catch { $record | Add-Member -NotePropertyName retryFailure -NotePropertyValue $_.Exception.Message -Force }
    Write-Output "$($record.id): $($record.status)"
}
$records | ConvertTo-Json -Depth 10 | Set-Content -LiteralPath $manifest -Encoding utf8

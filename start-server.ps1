# ============================================================
#  Runs the app from this PC so your phone can open it over the
#  shop WiFi -- and so it keeps working when the internet is down.
#
#  Double-click  START-SERVER.bat , leave the window open, then
#  type the yellow address into your phone's browser.
#  Phone and PC must be on the SAME WiFi.
#
#  Nothing is installed. Close the window to stop the server.
# ============================================================

param([int]$Port = 8080)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$mime = @{
  '.html'='text/html; charset=utf-8'; '.htm'='text/html; charset=utf-8'
  '.css'='text/css; charset=utf-8';   '.js'='application/javascript; charset=utf-8'
  '.json'='application/json; charset=utf-8'
  '.webmanifest'='application/manifest+json; charset=utf-8'
  '.png'='image/png'; '.jpg'='image/jpeg'; '.jpeg'='image/jpeg'
  '.gif'='image/gif'; '.svg'='image/svg+xml'; '.ico'='image/x-icon'
  '.woff'='font/woff'; '.woff2'='font/woff2'; '.txt'='text/plain; charset=utf-8'
  '.md'='text/plain; charset=utf-8'
}

# ---- this PC's address on the local network ----
$ip = $null
try {
  $cand = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction Stop |
    Where-Object { $_.IPAddress -notmatch '^(127\.|169\.254\.)' } |
    Sort-Object { if ($_.InterfaceAlias -match 'Wi-?Fi|Wireless') { 0 } elseif ($_.InterfaceAlias -match 'Ethernet') { 1 } else { 2 } }
  if ($cand) { $ip = @($cand)[0].IPAddress }
} catch { }
if (-not $ip) { $ip = 'YOUR-PC-IP' }

try {
  $listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Any, $Port)
  $listener.Start()
} catch {
  Write-Host "`n  Port $Port is already in use. Try another one:" -ForegroundColor Red
  Write-Host "      powershell -ExecutionPolicy Bypass -File start-server.ps1 -Port 8090`n"
  Read-Host "  Press Enter to close"
  exit 1
}

Write-Host ""
Write-Host "  ===========================================================" -ForegroundColor DarkGray
Write-Host "   JEWELLERY BILLING  -  server running" -ForegroundColor Green
Write-Host "  ===========================================================" -ForegroundColor DarkGray
Write-Host ""
Write-Host "   On this PC    :  " -NoNewline; Write-Host "http://localhost:$Port" -ForegroundColor Cyan
Write-Host "   On your PHONE :  " -NoNewline; Write-Host "http://${ip}:$Port" -ForegroundColor Yellow
Write-Host ""
Write-Host "   Type the yellow address into Chrome on the phone."
Write-Host "   If Windows asks about the firewall, tick 'Private networks'"
Write-Host "   and press Allow access."
Write-Host ""
Write-Host "   Keep this window open. Close it to stop the server."
Write-Host "  -----------------------------------------------------------" -ForegroundColor DarkGray
Write-Host ""

# ---- each connection is served on its own thread ----
# A browser opens several sockets at once and leaves some of them idle,
# so a one-at-a-time loop stalls. A small pool keeps it responsive.
$handler = {
  param($client, $root, $mime)
  try {
    $client.ReceiveTimeout = 8000
    $client.SendTimeout    = 20000
    $stream = $client.GetStream()
    $reader = New-Object System.IO.StreamReader($stream, [Text.Encoding]::ASCII)

    $requestLine = $reader.ReadLine()
    if ([string]::IsNullOrWhiteSpace($requestLine)) { return }
    while ($true) { $l = $reader.ReadLine(); if ($null -eq $l -or $l -eq '') { break } }

    $parts  = $requestLine -split ' '
    $method = $parts[0]
    $rawUrl = if ($parts.Length -gt 1) { $parts[1] } else { '/' }
    $path   = [System.Uri]::UnescapeDataString(($rawUrl -split '\?')[0])
    if ($path -eq '/' -or $path -eq '') { $path = '/index.html' }

    $rel  = $path.TrimStart('/').Replace('/', '\')
    $full = [System.IO.Path]::GetFullPath((Join-Path $root $rel))

    $code = 200; $status = 'OK'; $body = $null
    $ctype = 'application/octet-stream'

    if (-not $full.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) {
      $code = 403; $status = 'Forbidden'
      $ctype = 'text/plain; charset=utf-8'
      $body = [Text.Encoding]::UTF8.GetBytes('Forbidden')
    } elseif (Test-Path -LiteralPath $full -PathType Leaf) {
      $ext = [System.IO.Path]::GetExtension($full).ToLower()
      if ($mime.ContainsKey($ext)) { $ctype = $mime[$ext] }
      $body = [System.IO.File]::ReadAllBytes($full)
    } else {
      $code = 404; $status = 'Not Found'
      $ctype = 'text/plain; charset=utf-8'
      $body = [Text.Encoding]::UTF8.GetBytes("Not found: $path")
    }

    $len  = if ($body) { $body.Length } else { 0 }
    $head = "HTTP/1.1 $code $status`r`n" +
            "Content-Type: $ctype`r`n" +
            "Content-Length: $len`r`n" +
            "Cache-Control: no-cache, no-store`r`n" +
            "Connection: close`r`n`r`n"
    $hb = [Text.Encoding]::ASCII.GetBytes($head)
    $stream.Write($hb, 0, $hb.Length)
    if ($body -and $method -ne 'HEAD') { $stream.Write($body, 0, $body.Length) }
    $stream.Flush()
  } catch {
  } finally {
    try { $client.Close() } catch { }
  }
}

$pool = [runspacefactory]::CreateRunspacePool(2, 12)
$pool.Open()
$running = New-Object System.Collections.ArrayList

try {
  while ($true) {
    $client = $listener.AcceptTcpClient()

    $ps = [powershell]::Create()
    $ps.RunspacePool = $pool
    [void]$ps.AddScript($handler).AddArgument($client).AddArgument($root).AddArgument($mime)
    [void]$running.Add(@{ ps = $ps; handle = $ps.BeginInvoke() })

    # reap finished handlers so nothing piles up
    for ($i = $running.Count - 1; $i -ge 0; $i--) {
      if ($running[$i].handle.IsCompleted) {
        try { $running[$i].ps.EndInvoke($running[$i].handle) } catch { }
        $running[$i].ps.Dispose()
        $running.RemoveAt($i)
      }
    }
  }
} finally {
  try { $listener.Stop() } catch { }
  try { $pool.Close(); $pool.Dispose() } catch { }
}

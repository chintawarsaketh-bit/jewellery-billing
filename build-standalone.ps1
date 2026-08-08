# Builds JewelleryBilling-Standalone.html - the whole app inlined into a
# single file you can copy anywhere and open by double-clicking.
# Run:  powershell -ExecutionPolicy Bypass -File build-standalone.ps1

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$out  = Join-Path $root 'JewelleryBilling-Standalone.html'

$cssFiles = @('css/app.css','css/print.css')
$jsFiles  = @(
  'js/lib/code128.js',
  'js/core/util.js','js/core/db.js','js/core/store.js','js/core/ui.js','js/core/scan.js','js/core/print.js',
  'js/views/dashboard.js','js/views/rates.js','js/views/inventory.js','js/views/purchase.js',
  'js/views/billing.js','js/views/orders.js','js/views/reports.js','js/views/settings.js',
  'js/app.js'
)

$html = Get-Content (Join-Path $root 'index.html') -Raw -Encoding UTF8

$css = ($cssFiles | ForEach-Object {
  "/* ===== $_ ===== */`r`n" + (Get-Content (Join-Path $root $_) -Raw -Encoding UTF8)
}) -join "`r`n"

$js = ($jsFiles | ForEach-Object {
  "/* ===== $_ ===== */`r`n" + (Get-Content (Join-Path $root $_) -Raw -Encoding UTF8)
}) -join "`r`n"

# drop the external <link> and <script src> tags, inline the contents instead
$html = $html -replace '(?m)^\s*<link rel="stylesheet" href="css/[^"]+">\s*$', ''
$html = $html -replace '(?m)^\s*<link rel="manifest"[^>]*>\s*$', ''
$html = $html -replace '(?m)^\s*<script src="js/[^"]+"></script>\s*$', ''

# NOTE: use String.Replace, never -replace, to inject the code. PowerShell's
# regex replacement treats "$" specially, and "$$" in the JS would be eaten.
$html = $html.Replace('</head>', "<style>`r`n" + $css + "`r`n</style>`r`n</head>")
$html = $html.Replace('</body>', "<script>`r`n" + $js + "`r`n</script>`r`n</body>")

[System.IO.File]::WriteAllText($out, $html, (New-Object System.Text.UTF8Encoding $true))
Write-Host "Built: $out"
Write-Host ("Size : {0:N0} KB" -f ((Get-Item $out).Length / 1KB))


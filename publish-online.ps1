# ============================================================
#  Publishes this folder to GitHub and switches on GitHub Pages,
#  so the app is reachable from any phone or PC, free.
#
#  You do not run this by hand - double-click  2-PUBLISH-ONLINE.bat
# ============================================================

param([string]$RepoName = 'jewellery-billing')

# NOTE: deliberately NOT 'Stop'. git and gh both write normal progress
# messages to stderr, and PowerShell 5.1 turns those into terminating
# errors. Every step below checks $LASTEXITCODE itself instead.
$ErrorActionPreference = 'Continue'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

$gh = Join-Path $env:ProgramFiles 'GitHub CLI\gh.exe'

function Say([string]$t, [string]$c = 'Gray') { Write-Host "   $t" -ForegroundColor $c }
function Line { Write-Host "   ------------------------------------------------------------" -ForegroundColor DarkGray }
function Stop-Here([string]$msg) {
  Write-Host ""
  Say $msg Red
  Write-Host ""
  Read-Host "   Press Enter to close" | Out-Null
  exit 1
}

Write-Host ""
Write-Host "   ============================================================" -ForegroundColor DarkGray
Write-Host "      STEP 2 of 2   -   Put the software online" -ForegroundColor Cyan
Write-Host "   ============================================================" -ForegroundColor DarkGray
Write-Host ""

# ---------------- checks ----------------
if (-not (Test-Path $gh)) {
  Say "GitHub CLI is not installed on this PC." Red
  Say "Run this line in PowerShell, then try again:" Yellow
  Say "    winget install --id GitHub.cli -e" Yellow
  Stop-Here "Cannot continue without it."
}

& $gh auth status 1>$null 2>$null
if ($LASTEXITCODE -ne 0) {
  Say "You are not logged in to GitHub yet." Red
  Write-Host ""
  Say "Please double-click this file first:" Yellow
  Say "    1-LOGIN-TO-GITHUB.bat" Yellow
  Stop-Here "Then run this one again."
}

$user = (& $gh api user --jq .login 2>$null)
if ([string]::IsNullOrWhiteSpace($user)) {
  Stop-Here "Could not read your GitHub username. Please run 1-LOGIN-TO-GITHUB.bat again."
}
$user = $user.Trim()
Say "Logged in as: $user" Green
Write-Host ""

# ---------------- make sure everything is saved ----------------
if (-not (Test-Path (Join-Path $root '.git'))) {
  Say "Setting up version control for this folder..."
  git init -b main 1>$null 2>$null
  git config user.name  $user
  git config user.email "$user@users.noreply.github.com"
}

$dirty = git status --porcelain 2>$null
if ($dirty) {
  Say "Saving your latest changes..."
  git add -A 1>$null 2>$null
  git commit -q -m "Update jewellery billing app" 1>$null 2>$null
}

# ---------------- create the repository if needed ----------------
& $gh repo view "$user/$RepoName" 1>$null 2>$null
$exists = ($LASTEXITCODE -eq 0)

if (-not $exists) {
  Say "Creating the repository '$RepoName' on GitHub..."
  & $gh repo create $RepoName --public --source=. --remote=origin --push
  if ($LASTEXITCODE -ne 0) {
    Say "Could not create the repository." Red
    Write-Host ""
    Say "That name may already be taken. Pick another one by running:" Yellow
    Say "    powershell -ExecutionPolicy Bypass -File publish-online.ps1 -RepoName my-shop-billing" Yellow
    Stop-Here "Nothing was changed."
  }
  Say "Repository created and code uploaded." Green
} else {
  Say "Repository '$RepoName' already exists - uploading the latest code..."
  $remotes = git remote 2>$null
  if (-not $remotes) { git remote add origin "https://github.com/$user/$RepoName.git" 1>$null 2>$null }
  git branch -M main 1>$null 2>$null
  git push -u origin main
  if ($LASTEXITCODE -ne 0) {
    Stop-Here "Upload failed. Check the internet connection and try again."
  }
  Say "Code uploaded." Green
}

# ---------------- switch on GitHub Pages ----------------
Write-Host ""
Say "Switching on free web hosting (GitHub Pages)..."

& $gh api "/repos/$user/$RepoName/pages" 1>$null 2>$null
if ($LASTEXITCODE -eq 0) {
  Say "Web hosting was already switched on." Green
} else {
  & $gh api --method POST "/repos/$user/$RepoName/pages" -f "source[branch]=main" -f "source[path]=/" 1>$null 2>$null
  if ($LASTEXITCODE -eq 0) {
    Say "Web hosting switched on." Green
  } else {
    Write-Host ""
    Say "Could not switch it on automatically - do it with the mouse:" Yellow
    Say "  1. Open  https://github.com/$user/$RepoName" Yellow
    Say "  2. Settings  ->  Pages" Yellow
    Say "  3. Source: Deploy from a branch" Yellow
    Say "  4. Branch: main   Folder: / (root)   ->  Save" Yellow
    Write-Host ""
  }
}

$url = "https://$user.github.io/$RepoName/"

# ---------------- wait for the first build ----------------
Write-Host ""
Say "Waiting for GitHub to build the site (usually 1-2 minutes)..."
$live = $false
for ($i = 1; $i -le 48; $i++) {
  Start-Sleep -Seconds 5
  try {
    $r = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 10 -ErrorAction Stop
    if ($r.StatusCode -eq 200) { $live = $true; break }
  } catch { }
  Write-Host "." -NoNewline -ForegroundColor DarkGray
}
Write-Host ""
Write-Host ""

Line
if ($live) {
  Write-Host "   IT IS LIVE" -ForegroundColor Green
} else {
  Write-Host "   ALMOST THERE - GitHub is still building it" -ForegroundColor Yellow
  Say "Wait a few more minutes, then open the address below."
}
Line
Write-Host ""
Write-Host "   Your web address:" -ForegroundColor Gray
Write-Host "   $url" -ForegroundColor Yellow
Write-Host ""
Say "ON THE PHONE  -  open that address in Chrome, then"
Say "                 menu (3 dots)  ->  Add to Home screen"
Say "ON THIS PC    -  it is opening now; click the install icon"
Say "                 at the right end of the address bar"
Write-Host ""
Say "Each device keeps its own data." Cyan
Say "Take a backup daily:  Settings  ->  Backup & data." Cyan
Write-Host ""
Line

try { $url | Set-Clipboard; Write-Host "   (address copied - you can paste it straight into WhatsApp)" -ForegroundColor DarkGray } catch { }
try { Start-Process $url } catch { }

Write-Host ""
Read-Host "   Press Enter to close" | Out-Null

# Ambil frame dan lembar kontak referensi dari repo asli Mr Omi
# (mromidev/claude-animated-shorts) ke references/frames dan references/sheets.
# Dua folder itu ada di .gitignore: cuma buat studi gaya di laptop, jangan di-push.
$ErrorActionPreference = "Stop"
$root = $PSScriptRoot
$tmp = Join-Path $env:TEMP "omi-ref"
if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
git clone --depth 1 https://github.com/mromidev/claude-animated-shorts $tmp
foreach ($d in "frames", "sheets") {
  $dst = Join-Path $root "references\$d"
  New-Item -ItemType Directory -Force $dst | Out-Null
  Copy-Item (Join-Path $tmp "references\$d\*") $dst -Recurse -Force
}
Remove-Item $tmp -Recurse -Force
Write-Host "Selesai: references\frames dan references\sheets terisi."

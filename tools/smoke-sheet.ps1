# Captures still frames of the opening smoke at several points in time.
param([string[]]$T = @('0.12', '0.3', '0.5', '0.72'))
Set-Location D:\code\chimneys-ai
foreach ($t in $T) {
  node tools/shots.mjs "http://127.0.0.1:5199/?smoke=$t" ".shots/smoke-$($t.Replace('.', '_'))" --w 1200 --h 750 --settle 1800 2>&1 |
    Where-Object { $_ -notmatch 'GL Driver' } | Select-Object -Last 2
}

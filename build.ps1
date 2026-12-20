# Builds main.js from three.min.js (three.js r159) and src.js.
# Add -Vault "C:\path\to\your\vault" to also copy the plugin into that Obsidian vault.
param([string]$Vault)
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$three = [IO.File]::ReadAllText("$here\three.min.js")
$three = $three -replace "^console\.warn\([^)]*\),", "void 0,"
$src = [IO.File]::ReadAllText("$here\src.js")
$out = "const THREE = (function () { var exports = {}; var module = { exports: exports }; var define;`n" + $three + "`n; return exports; })();`n" + $src
[IO.File]::WriteAllText("$here\main.js", $out, (New-Object System.Text.UTF8Encoding($false)))
"main.js: {0:N0} bytes" -f (Get-Item "$here\main.js").Length
if ($Vault) {
  $dest = Join-Path $Vault ".obsidian\plugins\calculus-graph"
  New-Item -ItemType Directory -Force $dest | Out-Null
  Copy-Item "$here\main.js", "$here\manifest.json", "$here\styles.css" $dest -Force
  "installed to $dest"
}

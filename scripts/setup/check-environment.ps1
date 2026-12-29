$ErrorActionPreference = 'Stop'
$required = @('git', 'node', 'pnpm', 'rustup', 'rustc', 'cargo', 'wasm-bindgen')
foreach ($name in $required) {
  $command = Get-Command $name -ErrorAction SilentlyContinue
  if ($command) { Write-Output "$name : $($command.Source)" }
  else { Write-Output "$name : MISSING" }
}
Write-Output "Phase commit: $(git -C vendor/phase rev-parse HEAD)"
Write-Output "Phase Node: $(Get-Content vendor/phase/.nvmrc -Raw)"
Write-Output "Phase Rust: $(Get-Content vendor/phase/rust-toolchain.toml | Select-String 'channel =')"
if (Get-Command rustup -ErrorAction SilentlyContinue) { rustup target list --installed }

param(
  [ValidateSet('python-todo-api', 'react-knowledge-list')]
  [string[]]$Examples = @('python-todo-api', 'react-knowledge-list')
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression

foreach ($exampleName in $Examples) {
  $exampleRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot $exampleName)).Path
  $archivePath = Join-Path $PSScriptRoot ($exampleName + '.zip')
  $archiveStream = [System.IO.File]::Open($archivePath, [System.IO.FileMode]::Create)
  $archive = [System.IO.Compression.ZipArchive]::new($archiveStream, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    foreach ($sourceFile in (Get-ChildItem -LiteralPath $exampleRoot -Recurse -File)) {
      $relativeName = [System.IO.Path]::GetRelativePath($exampleRoot, $sourceFile.FullName).Replace('\', '/')
      if ($relativeName -match '(^|/)(node_modules|\.venv|venv|__pycache__|\.pytest_cache|\.mypy_cache|\.ruff_cache|dist|build|\.git)(/|$)|(^|/)\.env(?:\.(?!example$).*)?$|\.(db|sqlite|sqlite3|pyc|pyo|log)$') { continue }
      $entryName = $exampleName + '/' + $relativeName
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive, $sourceFile.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
  } finally {
    $archive.Dispose()
    $archiveStream.Dispose()
  }
  Get-Item -LiteralPath $archivePath | Select-Object Name, Length
}

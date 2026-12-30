# Pianor for Windows, without Node or an installer (the release zip, docs/release.md).
# Serves the built game in the folder "game" next to this script on http://localhost:4173/ and opens it as its own
# window: Edge (or Chrome) in app mode, full screen, with a browser profile of its own, as npm run start:local does
# (tools/start-local/browser.ts). Web MIDI needs a secure context and localhost is one, so no certificate is needed.
# Windows' own HTTP server (HttpListener) may listen on localhost without administrator rights; where it cannot, a plain
# TCP listener on the loopback address serves instead. Neither needs a firewall rule: the game's port listens on this PC only.
# Keep this file ASCII only: Windows PowerShell 5.1 reads a file without a byte order mark as the local code page.
# Errands from home (ft_Y_17): the game's own calls under /home-api/ on the game's port, and while the helper is on a second
# port (4174) for the parent's phone on the home network: only the parent's page (game\home) and the book, only to
# private-network addresses with the paired key, with the same rules as tools/home/server.ts (tools/home/protocol.test.ts
# runs one test against both). That port listens beyond this PC, so Windows asks once whether to allow it.
# -Root, -DataDir, -Port, -HomePort, -NoBrowser: for that test. -LoadOnly: define the functions and stop (also for the test).
param(
  [string]$Lang = '', [string]$Root = '', [string]$DataDir = '', [int]$Port = 4173, [int]$HomePort = 4174,
  [switch]$NoBrowser, [switch]$LoadOnly
)

$ErrorActionPreference = 'Stop'
if ($Root -eq '') { $Root = Join-Path $PSScriptRoot 'game' }
$Root = [System.IO.Path]::GetFullPath($Root)
$Sep = [System.IO.Path]::DirectorySeparatorChar
$PageDir = Join-Path $Root 'home'
if ($DataDir -eq '') { $DataDir = Join-Path ([string]$env:LOCALAPPDATA) 'Pianor' }
$HomeFile = Join-Path $DataDir 'home.json'
$SecurityLogFile = Join-Path $DataDir 'home-security.log'
$SecurityLogMax = 1048576
$script:BrokenLogged = $false
$script:Quit = $false
$MaxBody = 1572864
$Url = "http://localhost:$Port/"
if ($Lang -ne '') { $Url = $Url + '?lang=' + $Lang }
$BrowserProfile = ''
if ($env:LOCALAPPDATA) { $BrowserProfile = Join-Path $env:LOCALAPPDATA 'Pianor\browser' }
# Windows PowerShell 5.1 writes arrays as {"value":[...],"Count":n} unless this type data is gone.
if ($PSVersionTable.PSVersion.Major -lt 6) { Remove-TypeData System.Array -ErrorAction SilentlyContinue }

$Types = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json'; '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.mp3' = 'audio/mpeg'
  '.wasm' = 'application/wasm'; '.woff2' = 'font/woff2'; '.ico' = 'image/x-icon'; '.txt' = 'text/plain; charset=utf-8'
}

function Open-Game {
  if ($NoBrowser) { return }
  $candidates = @()
  foreach ($app in @('Microsoft\Edge\Application\msedge.exe', 'Google\Chrome\Application\chrome.exe')) {
    foreach ($base in @(${env:ProgramFiles(x86)}, $env:ProgramFiles, $env:LOCALAPPDATA)) {
      if ($base) { $candidates += (Join-Path $base $app) }
    }
  }
  foreach ($exe in $candidates) {
    if (Test-Path -LiteralPath $exe) {
      $flags = @("--app=$Url", '--start-fullscreen', "--user-data-dir=`"$BrowserProfile`"", '--no-first-run', '--no-default-browser-check')
      Start-Process -FilePath $exe -ArgumentList $flags | Out-Null
      return
    }
  }
  Write-Host "Edge or Chrome was not found. Open $Url in one of them and press F11."
}

# The file a request path names inside a folder, or $null (missing, or outside the folder).
function Resolve-FileIn([string]$dir, [string]$rawPath) {
  $path = [System.Uri]::UnescapeDataString(($rawPath -split '\?')[0])
  if ($path.EndsWith('/')) { $path = $path + 'index.html' }
  $file = [System.IO.Path]::GetFullPath((Join-Path $dir ($path.TrimStart('/').Replace('/', $Sep))))
  if (-not $file.StartsWith($dir + $Sep) -or -not (Test-Path -LiteralPath $file -PathType Leaf)) { return $null }
  return $file
}

function Get-Type([string]$file) {
  $type = $Types[[System.IO.Path]::GetExtension($file).ToLowerInvariant()]
  if ($type) { return $type }
  return 'application/octet-stream'
}

# ---- Errands from home: the rules (tools/home/rules.ts) ----

function Get-Ipv4Parts([string]$address) {
  $m = [regex]::Match($address, '^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$', 'IgnoreCase')
  if (-not $m.Success) { return $null }
  $parts = @(1..4 | ForEach-Object { [int]$m.Groups[$_].Value })
  foreach ($p in $parts) { if ($p -gt 255) { return $null } }
  return ,$parts
}

# Loopback, the private IPv4 ranges, link-local, and IPv6 loopback, unique-local and link-local.
function Test-PrivateAddress([string]$address) {
  $v4 = Get-Ipv4Parts $address
  if ($null -ne $v4) {
    $a = $v4[0]; $b = $v4[1]
    return ($a -eq 127 -or $a -eq 10 -or ($a -eq 172 -and $b -ge 16 -and $b -le 31) -or ($a -eq 192 -and $b -eq 168) -or ($a -eq 169 -and $b -eq 254))
  }
  $v6 = $address.ToLowerInvariant()
  return ($v6 -eq '::1' -or $v6 -match '^f[cd][0-9a-f]{0,2}:' -or $v6 -match '^fe[89ab][0-9a-f]?:')
}

# This machine's own private IPv4 addresses (what the Home page shows, and what a Host header may name), the one a
# phone most likely reaches first, as rankAddresses in tools/home/rules.ts: an adapter with a default gateway, then one
# whose name is not a virtual network's (WSL, Hyper-V, VirtualBox, VMware, Docker, VPNs), then 192.168, 10, 172.
function Get-OwnAddresses {
  $found = @()
  foreach ($nic in [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
    if ($nic.OperationalStatus -ne 'Up') { continue }
    $props = $nic.GetIPProperties()
    $gateway = @($props.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' -and $_.Address.ToString() -ne '0.0.0.0' }).Count -gt 0
    $virtual = "$($nic.Name) $($nic.Description)" -match 'vEthernet|WSL|Hyper-V|VirtualBox|VMware|Docker|Tailscale|ZeroTier|WireGuard|TAP-'
    foreach ($u in $props.UnicastAddresses) {
      $ip = $u.Address
      if ($ip.AddressFamily -eq 'InterNetwork' -and -not [System.Net.IPAddress]::IsLoopback($ip) -and (Test-PrivateAddress $ip.ToString())) {
        $text = $ip.ToString()
        $prefix = if ($text.StartsWith('192.168.')) { 0 } elseif ($text.StartsWith('10.')) { 1 } elseif ($text.StartsWith('172.')) { 2 } else { 3 }
        $score = $(if ($gateway) { 0 } else { 20 }) + $(if ($virtual) { 10 } else { 0 }) + $prefix
        $found += [pscustomobject]@{ address = $text; score = $score }
      }
    }
  }
  $ranked = @($found | Sort-Object -Property score | ForEach-Object { $_.address } | Select-Object -Unique)
  return ,$ranked
}

# Whether a Host header names this machine with the port (against DNS rebinding).
function Test-HostAllowed([string]$hostHeader, $own, [int]$port) {
  if (-not $hostHeader) { return $false }
  $m = [regex]::Match($hostHeader.Trim(), '^(\[[0-9a-f:.]+\]|[^:\[\]]+):(\d+)$', 'IgnoreCase')
  if (-not $m.Success -or [int]$m.Groups[2].Value -ne $port) { return $false }
  $name = $m.Groups[1].Value.Trim('[', ']').ToLowerInvariant()
  return ($name -eq 'localhost' -or $name -eq '127.0.0.1' -or $name -eq '::1' -or $own -contains $name)
}

# A page of this same origin, or no page at all: an Origin must be http:// and the request's own Host, and a
# Sec-Fetch-Site must be same-origin or none.
function Test-SameOrigin($headers) {
  $origin = $headers['origin']
  if ($null -ne $origin -and $origin -ne ('http://' + $headers['host'])) { return $false }
  $site = $headers['sec-fetch-site']
  return ($null -eq $site -or $site -eq 'same-origin' -or $site -eq 'none')
}

# A top-level open of one of the page's own files (not a call), which another site may make: the same rule as tools/home/rules.ts
function Test-PageOpened($headers, [string]$method, [string]$path) {
  if ($method -ne 'GET' -and $method -ne 'HEAD') { return $false }
  if ($path.StartsWith('/api/')) { return $false }
  return ($headers['sec-fetch-mode'] -eq 'navigate' -and $headers['sec-fetch-dest'] -eq 'document' -and $null -eq $headers['origin'])
}

function Get-KeyHash([string]$key) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try { $bytes = $sha.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($key)) } finally { $sha.Dispose() }
  return (($bytes | ForEach-Object { $_.ToString('x2') }) -join '')
}

# ---- Signed calls (src/io/home/sign.ts, SEC-07 in docs/home-network-security.md): the key never travels ----

function Get-Sha256Hex([byte[]]$bytes) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  try { $hash = $sha.ComputeHash($bytes) } finally { $sha.Dispose() }
  return (($hash | ForEach-Object { $_.ToString('x2') }) -join '')
}

function ConvertFrom-Hex([string]$hex) {
  $bytes = New-Object byte[] ($hex.Length / 2)
  for ($i = 0; $i -lt $bytes.Length; $i++) { $bytes[$i] = [Convert]::ToByte($hex.Substring($i * 2, 2), 16) }
  return ,$bytes
}

# HMAC-SHA256 of a text under a key given as hex (the stored key hash), as hex.
function Get-Hmac([string]$keyHex, [string]$text) {
  $mac = New-Object System.Security.Cryptography.HMACSHA256 -ArgumentList (,(ConvertFrom-Hex $keyHex))
  try { $hash = $mac.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($text)) } finally { $mac.Dispose() }
  return (($hash | ForEach-Object { $_.ToString('x2') }) -join '')
}

function Get-AnswerBase([int]$code, [string]$nonce, [byte[]]$body) {
  return (@('pianor-answer-1', [string]$code, $nonce, (Get-Sha256Hex $body)) -join "`n")
}

# ---- Sealed bodies (src/io/home/seal.ts, SEC-08): base64 of a random IV and AES-256-CBC, signed by SEC-07 over the sealed text ----

# The sealing key: HKDF-SHA256 (RFC 5869) of the stored key hash, salt 'pianor-home', info 'seal-1', one block of 32 bytes.
function Get-SealKey([string]$keyHex) {
  $extract = New-Object System.Security.Cryptography.HMACSHA256 -ArgumentList (,[System.Text.Encoding]::ASCII.GetBytes('pianor-home'))
  try { $prk = $extract.ComputeHash((ConvertFrom-Hex $keyHex)) } finally { $extract.Dispose() }
  $expand = New-Object System.Security.Cryptography.HMACSHA256 -ArgumentList (,$prk)
  $info = [byte[]]([System.Text.Encoding]::ASCII.GetBytes('seal-1') + [byte]1)
  try { $okm = $expand.ComputeHash($info) } finally { $expand.Dispose() }
  return ,$okm
}

function New-Aes([byte[]]$key) {
  $aes = [System.Security.Cryptography.Aes]::Create()
  $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
  $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
  $aes.Key = $key
  return $aes
}

# A body sealed under the key: the base64 text as ASCII bytes.
function Protect-Body([byte[]]$key, [byte[]]$plain) {
  $aes = New-Aes $key
  try {
    $aes.GenerateIV()
    $enc = $aes.CreateEncryptor()
    try { $ct = $enc.TransformFinalBlock($plain, 0, $plain.Length) } finally { $enc.Dispose() }
    $all = New-Object byte[] (16 + $ct.Length)
    [Array]::Copy($aes.IV, 0, $all, 0, 16)
    [Array]::Copy($ct, 0, $all, 16, $ct.Length)
  } finally { $aes.Dispose() }
  return ,[System.Text.Encoding]::ASCII.GetBytes([Convert]::ToBase64String($all))
}

# The bytes of a sealed body, or $null when it is not one under this key (or not UTF-8 text once opened).
function Unprotect-Body([byte[]]$key, [byte[]]$sealed) {
  $text = [System.Text.Encoding]::ASCII.GetString($sealed).Trim()
  if ($text -cnotmatch '^[A-Za-z0-9+/]+=*$') { return $null }
  $all = $null
  try { $all = [Convert]::FromBase64String($text) } catch { return $null }
  if ($all.Length -lt 32 -or $all.Length % 16 -ne 0) { return $null }
  $plain = $null
  $aes = New-Aes $key
  try {
    $iv = New-Object byte[] 16
    [Array]::Copy($all, 0, $iv, 0, 16)
    $aes.IV = $iv
    $dec = $aes.CreateDecryptor()
    try { $plain = $dec.TransformFinalBlock($all, 16, $all.Length - 16) } catch { $plain = $null } finally { $dec.Dispose() }
  } finally { $aes.Dispose() }
  if ($null -eq $plain) { return $null }
  try { $null = (New-Object System.Text.UTF8Encoding -ArgumentList $false, $true).GetString($plain) } catch { return $null }
  return ,$plain
}

# Nonces seen within the window: each is taken once; a full book refuses (fails closed).
$script:Nonces = @{}
function Test-FreshNonce([string]$nonce, [long]$nowMs) {
  foreach ($n in @($script:Nonces.Keys)) { if ($script:Nonces[$n] -lt $nowMs) { $script:Nonces.Remove($n) } }
  if ($script:Nonces.ContainsKey($nonce) -or $script:Nonces.Count -ge 10000) { return $false }
  $script:Nonces[$nonce] = $nowMs + 120000
  return $true
}

# A call against the stored key hash: the signature first (every character compared), then the time window, then the
# nonce, so unsigned calls never fill the nonce book. 'ok', 'bad-sig', 'stale' or 'replay'.
# Whether a call carries a time, a nonce and a signature of the right shape.
function Test-CallShaped($headers) {
  $time = $headers['x-pianor-time']; $nonce = $headers['x-pianor-nonce']; $sig = $headers['x-pianor-sig']
  return (($time -is [string]) -and $time -cmatch '^[0-9]{1,15}$' -and ($nonce -is [string]) -and $nonce -cmatch '^[0-9a-f]{32}$' -and ($sig -is [string]) -and $sig -cmatch '^[0-9a-f]{64}$')
}

function Test-Signature($req, $stored, [long]$nowMs) {
  $time = $req.Headers['x-pianor-time']; $nonce = $req.Headers['x-pianor-nonce']; $sig = $req.Headers['x-pianor-sig']
  if (-not ($stored -is [string]) -or $stored -cnotmatch '^[0-9a-f]{64}$') { return 'bad-sig' }
  if (-not ($time -is [string]) -or $time -cnotmatch '^[0-9]{1,15}$' -or -not ($nonce -is [string]) -or $nonce -cnotmatch '^[0-9a-f]{32}$' -or -not ($sig -is [string]) -or $sig -cnotmatch '^[0-9a-f]{64}$') { return 'bad-sig' }
  $base = @('pianor-call-1', $req.Method.ToUpperInvariant(), $req.Path, [string][long]$time, $nonce, (Get-Sha256Hex $req.Body)) -join "`n"
  $expected = Get-Hmac $stored $base
  $diff = 0
  for ($i = 0; $i -lt 64; $i++) { $diff = $diff -bor ([int][char]$expected[$i] -bxor [int][char]$sig[$i]) }
  if ($diff -ne 0) { return 'bad-sig' }
  if ([Math]::Abs($nowMs - [long]$time) -gt 60000) { return 'stale' }
  if (-not (Test-FreshNonce $nonce $nowMs)) { return 'replay' }
  return 'ok'
}

function New-Key {
  $bytes = New-Object byte[] 16
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
  return (($bytes | ForEach-Object { $_.ToString('x2') }) -join '')
}

# Five wrong keys in a row pause the home port for a minute.
$script:WrongKeys = 0
$script:PausedUntil = [DateTime]::MinValue
function Test-Paused { return ([DateTime]::UtcNow -lt $script:PausedUntil) }
function Add-WrongKey {
  $script:WrongKeys++
  if ($script:WrongKeys -ge 5) { $script:WrongKeys = 0; $script:PausedUntil = [DateTime]::UtcNow.AddSeconds(60) }
}

# ---- The security log (tools/home/securityLog.ts, SEC-15 in docs/home-network-security.md) ----

# One JSON line an event: the time, the event, and the address and path cut to 200 printable characters; never a key, a
# header or a body. Past its limit the older half is dropped. A log that cannot be written never stops the port.
function Get-Printable([string]$text) {
  $clean = [regex]::Replace($text, '[^\x20-\x7e]', '?')
  if ($clean.Length -gt 200) { $clean = $clean.Substring(0, 200) }
  return $clean
}

function Write-SecurityLog([string]$kind, [string]$address = '', [string]$path = '') {
  try {
    $entry = [ordered]@{ t = [DateTime]::UtcNow.ToString("yyyy-MM-dd'T'HH:mm:ss.fff'Z'", [System.Globalization.CultureInfo]::InvariantCulture); event = $kind }
    if ($address) { $entry['address'] = Get-Printable $address }
    if ($path) { $entry['path'] = Get-Printable $path }
    if (-not (Test-Path -LiteralPath $DataDir)) { New-Item -ItemType Directory -Path $DataDir | Out-Null }
    $line = ([pscustomobject]$entry | ConvertTo-Json -Compress) + "`n"
    [System.IO.File]::AppendAllText($SecurityLogFile, $line, (New-Object System.Text.UTF8Encoding $false))
    if ((Get-Item -LiteralPath $SecurityLogFile).Length -gt $SecurityLogMax) {
      $lines = @([System.IO.File]::ReadAllLines($SecurityLogFile) | Where-Object { $_ -ne '' })
      $keep = $lines[([int][Math]::Ceiling($lines.Count / 2))..($lines.Count - 1)]
      [System.IO.File]::WriteAllText($SecurityLogFile, (($keep -join "`n") + "`n"), (New-Object System.Text.UTF8Encoding $false))
    }
  } catch { }
}

# The counts since the last 'looked' line (tools/home/securityLog.ts countSinceLook), then a look written after them.
$RefusedEvents = @('not-private', 'bad-host', 'cross-origin', 'refused-local', 'wrong-key', 'stale-call', 'replayed-call', 'paused', 'too-big')
function Get-LogLook {
  $events = @()
  if (Test-Path -LiteralPath $SecurityLogFile -PathType Leaf) {
    foreach ($line in [System.IO.File]::ReadAllLines($SecurityLogFile)) {
      if ($line -eq '') { continue }
      try { $events += [string]($line | ConvertFrom-Json).event } catch { }
    }
  }
  $last = [Array]::LastIndexOf([string[]]$events, 'looked')
  $refused = 0; $paired = 0
  for ($i = $last + 1; $i -lt $events.Count; $i++) {
    if ($RefusedEvents -contains $events[$i]) { $refused++ }
    if ($events[$i] -eq 'paired') { $paired++ }
  }
  Write-SecurityLog 'looked'
  return [pscustomobject]@{ refused = $refused; paired = $paired }
}

# SEC-19: the categories Windows gives the connected networks (Public, Private, DomainAuthenticated); none where it has no
# such cmdlet (not Windows), so the helper is never refused there.
function Get-NetworkCategories {
  if ($null -eq (Get-Command Get-NetConnectionProfile -ErrorAction SilentlyContinue)) { return @() }
  try { return @(Get-NetConnectionProfile -ErrorAction Stop | ForEach-Object { [string]$_.NetworkCategory }) } catch { return @() }
}

function Test-PublicNetwork($categories) {
  return (@($categories) -contains 'Public')
}

# ---- The home state file (src/core/errands/homeFile.ts) ----

function Read-Home {
  if (-not (Test-Path -LiteralPath $HomeFile -PathType Leaf)) {
    return [pscustomobject]@{ schemaVersion = 1; rev = 0; helper = [pscustomobject]@{ on = $false }
      errands = [pscustomobject]@{ players = @(); coinCents = 50; lists = @(); cashIns = @(); history = @() } }
  }
  # a broken file, or one of another version (SEC-10), throws and is never overwritten (it holds the coin history); the
  # book's shape is held to Test-Book here and to the rules' schema by the game and the page. Windows PowerShell 5.1 keeps
  # date-like text as text.
  $state = $null
  try { $state = [System.IO.File]::ReadAllText($HomeFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json } catch { }
  if (-not (Test-HomeState $state)) {
    if (-not $script:BrokenLogged) { Write-SecurityLog 'broken-file' }
    $script:BrokenLogged = $true
    throw 'the home file is broken or of another version'
  }
  return $state
}

# The home file's shape (src/core/errands/homeFile.ts, SEC-10): version 1 as a number, a whole rev, only the known keys,
# helper.on a bool, a key hash of 64 lowercase hex digits if any, and a book that passes Test-Book.
function Test-HomeState($state) {
  if (-not ($state -is [System.Management.Automation.PSCustomObject])) { return $false }
  $names = @($state.PSObject.Properties | ForEach-Object { $_.Name })
  foreach ($name in $names) { if (@('schemaVersion', 'rev', 'helper', 'keyHash', 'keys', 'errands') -cnotcontains $name) { return $false } }
  $version = Get-Field $state 'schemaVersion'
  if (-not (($version -is [int] -or $version -is [long]) -and $version -eq 1)) { return $false }
  $rev = Get-Field $state 'rev'
  if (-not (($rev -is [int] -or $rev -is [long]) -and $rev -ge 0)) { return $false }
  $helper = Get-Field $state 'helper'
  if (-not ($helper -is [System.Management.Automation.PSCustomObject])) { return $false }
  $helperNames = @($helper.PSObject.Properties | ForEach-Object { $_.Name })
  if ($helperNames.Count -ne 1 -or $helperNames[0] -cne 'on' -or -not ($helper.on -is [bool])) { return $false }
  if ($names -ccontains 'keyHash') {
    $hash = Get-Field $state 'keyHash'
    if (-not ($hash -is [string]) -or $hash -cnotmatch '^[0-9a-f]{64}$') { return $false }
  }
  # each phone paired since phones had owners (SEC-09): its key hash, the power user it was paired for, and when
  if ($names -ccontains 'keys') {
    $keys = Get-Field $state 'keys'
    if (-not ($keys -is [array]) -or $keys.Count -gt 8) { return $false }
    foreach ($entry in $keys) { if (-not (Test-PhoneKey $entry)) { return $false } }
  }
  if (@(Get-PhoneHashes $state).Count -gt 8) { return $false }
  $errands = Get-Field $state 'errands'
  return (($errands -is [System.Management.Automation.PSCustomObject]) -and (Test-Book $errands))
}

# One paired phone of the home file (src/core/errands/homeFile.ts phoneKeySchema): exactly hash, owner, name, added.
function Test-PhoneKey($entry) {
  if (-not ($entry -is [System.Management.Automation.PSCustomObject])) { return $false }
  $entryNames = @($entry.PSObject.Properties | ForEach-Object { $_.Name })
  if ($entryNames.Count -ne 4) { return $false }
  foreach ($name in $entryNames) { if (@('hash', 'owner', 'name', 'added') -cnotcontains $name) { return $false } }
  if (-not ($entry.hash -is [string]) -or $entry.hash -cnotmatch '^[0-9a-f]{64}$') { return $false }
  if (-not ($entry.owner -is [string]) -or $entry.owner.Length -gt 64) { return $false }
  if (-not ($entry.name -is [string]) -or $entry.name.Length -gt 40) { return $false }
  return (($entry.added -is [int] -or $entry.added -is [long]) -and $entry.added -ge 0)
}

# Every paired phone's key hash: the one paired before owners (keyHash), then the others (keys).
function Get-PhoneHashes($state) {
  $hashes = @()
  if ($null -ne $state.PSObject.Properties['keyHash']) { $hashes += [string]$state.keyHash }
  if ($null -ne $state.PSObject.Properties['keys']) { foreach ($entry in @($state.keys)) { $hashes += [string]$entry.hash } }
  # each hash goes out on its own: callers gather them with @(...), so none, one and many all come back as an array
  return $hashes
}

# The paired phones as the errand manager lists them: an id (the first 16 hex digits of the hash) and whose it is.
function Get-PairedPhones($state) {
  $phones = @()
  if ($null -ne $state.PSObject.Properties['keyHash']) { $phones += [pscustomobject]@{ id = $state.keyHash.Substring(0, 16); owner = ''; name = ''; added = 0 } }
  if ($null -ne $state.PSObject.Properties['keys']) {
    foreach ($entry in @($state.keys)) { $phones += [pscustomobject]@{ id = $entry.hash.Substring(0, 16); owner = $entry.owner; name = $entry.name; added = $entry.added } }
  }
  return $phones
}

function Write-Home($state) {
  if (-not (Test-HomeState $state)) { throw 'refusing to write a home file that breaks its shape' }
  if (-not (Test-Path -LiteralPath $DataDir)) { New-Item -ItemType Directory -Path $DataDir | Out-Null }
  $temp = $HomeFile + '.tmp'
  [System.IO.File]::WriteAllText($temp, ($state | ConvertTo-Json -Depth 32 -Compress), (New-Object System.Text.UTF8Encoding $false))
  Move-Item -LiteralPath $temp -Destination $HomeFile -Force
}

function Get-Status($state) {
  $phones = @(Get-PairedPhones $state)
  return [pscustomobject]@{ on = [bool]$state.helper.on; paired = ($phones.Count -gt 0); phones = $phones; homePort = $HomePort; addresses = (Get-OwnAddresses) }
}

# ---- Answers: @{ Code; Type; Body (bytes); Headers }; $null drops the connection ----

function New-Answer([int]$code, $value) {
  $text = ''
  if ($null -ne $value) { $text = $value | ConvertTo-Json -Depth 32 -Compress }
  return @{ Code = $code; Type = 'application/json'; Body = [System.Text.Encoding]::UTF8.GetBytes($text); Headers = @{ 'Cache-Control' = 'no-store' } }
}

# Reads or writes the book: { rev, errands }; a write names the rev it read, else 409 with the current one.
# A written book's shape, a structural subset of the rules' schema (src/core/errands/errands.ts) that tools/home/server.ts holds
# a book to in full: the limits that keep the file small and the words the parent's page shows.
function Test-Text($value, [int]$max, [bool]$optional) {
  if ($null -eq $value) { return $optional }
  if (-not ($value -is [string]) -or $value.Length -lt 1 -or $value.Length -gt $max) { return $false }
  foreach ($c in $value.ToCharArray()) { if ([int]$c -lt 0x20 -or [int]$c -eq 0x7f) { return $false } }
  return $true
}

function Get-Field($object, [string]$name) {
  $property = $object.PSObject.Properties[$name]
  if ($null -eq $property) { return $null }
  # the comma keeps an array whole: a function's output is unrolled, so an empty or one-item array would come back as nothing or as the item
  return ,$property.Value
}

# Who set it (ft_Y_17.AC28, setBySchema): no stamp, or exactly an owner and a name, both short (an owner is a profile id, so no control characters).
function Test-Stamp($stamped) {
  $property = $stamped.PSObject.Properties['by']
  if ($null -eq $property) { return $true }
  $by = $property.Value
  if (-not ($by -is [System.Management.Automation.PSCustomObject])) { return $false }
  $names = @($by.PSObject.Properties | ForEach-Object { $_.Name })
  if ($names.Count -ne 2 -or $names -cnotcontains 'owner' -or $names -cnotcontains 'name') { return $false }
  return ((Test-Text $by.owner 64 $false) -and (Test-Text $by.name 40 $false))
}

function Test-Words($errand) {
  if (-not ($errand -is [System.Management.Automation.PSCustomObject])) { return $false }
  if (-not ((Test-Text (Get-Field $errand 'words') 60 $false) -and (Test-Text (Get-Field $errand 'line') 120 $true))) { return $false }
  if (-not (Test-Stamp $errand)) { return $false }
  # an errand's steps (ft_Y_17.AC23): at most 6, each a few words
  $steps = Get-Field $errand 'steps'
  if ($null -eq $steps) { return $true }
  if (-not ($steps -is [array]) -or $steps.Count -lt 1 -or $steps.Count -gt 6) { return $false }
  foreach ($step in $steps) {
    if (-not ($step -is [System.Management.Automation.PSCustomObject]) -or -not (Test-Text (Get-Field $step 'words') 60 $false)) { return $false }
  }
  return $true
}

function Test-Book($book) {
  $players = Get-Field $book 'players'
  $cents = Get-Field $book 'coinCents'
  if (-not ($players -is [array]) -or $players.Count -gt 16) { return $false }
  if (-not ($cents -is [int] -or $cents -is [long]) -or $cents -lt 1 -or $cents -gt 100000) { return $false }
  foreach ($name in @('lists', 'cashIns', 'history')) { if (-not ((Get-Field $book $name) -is [array])) { return $false } }
  # the phones' signed coin record (SEC-12): its shape only; the phones check its signature
  $ledger = Get-Field $book 'ledger'
  if ($null -ne $ledger) {
    if (-not ($ledger -is [System.Management.Automation.PSCustomObject])) { return $false }
    $seq = Get-Field $ledger 'seq'
    $mac = Get-Field $ledger 'mac'
    if (-not ($seq -is [int] -or $seq -is [long]) -or $seq -lt 1) { return $false }
    if (-not ($mac -is [string]) -or $mac -cnotmatch '^[0-9a-f]{64}$') { return $false }
    $entries = Get-Field $ledger 'entries'
    if (-not ($entries -is [array]) -or $entries.Count -gt 100000) { return $false }
    foreach ($entry in $entries) {
      if (-not ($entry -is [System.Management.Automation.PSCustomObject])) { return $false }
      if (@('granted', 'paid') -cnotcontains (Get-Field $entry 'kind')) { return $false }
      if (-not (Test-Text (Get-Field $entry 'player') 64 $false) -or -not (Test-Text (Get-Field $entry 'ref') 64 $false)) { return $false }
      $coins = Get-Field $entry 'coins'
      if (-not ($coins -is [int] -or $coins -is [long]) -or $coins -lt 1) { return $false }
      $cents = Get-Field $entry 'cents'
      if ($null -ne $cents -and (-not ($cents -is [int] -or $cents -is [long]) -or $cents -lt 1 -or $cents -gt 100000)) { return $false }
    }
  }
  # each player's week for the phone page (ft_Y_18.AC6): its shape only; the phone checks the rest
  $weeks = Get-Field $book 'weeks'
  if ($null -ne $weeks) {
    if (-not ($weeks -is [array]) -or $weeks.Count -gt 16) { return $false }
    foreach ($week in $weeks) {
      if (-not ($week -is [System.Management.Automation.PSCustomObject])) { return $false }
      if (-not (Test-Text (Get-Field $week 'player') 64 $false)) { return $false }
      $minutes = Get-Field $week 'minutes'
      $pieces = Get-Field $week 'pieces'
      if (-not ($minutes -is [array]) -or $minutes.Count -ne 7 -or -not ($pieces -is [array]) -or $pieces.Count -gt 12) { return $false }
    }
  }
  $saved = Get-Field $book 'saved'
  if ($null -ne $saved) {
    if (-not ($saved -is [array]) -or $saved.Count -gt 16) { return $false }
    foreach ($errand in $saved) { if (-not (Test-Words $errand)) { return $false } }
  }
  # the whiteboard's open tasks (ft_Y_17.AC40): at most 16, each up to 8 errands of a few words
  $board = Get-Field $book 'board'
  if ($null -ne $board) {
    if (-not ($board -is [array]) -or $board.Count -gt 16) { return $false }
    foreach ($task in $board) {
      if (-not ($task -is [System.Management.Automation.PSCustomObject]) -or -not (Test-Stamp $task)) { return $false }
      $errands = Get-Field $task 'errands'
      if (-not ($errands -is [array]) -or $errands.Count -lt 1 -or $errands.Count -gt 8) { return $false }
      foreach ($errand in $errands) { if (-not (Test-Words $errand)) { return $false } }
    }
  }
  # the stamps of what couriers offer and of the lists that repeat; the page checks the rest
  foreach ($name in @('offers', 'schedules')) {
    $sent = Get-Field $book $name
    if ($null -eq $sent) { continue }
    if (-not ($sent -is [array])) { return $false }
    foreach ($entry in $sent) { if (-not ($entry -is [System.Management.Automation.PSCustomObject]) -or -not (Test-Stamp $entry)) { return $false } }
  }
  foreach ($list in (Get-Field $book 'lists')) {
    if (-not ($list -is [System.Management.Automation.PSCustomObject])) { return $false }
    $errands = Get-Field $list 'errands'
    if (-not ($errands -is [array]) -or $errands.Count -lt 1 -or $errands.Count -gt 8) { return $false }
    foreach ($errand in $errands) { if (-not (Test-Words $errand)) { return $false } }
  }
  return $true
}

function Invoke-Book($req, $signer = $null) {
  $state = Read-Home
  if ($req.Method -eq 'GET') {
    if ($null -eq $signer) { return (New-Answer 200 ([pscustomobject]@{ rev = $state.rev; errands = $state.errands })) }
    # a phone is told whose it is (SEC-09): the power user it was paired for, none for one paired before owners
    $me = [pscustomobject]@{ owner = ''; name = '' }
    if ($null -ne $state.PSObject.Properties['keys']) {
      foreach ($entry in @($state.keys)) { if ($entry.hash -ceq $signer) { $me = [pscustomobject]@{ owner = $entry.owner; name = $entry.name } } }
    }
    return (New-Answer 200 ([pscustomobject]@{ rev = $state.rev; errands = $state.errands; me = $me }))
  }
  if ($req.Method -ne 'PUT') { return (New-Answer 405 $null) }
  if ($null -eq $req.Body) { Write-SecurityLog 'too-big' $req.Remote $req.Path; return (New-Answer 413 $null) }
  $change = $null
  try { $change = [System.Text.Encoding]::UTF8.GetString($req.Body) | ConvertFrom-Json } catch { }
  if (-not ($change -is [System.Management.Automation.PSCustomObject])) { return (New-Answer 400 $null) }
  $rev = $change.rev
  $errands = $change.errands
  if (-not ($rev -is [int] -or $rev -is [long]) -or $rev -lt 0 -or -not ($errands -is [System.Management.Automation.PSCustomObject])) { return (New-Answer 400 $null) }
  if (-not (Test-Book $errands)) { return (New-Answer 400 $null) }
  if ($rev -ne $state.rev) { return (New-Answer 409 ([pscustomobject]@{ rev = $state.rev })) }
  $state.rev = [int]$state.rev + 1
  $state.errands = $errands
  Write-Home $state
  return (New-Answer 200 ([pscustomobject]@{ rev = $state.rev }))
}

# The game's calls on the game's port: loopback, the game's own Host, and the X-Pianor-Home header.
function Invoke-Local($req) {
  $loopback = @('127.0.0.1', '::1', '::ffff:127.0.0.1') -contains $req.Remote
  if (-not $loopback -or -not (Test-HostAllowed $req.Headers['host'] @() $Port) -or $req.Headers['x-pianor-home'] -ne '1' -or -not (Test-SameOrigin $req.Headers)) {
    Write-SecurityLog 'refused-local' $req.Remote $req.Path
    return (New-Answer 403 $null)
  }
  if ($req.Path -eq '/home-api/book') { return (Invoke-Book $req) }
  if ($req.Method -ne 'POST' -and $req.Path -ne '/home-api/status') { return (New-Answer 405 $null) }
  # the main menu's door (leave the game): answer, then the loop below ends the script, which closes this window and both ports
  if ($req.Path -eq '/home-api/quit') { $script:Quit = $true; return (New-Answer 200 $null) }
  if ($req.Path -eq '/home-api/helper') {
    $on = $null
    if ($null -ne $req.Body) { try { $on = ([System.Text.Encoding]::UTF8.GetString($req.Body) | ConvertFrom-Json).on } catch { } }
    if (-not ($on -is [bool])) { return (New-Answer 400 $null) }
    # SEC-19: never on a network Windows calls Public (a cafe, a hotel); the parent sets the home Wi-Fi to Private
    if ($on -and (Test-PublicNetwork (Get-NetworkCategories))) { Write-SecurityLog 'public-network'; return (New-Answer 412 $null) }
    # on: the file is checked first (a broken file opens nothing), then the port opens, and the file says on only once it
    # is open; off: the port closes first, so it closes even while the file is broken (SEC-10)
    $state = $null
    if ($on) { $state = Read-Home }
    if (-not (Set-HomePort $on)) { return (New-Answer 500 $null) }
    if (-not $on) { $state = Read-Home }
    $state.helper.on = $on
    Write-Home $state
    if ($on) { Write-SecurityLog 'helper-on' } else { Write-SecurityLog 'helper-off' }
    return (New-Answer 200 (Get-Status $state))
  }
  # the security log's counts since the manager last looked (SEC-15): the log only, not the home file
  if ($req.Path -eq '/home-api/look') { return (New-Answer 200 (Get-LogLook)) }
  $state = Read-Home
  if ($req.Path -eq '/home-api/status' -and $req.Method -eq 'GET') { return (New-Answer 200 (Get-Status $state)) }
  # a phone for the power user who asks (SEC-09): the others stay paired
  if ($req.Path -eq '/home-api/pair') {
    $ask = $null
    if ($null -ne $req.Body) { try { $ask = [System.Text.Encoding]::UTF8.GetString($req.Body) | ConvertFrom-Json } catch { } }
    if (-not ($ask -is [System.Management.Automation.PSCustomObject]) -or -not (Test-Text (Get-Field $ask 'owner') 64 $false) -or -not (Test-Text (Get-Field $ask 'name') 40 $false)) { return (New-Answer 400 $null) }
    if (@(Get-PhoneHashes $state).Count -ge 8) { return (New-Answer 409 $null) }
    $key = New-Key
    $entry = [pscustomobject]@{ hash = (Get-KeyHash $key); owner = [string]$ask.owner; name = [string]$ask.name; added = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() }
    $keys = @()
    if ($null -ne $state.PSObject.Properties['keys']) { $keys = @($state.keys) }
    $state | Add-Member -NotePropertyName keys -NotePropertyValue (@($keys) + @($entry)) -Force
    Write-Home $state
    Write-SecurityLog 'paired'
    return (New-Answer 200 ([pscustomobject]@{ key = $key }))
  }
  # one phone unpaired by its id, or every phone (and the coin record, SEC-12) with all
  if ($req.Path -eq '/home-api/unpair') {
    $ask = $null
    if ($null -ne $req.Body) { try { $ask = [System.Text.Encoding]::UTF8.GetString($req.Body) | ConvertFrom-Json } catch { } }
    if (-not ($ask -is [System.Management.Automation.PSCustomObject])) { return (New-Answer 400 $null) }
    $all = Get-Field $ask 'all'
    $id = Get-Field $ask 'id'
    if ($all -is [bool] -and $all) {
      if ($null -ne $state.PSObject.Properties['keyHash']) { $state.PSObject.Properties.Remove('keyHash') }
      if ($null -ne $state.PSObject.Properties['keys']) { $state.PSObject.Properties.Remove('keys') }
      if ($null -ne $state.errands.PSObject.Properties['ledger']) { $state.errands.PSObject.Properties.Remove('ledger') }
      # the coin check handed to the desk goes with the record (ft_Y_17.AC27)
      if ($null -ne $state.errands.PSObject.Properties['desk']) { $state.errands.PSObject.Properties.Remove('desk') }
    } elseif ($id -is [string]) {
      $found = $false
      if ($null -ne $state.PSObject.Properties['keyHash'] -and $state.keyHash.Substring(0, 16) -ceq $id) { $state.PSObject.Properties.Remove('keyHash'); $found = $true }
      if ($null -ne $state.PSObject.Properties['keys']) {
        $kept = @(@($state.keys) | Where-Object { $_.hash.Substring(0, 16) -cne $id })
        if ($kept.Count -ne @($state.keys).Count) { $found = $true }
        $state | Add-Member -NotePropertyName keys -NotePropertyValue $kept -Force
      }
      if (-not $found) { return (New-Answer 404 $null) }
    } else { return (New-Answer 400 $null) }
    Write-Home $state
    Write-SecurityLog 'unpaired'
    return (New-Answer 200 (Get-Status $state))
  }
  return (New-Answer 404 $null)
}

# The home port: the parent's page and the book, for private addresses with the paired key.
function Invoke-Home($req) {
  if (-not (Test-PrivateAddress $req.Remote)) { Write-SecurityLog 'not-private' $req.Remote $req.Path; return $null }
  if (-not (Test-HostAllowed $req.Headers['host'] (Get-OwnAddresses) $HomePort)) { Write-SecurityLog 'bad-host' $req.Remote $req.Path; return (New-Answer 403 $null) }
  if (-not (Test-SameOrigin $req.Headers) -and -not (Test-PageOpened $req.Headers $req.Method $req.Path)) { Write-SecurityLog 'cross-origin' $req.Remote $req.Path; return (New-Answer 403 $null) }
  if (Test-Paused) { Write-SecurityLog 'paused' $req.Remote $req.Path; return (New-Answer 429 $null) }
  if ($req.Path -eq '/api/book') {
    # a call with no signature of the right shape is refused before its size is: the same order as the Node server
    if ((Test-CallShaped $req.Headers) -and $null -eq $req.Body) { Write-SecurityLog 'too-big' $req.Remote $req.Path; return (New-Answer 413 $null) }
    $state = Read-Home
    $stored = $null
    $nowMs = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
    # every paired phone's key (SEC-09): the first whose signature holds decides; one that does not never takes the nonce
    $check = 'bad-sig'
    foreach ($hash in @(Get-PhoneHashes $state)) {
      $check = Test-Signature $req $hash $nowMs
      if ($check -ne 'bad-sig') { $stored = $hash; break }
    }
    if ($check -ne 'ok') {
      $kinds = @{ 'bad-sig' = 'wrong-key'; 'stale' = 'stale-call'; 'replay' = 'replayed-call' }
      Write-SecurityLog $kinds[$check] $req.Remote $req.Path
      Add-WrongKey
      # the laptop's time, so a phone whose clock is off can sign again with it
      $refused = New-Answer 401 $null
      $refused.Headers['X-Pianor-Time'] = [string]$nowMs
      return $refused
    }
    $script:WrongKeys = 0
    # the body is sealed under the key (SEC-08); one that does not open is refused, though its signature was right
    $sealKey = Get-SealKey $stored
    $answer = $null
    if ($req.Body.Length -gt 0) {
      $plain = Unprotect-Body $sealKey $req.Body
      if ($null -eq $plain) { $answer = New-Answer 400 $null } else { $req.Body = $plain }
    }
    if ($null -eq $answer) { $answer = Invoke-Book $req $stored }
    if ($answer.Body.Length -gt 0) { $answer.Body = Protect-Body $sealKey $answer.Body }
    $answer.Type = 'text/plain'
    $answer.Headers['X-Pianor-Answer-Sig'] = Get-Hmac $stored (Get-AnswerBase $answer.Code $req.Headers['x-pianor-nonce'] $answer.Body)
    return $answer
  }
  if ($req.Method -ne 'GET' -and $req.Method -ne 'HEAD') { return (New-Answer 405 $null) }
  $name = $req.Path.TrimStart('/')
  if ($name -eq '') { $name = 'index.html' }
  if ($name -cnotmatch '^[A-Za-z0-9_-][A-Za-z0-9_.-]*$' -or -not $Types.ContainsKey([System.IO.Path]::GetExtension($name).ToLowerInvariant())) { return (New-Answer 404 $null) }
  # only a name the folder lists, letter for letter (as the Node server; Windows paths ignore case)
  $listed = @(Get-ChildItem -LiteralPath $PageDir -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -ceq $name })
  if ($listed.Count -eq 0) { return (New-Answer 404 $null) }
  $file = $listed[0].FullName
  $type = Get-Type $file
  $headers = @{ 'Cache-Control' = 'no-cache'; 'X-Content-Type-Options' = 'nosniff'; 'Referrer-Policy' = 'no-referrer' }
  if ($type.StartsWith('text/html')) { $headers['Content-Security-Policy'] = "default-src 'self'; img-src 'self' data:; frame-ancestors 'self'" }
  return @{ Code = 200; Type = $type; Body = [System.IO.File]::ReadAllBytes($file); Headers = $headers }
}

# The game's port: the game's files, and the game's home calls.
function Invoke-Game($req) {
  if ($req.Path.StartsWith('/home-api/')) { return (Invoke-Local $req) }
  $file = Resolve-FileIn $Root $req.Path
  if ($null -eq $file) { return @{ Code = 404; Type = 'text/plain'; Body = [System.Text.Encoding]::ASCII.GetBytes('Not found'); Headers = @{} } }
  return @{ Code = 200; Type = (Get-Type $file); Body = [System.IO.File]::ReadAllBytes($file); Headers = @{ 'Cache-Control' = 'no-cache' } }
}

# Every answer goes through here, so an unexpected error is a 500 and the server goes on.
function Get-Answer($handler, $req) {
  try { return (& $handler $req) } catch { return (New-Answer 500 $null) }
}

if ($LoadOnly) { return }

# ---- Transports ----

$Reasons = @{ 200 = 'OK'; 400 = 'Bad Request'; 401 = 'Unauthorized'; 403 = 'Forbidden'; 404 = 'Not Found'; 405 = 'Method Not Allowed'; 409 = 'Conflict'; 412 = 'Precondition Failed'; 413 = 'Payload Too Large'; 429 = 'Too Many Requests'; 500 = 'Internal Server Error' }

function Send-Raw($stream, $answer, [bool]$head) {
  $reason = $Reasons[$answer.Code]
  $lines = "HTTP/1.1 $($answer.Code) $reason`r`nContent-Type: $($answer.Type)`r`nContent-Length: $($answer.Body.Length)`r`nConnection: close`r`n"
  foreach ($k in $answer.Headers.Keys) { $lines += "${k}: $($answer.Headers[$k])`r`n" }
  $bytes = [System.Text.Encoding]::ASCII.GetBytes($lines + "`r`n")
  $stream.Write($bytes, 0, $bytes.Length)
  if (-not $head -and $answer.Body.Length -gt 0) { $stream.Write($answer.Body, 0, $answer.Body.Length) }
}

# One request from a TCP connection: request line, headers (lower-case names), and a body of at most $MaxBody bytes
# ($null when it is larger). The whole request must come within 2 seconds: one loop serves both ports, so a slow sender on
# the home network must not hold the game's own server.
function Read-TcpRequest($client) {
  $clock = [System.Diagnostics.Stopwatch]::StartNew()
  $stream = $client.GetStream()
  $head = New-Object System.Collections.Generic.List[byte]
  while ($head.Count -lt 8192) {
    $left = 2000 - $clock.ElapsedMilliseconds
    if ($left -le 0) { return $null }
    $client.ReceiveTimeout = [int]$left
    $b = $stream.ReadByte()
    if ($b -lt 0) { return $null }
    $head.Add([byte]$b)
    $n = $head.Count
    if ($n -ge 4 -and $head[$n - 4] -eq 13 -and $head[$n - 3] -eq 10 -and $head[$n - 2] -eq 13 -and $head[$n - 1] -eq 10) { break }
  }
  $n = $head.Count
  if (-not ($n -ge 4 -and $head[$n - 4] -eq 13 -and $head[$n - 3] -eq 10 -and $head[$n - 2] -eq 13 -and $head[$n - 1] -eq 10)) { return $null }
  $lines = [System.Text.Encoding]::ASCII.GetString($head.ToArray()) -split "`r`n"
  $parts = $lines[0].Split(' ')
  if ($parts.Length -lt 3) { return $null }
  $headers = @{}
  foreach ($line in $lines[1..($lines.Length - 1)]) {
    $at = $line.IndexOf(':')
    if ($at -gt 0) { $headers[$line.Substring(0, $at).Trim().ToLowerInvariant()] = $line.Substring($at + 1).Trim() }
  }
  $length = 0
  if ($headers.ContainsKey('content-length')) { $length = [int]$headers['content-length'] }
  $body = New-Object byte[] 0
  if ($length -gt $MaxBody) { $body = $null }
  elseif ($length -gt 0) {
    $body = New-Object byte[] $length
    $read = 0
    while ($read -lt $length) {
      $left = 2000 - $clock.ElapsedMilliseconds
      if ($left -le 0) { return $null }
      $client.ReceiveTimeout = [int]$left
      $got = $stream.Read($body, $read, $length - $read)
      if ($got -le 0) { return $null }
      $read += $got
    }
  }
  $remote = $client.Client.RemoteEndPoint.Address
  if ($remote.IsIPv4MappedToIPv6) { $remote = $remote.MapToIPv4() }
  return @{ Method = $parts[0]; Path = ($parts[1] -split '\?')[0]; Headers = $headers; Body = $body; Remote = $remote.ToString(); Stream = $stream }
}

function Serve-Tcp($client, $handler) {
  try {
    # a reader that takes nothing must not hold the loop either
    $client.SendTimeout = 2000
    $req = Read-TcpRequest $client
    if ($null -ne $req) {
      $answer = Get-Answer $handler $req
      if ($null -ne $answer) { Send-Raw $req.Stream $answer ($req.Method -eq 'HEAD') }
    }
  } catch {
    # an idle or closed connection; the next request goes on
  } finally {
    $client.Close()
  }
}

function Serve-Context($context) {
  $request = $context.Request
  $response = $context.Response
  try {
    $headers = @{}
    foreach ($k in $request.Headers.AllKeys) { $headers[$k.ToLowerInvariant()] = $request.Headers[$k] }
    $body = New-Object byte[] 0
    # loopback only (the game's own calls): no time limit beyond HttpListener's own; the home port is the TCP one above
    if ($request.HasEntityBody) {
      $buffer = New-Object System.IO.MemoryStream
      $chunk = New-Object byte[] 4096
      while (($got = $request.InputStream.Read($chunk, 0, $chunk.Length)) -gt 0 -and $buffer.Length -le $MaxBody) { $buffer.Write($chunk, 0, $got) }
      if ($buffer.Length -gt $MaxBody) { $body = $null } else { $body = $buffer.ToArray() }
    }
    $req = @{ Method = $request.HttpMethod; Path = ($request.RawUrl -split '\?')[0]; Headers = $headers; Body = $body; Remote = $request.RemoteEndPoint.Address.ToString() }
    $answer = Get-Answer ${function:Invoke-Game} $req
    $response.StatusCode = $answer.Code
    $response.ContentType = $answer.Type
    foreach ($k in $answer.Headers.Keys) { $response.AddHeader($k, $answer.Headers[$k]) }
    # one call a connection, as on the TCP port: no answer can ever be read as the answer to the next call
    $response.KeepAlive = $false
    $response.ContentLength64 = $answer.Body.Length
    if ($request.HttpMethod -ne 'HEAD' -and $answer.Body.Length -gt 0) { $response.OutputStream.Write($answer.Body, 0, $answer.Body.Length) }
  } catch {
    # a browser that closed the connection early; the next request goes on
    try { $response.StatusCode = 500 } catch { }
  } finally {
    try { $response.Close() } catch { }
  }
}

function Start-Message {
  $script:Started = $true
  Write-Host 'Pianor is running. Keep this window open while you play; close it to stop Pianor.'
  Write-Host "Address: $Url"
  Open-Game
}

# The home port (TCP on every interface) opened or closed; false when it cannot open (another program has the port).
$script:HomeListener = $null
$script:HomeTask = $null
function Set-HomePort([bool]$on) {
  if ($on -and $null -eq $script:HomeListener) {
    try {
      $listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Any, $HomePort)
      $listener.Start()
      $script:HomeListener = $listener
      $script:HomeTask = $listener.AcceptTcpClientAsync()
    } catch {
      Write-Host "The home helper could not open port ${HomePort}: $($_.Exception.Message)"
      return $false
    }
  } elseif (-not $on -and $null -ne $script:HomeListener) {
    $script:HomeListener.Stop(); $script:HomeListener = $null; $script:HomeTask = $null
  }
  return $true
}

# The game's port (HttpListener, else TCP on loopback) and, while the helper is on, the home port (TCP on every
# interface), served by one loop that waits on both.
function Serve-All {
  $http = $null; $tcp = $null
  try {
    $http = [System.Net.HttpListener]::new()
    $http.Prefixes.Add("http://localhost:$Port/")
    $http.Start()
  } catch {
    $http = $null
    $tcp = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, $Port)
    $tcp.Start()
  }
  Start-Message
  $on = $false
  try { $on = [bool](Read-Home).helper.on } catch { }
  # SEC-19 at start too: a laptop that moved to a Public network does not reopen the port
  $public = $on -and (Test-PublicNetwork (Get-NetworkCategories))
  if ($public) { Write-SecurityLog 'public-network' }
  if ($on -and ($public -or -not (Set-HomePort $true))) {
    # the file says off again, so the teacher's Home page shows the helper as it is
    try { $state = Read-Home; $state.helper.on = $false; Write-Home $state } catch { }
  }
  if ($null -ne $http) { $gameTask = $http.GetContextAsync() } else { $gameTask = $tcp.AcceptTcpClientAsync() }
  while ($true) {
    $tasks = @($gameTask)
    if ($null -ne $script:HomeTask) { $tasks += $script:HomeTask }
    $done = [System.Threading.Tasks.Task]::WaitAny([System.Threading.Tasks.Task[]]$tasks, 500)
    if ($done -lt 0) { continue }
    if ($done -eq 0) {
      $result = $gameTask.Result
      if ($null -ne $http) { $gameTask = $http.GetContextAsync(); Serve-Context $result }
      else { $gameTask = $tcp.AcceptTcpClientAsync(); Serve-Tcp $result ${function:Invoke-Game} }
    } else {
      $client = $null
      try { $client = $script:HomeTask.Result } catch { }
      $script:HomeTask = $script:HomeListener.AcceptTcpClientAsync()
      if ($null -ne $client) { Serve-Tcp $client ${function:Invoke-Home} }
    }
    if ($script:Quit) { Set-HomePort $false | Out-Null; exit 0 }
  }
}

if (-not (Test-Path -LiteralPath (Join-Path $Root 'index.html'))) {
  Write-Host "The game files are missing: expected $Root\index.html. Unpack the whole zip again."
  Read-Host 'Press Enter to close'
  exit 1
}

$probe = [System.Net.Sockets.TcpClient]::new()
$busy = $true
try { $probe.Connect('127.0.0.1', $Port) } catch { $busy = $false }
$probe.Close()
if ($busy) {
  # Pianor already serving (a second double-click): open another window on it. Another program on the port: say so.
  $ours = $false
  try { $ours = (Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 "http://localhost:$Port/").Content -match '<title>Pianor</title>' } catch { }
  if ($ours) { Open-Game; exit 0 }
  Write-Host "Another program uses port $Port, so Pianor cannot start. Close that program, or restart the computer, and try again."
  Read-Host 'Press Enter to close'
  exit 1
}

$script:Started = $false
try {
  Serve-All
} catch {
  # the local server could not start (or stopped): say why and keep the window open until the player has read it
  Write-Host "Pianor could not start: $($_.Exception.Message)"
  Read-Host 'Press Enter to close'
  exit 1
}

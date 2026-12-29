# Makes the key that signs the Android app. Run it once, by the owner of the game.
# The password is typed here and stays on this computer. Git ignores both files.
$ErrorActionPreference = 'Stop'
$key = Join-Path $HOME 'chatukcha.jks'
$settings = Join-Path $PSScriptRoot '..\android\keystore.properties'
if (Test-Path $key) { Write-Host "There is a key already: $key. Nothing was changed."; exit 1 }
$tool = 'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
if (-not (Test-Path $tool)) { Write-Host 'Android Studio is needed first.'; exit 1 }

$one = Read-Host 'Choose a password (6 characters or more)' -MaskInput
$two = Read-Host 'The same password again' -MaskInput
if ($one -cne $two -or $one.Length -lt 6 -or $one -match '[^\x21-\x7E]|\\') { Write-Host 'The passwords differ, are too short, or have a space, a backslash or a special letter. Please start again.'; exit 1 }

$env:CTC_KEY = $one
& $tool -genkeypair -keystore $key -alias chatukcha -keyalg RSA -keysize 4096 -validity 10000 -dname 'CN=Cha Tuk Chak' -storepass:env CTC_KEY -keypass:env CTC_KEY
$made = $LASTEXITCODE -eq 0
Remove-Item Env:CTC_KEY
if (-not $made) { Write-Host 'The key could not be made.'; exit 1 }
[IO.File]::WriteAllLines($settings, @("storeFile=$($key.Replace('\', '/'))", "storePassword=$one", 'keyAlias=chatukcha', "keyPassword=$one"))
Write-Host "Done. Keep a copy of $key and the password somewhere safe: without them, nobody can update the app any more."

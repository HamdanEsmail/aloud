# Makes a short spoken test recording with the voice that is built into Windows.
#
#   powershell -File scripts/make-test-voice.ps1
#
# It writes tmp/test-voice.wav in the format the transcriber expects (16,000
# samples a second, 16-bit, one channel) and tmp/test-voice.txt with the words
# that were spoken. scripts/speech-probe.mjs then plays that recording to the
# real transcriber, so speech-to-text can be tested without a microphone.
param(
  [string]$Text = "A vaccine gives your body a harmless piece of the germ, or the instructions to make one, so you do not actually get sick from it. Your immune system notices that piece, treats it as an invader, and makes antibodies that fit it. After that, memory cells stay behind, so if the real germ shows up later your body responds much faster."
)

Add-Type -AssemblyName System.Speech

$project = if ($PSScriptRoot) { Split-Path $PSScriptRoot -Parent } else { (Get-Location).Path }
$folder = Join-Path $project "tmp"
New-Item -ItemType Directory -Force $folder | Out-Null
$wav = Join-Path $folder "test-voice.wav"

$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(
  16000,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono
)
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  $voice.SetOutputToWaveFile($wav, $format)
  $voice.Speak($Text)
} finally {
  $voice.Dispose()
}

Set-Content -Path (Join-Path $folder "test-voice.txt") -Value $Text -Encoding utf8
$seconds = [Math]::Round((Get-Item $wav).Length / 32000, 1)
"Wrote $wav ($seconds seconds of speech)"

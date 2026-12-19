# Makes a short spoken test recording with the voice that is built into Windows.
#
#   powershell -File scripts/make-test-voice.ps1
#
# It writes tmp/test-voice.wav in the format the transcriber expects (16,000
# samples a second, 16-bit, one channel) and tmp/test-voice.txt with the words
# that were spoken. scripts/speech-probe.mjs then plays that recording to the
# real transcriber, so speech-to-text can be tested without a microphone.
#
# The options are for other recordings, such as the two answers the demo video
# replays (see scripts/record-demo.mjs):
#
#   -Name      the file name to write under tmp/, without ".wav"
#   -TextFile  a text file to read out, instead of -Text
#   -Voice     the name of an installed Windows voice
param(
  [string]$Text = "A vaccine gives your body a harmless piece of the germ, or the instructions to make one, so you do not actually get sick from it. Your immune system notices that piece, treats it as an invader, and makes antibodies that fit it. After that, memory cells stay behind, so if the real germ shows up later your body responds much faster.",
  [string]$Name = "test-voice",
  [string]$TextFile = "",
  [string]$Voice = ""
)

Add-Type -AssemblyName System.Speech

$project = if ($PSScriptRoot) { Split-Path $PSScriptRoot -Parent } else { (Get-Location).Path }
if ($TextFile) {
  $source = if ([System.IO.Path]::IsPathRooted($TextFile)) { $TextFile } else { Join-Path $project $TextFile }
  $Text = (Get-Content -Path $source -Raw -Encoding utf8).Trim()
}
$folder = Join-Path $project "tmp"
New-Item -ItemType Directory -Force $folder | Out-Null
$wav = Join-Path $folder "$Name.wav"

$format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(
  16000,
  [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen,
  [System.Speech.AudioFormat.AudioChannel]::Mono
)
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
  if ($Voice) { $speaker.SelectVoice($Voice) }
  $speaker.SetOutputToWaveFile($wav, $format)
  $speaker.Speak($Text)
} finally {
  $speaker.Dispose()
}

Set-Content -Path (Join-Path $folder "$Name.txt") -Value $Text -Encoding utf8
$seconds = [Math]::Round((Get-Item $wav).Length / 32000, 1)
"Wrote $wav ($seconds seconds of speech)"

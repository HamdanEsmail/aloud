// Runs on the browser's audio thread. It turns microphone sound into the
// format the transcriber expects: 16,000 samples a second, 16-bit, mono,
// delivered in chunks of a tenth of a second.
//
// Microphones usually record at 44,100 or 48,000 samples a second, so this
// averages neighbouring samples together to bring the rate down.

const TARGET_RATE = 16000;
const CHUNK_SAMPLES = 1600; // 100 ms

class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    // `sampleRate` is a global provided to audio worklets: the microphone's rate.
    this.step = sampleRate / TARGET_RATE;
    this.chunk = new Int16Array(CHUNK_SAMPLES);
    this.filled = 0;
    this.sum = 0;
    this.count = 0;
    this.position = 0;
    this.peak = 0;
  }

  process(inputs) {
    const samples = inputs[0] && inputs[0][0];
    if (!samples) return true;

    for (let i = 0; i < samples.length; i++) {
      this.sum += samples[i];
      this.count += 1;
      this.position += 1;
      if (this.position < this.step) continue;

      this.position -= this.step;
      const value = Math.max(-1, Math.min(1, this.sum / this.count));
      this.sum = 0;
      this.count = 0;

      this.chunk[this.filled++] = value < 0 ? value * 0x8000 : value * 0x7fff;
      if (Math.abs(value) > this.peak) this.peak = Math.abs(value);

      if (this.filled === CHUNK_SAMPLES) {
        const pcm = this.chunk.buffer.slice(0);
        this.port.postMessage({ pcm, peak: this.peak }, [pcm]);
        this.filled = 0;
        this.peak = 0;
      }
    }
    return true;
  }
}

registerProcessor("pcm-capture", PcmCapture);

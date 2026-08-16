import LengthCounter from "./LengthCounter";
import noisePeriods from "./../lib/apu/noisePeriods.js"
import VolumeEnvelope from "./VolumeEnvelope"

export default class NoiseChannel {
  constructor(apu) {
    this.apu = apu;

    this.registers = this.apu.registers.noise;

    this.lengthCounter = new LengthCounter();
    this.shift = 1;
    this.dividerCount = 0;
    this.volumeEnvelope = new VolumeEnvelope()
  }

  sample() {
    if (!this.isEnabled() || !this.lengthCounter.isActive() || this.shift & 1) return 0;


    if (this.registers.control.constantVolume != 0) {
      const volume = this.registers.control.volumeOrEnvelopePeriod;
      return volume;
    } else {
      return this.volumeEnvelope.volume;
    }
  }
    
    

  step() {
    this.dividerCount++;

    if (this.dividerCount >= noisePeriods[this.registers.form.periodId]) {
      this.dividerCount = 0;
    } else {
      return;
    }

    let feedback;

    if (this.registers.form.mode != 0) {
      feedback = (this.shift & 1) ^ ((this.shift & 0x40) >> 6);
    } else {
      feedback = (this.shift & 1) ^ ((this.shift & 0x2) >> 1);
    }
    
    this.shift = ((this.shift >> 1) & ~ 0b100000000000000) | (feedback << 14);
  }

  quarterFrame() {
    this.volumeEnvelope.clock(
      this.registers.control.volumeOrEnvelopePeriod,
      this.registers.control.envelopeLoopOrLengthCounterHalt
    );
  }

  halfFrame() {
    this.lengthCounter.clock(
      this.isEnabled(),
      this.registers.control.envelopeLoopOrLengthCounterHalt
    );
  }

  isEnabled() {
    return !!this.apu.registers.apuControl.enableNoise;
  }

  random() {
		if (this.s == null) this.s = 0x9e3779b9;
		this.s = (this.s * 1664525 + 1013904223) >>> 0;
		return this.s / 4294967296;
	}
}

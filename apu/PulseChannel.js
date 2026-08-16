import byte from "./../lib/byte";
import PulseOscillator from "./../lib/apu/PulseOscillator"
import LengthCounter from "./LengthCounter"
import VolumeEnvelope from "./VolumeEnvelope"
import FrequencySweep from "./FrequencySweep"

export default class PulseChannel {
  constructor(apu, id, enableFlagName) {
    this.apu = apu;

    this.id = id;
    this.enableFlagName = enableFlagName;

    this.timer = 0;
    this.registers = this.apu.registers.pulses[this.id];
    this.oscillator = new PulseOscillator();
    this.lengthCounter = new LengthCounter();
    this.lastSample = 0;
    this.volumeEnvelope = new VolumeEnvelope();
    this.frequencySweep = new FrequencySweep(this);
  }

  sample() {
    if (!this.isEnabled() || !this.lengthCounter.isActive() || this.frequencySweep.mute) {
      return this.lastSample;
    }
    
    this.oscillator.frequency = 1789773 / (16 * (this.timer + 1))
    this.oscillator.dutyCycle = this.registers.control.dutyCycleId;

    if (this.registers.control.constantVolume) {
      this.oscillator.volume = this.registers.control.volumeOrEnvelopePeriod;
    } else {
      this.oscillator.volume = this.volumeEnvelope.volume;
    }
    
    
    this.lastSample = this.oscillator.sample();
    return this.lastSample;
  }

  updateTimer() {
    this.timer = byte.buildU16(
      this.registers.timerHighLCL.timerHigh,
      this.registers.timerLow.value
    );
  }

  step() {
    this.frequencySweep.muteIfNeeded();

    if (this.registers.sweep.enabledFlag == 0) {
      this.updateTimer();
    } 
  }

  isEnabled() {
    return !!this.apu.registers.apuControl[this.enableFlagName];
  }

  quarterFrame() {
    const period = this.registers.control.volumeOrEnvelopePeriod;
    const loop = this.registers.control.envelopeLoopOrLengthCounterHalt;
    this.volumeEnvelope.clock(period, loop);
  }

  halfFrame() {
    this.lengthCounter.clock(this.isEnabled(), this.registers.control.envelopeLoopOrLengthCounterHalt);
    this.frequencySweep.clock();
  }
}

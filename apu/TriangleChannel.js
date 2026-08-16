import TriangleOscillator from "./../lib/apu/TriangleOscillator"
import byte from "./../lib/byte";
import LengthCounter from "./LengthCounter"
import LinearLengthCounter from "./LinearLengthCounter"

export default class TriangleChannel {
  constructor(apu) {
    this.apu = apu;
    this.registers = this.apu.registers.triangle;
    this.oscillator = new TriangleOscillator();
    this.lengthCounter = new LengthCounter();
    this.lastSample = 0;
    this.linearLengthCounter = new LinearLengthCounter();
  }

  sample() {

    if (!this.isEnabled() || !this.lengthCounter.isActive()|| !this.linearLengthCounter.isActive()) {
      return this.lastSample;
    }
    
    const timer = byte.buildU16(this.registers.timerHighLCL.timerHigh, this.registers.timerLow.value);

    if (timer < 2 || timer > 0x7ff) {
      return 0;
    }

    this.oscillator.frequency =  1789773 / (16 * (timer + 1)) / 2;
    this.lastSample = this.oscillator.sample()
    return this.lastSample;
  }

  quarterFrame() {
    this.linearLengthCounter.clock(this.isEnabled(), this.registers.lengthControl.halt);
  }

  halfFrame() {
    this.lengthCounter.clock(this.isEnabled(), this.registers.lengthControl.halt);
  }

  isEnabled() {
    return !!this.apu.registers.apuControl.enableTriangle;
  }
}
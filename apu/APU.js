import AudioRegisters from "./AudioRegisters"
import PulseChannel from "./PulseChannel"
import TriangleChannel from "./TriangleChannel"
import NoiseChannel from "./NoiseChannel"
import DMCChannel from "./DMCChannel"

export default class APU {
  constructor(cpu) {
    this.cpu = cpu;

    this.sampleCounter = 0;
    this.sample = 0;
    this.registers = new AudioRegisters(this);

    this.channels = {
      pulses : [
        new PulseChannel(this, 0, "enablePulse1"),
        new PulseChannel(this, 1, "enablePulse2")
      ],
      triangle : new TriangleChannel(this),
      noise : new NoiseChannel(this),
      dmc: new DMCChannel(this, cpu)
    }

    this.frameSequencer = new FrameSequencer(this);
  }

  step(onSample) {
    this.channels.pulses[0].step();
    this.channels.pulses[1].step();
    this.channels.noise.step();
    this.channels.dmc.step();
    
    this.sampleCounter ++;
    this.frameSequencer.step();
    if (this.sampleCounter >= 20) {
      this.sampleCounter = 0;

      const pulse1 = this.channels.pulses[0].sample();
      const pulse2 = this.channels.pulses[1].sample();
      const triangle = this.channels.triangle.sample();
      const noise = this.channels.noise.sample();
      const dmc = this.channels.dmc.sample();
      this.sample = (
        0.00752 * (pulse1 + pulse2) +
        0.00851 * triangle +
        0.00494 * noise +
        0.00335 * dmc
      );

      onSample(this.sample, pulse1, pulse2, triangle, noise, dmc);
    }
  }

  onQuarterFrameClock() {
    this.channels.pulses[0].quarterFrame();
    this.channels.pulses[1].quarterFrame();
    this.channels.triangle.quarterFrame();
    this.channels.noise.quarterFrame();
  }

  onHalfFrameClock() {
    this.channels.pulses[0].halfFrame();
    this.channels.pulses[1].halfFrame();
    this.channels.triangle.halfFrame();
    this.channels.noise.halfFrame();
  }
}


class FrameSequencer {
  constructor(apu) {
    this.apu = apu;
    this.reset();
  }

  reset() {
    this.counter = 0;
  }

  step() {
    const FOUR_STEP_QUARTER = [3729, 7457, 11186, 14916];
    const FIVE_STEP_QUARTER = [3729, 7457, 11186, 18641];
    this.counter++;

    const isFiveStep =  this.apu.registers.apuFrameCounter.use5StepSequencer != 0;

    const sequenceIndex = isFiveStep ?
      FIVE_STEP_QUARTER.indexOf(this.counter) :
      FOUR_STEP_QUARTER.indexOf(this.counter);

    if (sequenceIndex >= 0) {
      this.apu.onQuarterFrameClock();
    }

    if (sequenceIndex == 1 || sequenceIndex == 3) {
      this.apu.onHalfFrameClock();
    }

    if (sequenceIndex == 3) {
      this.reset();
    }
    
  }
}

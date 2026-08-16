import InMemoryRegister from "./../lib/InMemoryRegister";
import noteLengths from "./../lib/apu/noteLengths";
import byte from "./../lib/byte";

class PulseControl extends InMemoryRegister.APU {
  onLoad() {
    this.addField("volumeOrEnvelopePeriod", 0, 4)
      .addField("constantVolume", 4)
      .addField("envelopeLoopOrLengthCounterHalt", 5)
      .addField("dutyCycleId", 6, 2);
  }

  onWrite(value) {
    this.setValue(value);
  }
}

class PulseSweep extends InMemoryRegister.APU {
  onLoad() {
    this.addField("shiftCount", 0, 3)
      .addField("negateFlag", 3)
      .addField("dividerPeriodMinusOne", 4, 3)
      .addField("enabledFlag", 7);
  }

  onWrite(value) {
    this.setValue(value);
    this.apu.channels.pulses[this.id].frequencySweep.startFlag = true;
  }
}

class PulseTimerLow extends InMemoryRegister.APU {
  onWrite(value) {
    this.setValue(value);
    this.apu.channels.pulses[this.id].updateTimer();
  }
}

class PulseTimerHighLCL extends InMemoryRegister.APU {
  onLoad() {
    this.addField("timerHigh", 0, 3)
      .addField("lengthCounterLoad", 3, 5);
  }

  onWrite(value) {
    this.setValue(value);
    this.apu.channels.pulses[this.id].updateTimer();

    const newLength = noteLengths[this.lengthCounterLoad];
    this.apu.channels.pulses[this.id].lengthCounter.counter = newLength;
    this.apu.channels.pulses[this.id].volumeEnvelope.startFlag = true;
  }
}

class TriangleLengthControl extends InMemoryRegister.APU {
  onLoad() {
    this.addField("linearCounterReload", 0, 7)
      .addField("halt", 7);
  }

  onWrite(value) {
    this.setValue(value);
    this.apu.channels.triangle.linearLengthCounter.reload = this.linearCounterReload;
  }
}

class TriangleTimerLow extends InMemoryRegister.APU {
  onWrite(value) {
    this.setValue(value);
  }
}

class TriangleTimerHighLCL extends InMemoryRegister.APU {
  onLoad() {
    this.addField("timerHigh", 0, 3)
    .addField("lengthCounterLoad", 3, 5)
  }

  onWrite(value) {
    this.setValue(value);
    const newLength = noteLengths[this.lengthCounterLoad];
    this.apu.channels.triangle.lengthCounter.counter = newLength;
    this.apu.channels.triangle.linearLengthCounter.reloadFlag = true;
  }
}

class NoiseControl extends InMemoryRegister.APU {
  onLoad() {
    this.addField("volumeOrEnvelopePeriod", 0, 4)
      .addField("constantVolume", 4)
      .addField("envelopeLoopOrLengthCounterHalt", 5);
  }

  onWrite(value) {
    this.setValue(value);
  }
}

class NoiseForm extends InMemoryRegister.APU {
  onLoad() {
    this.addField("periodId", 0, 4)
      .addField("mode", 7);
  }

  onWrite(value) {
    this.setValue(value);
  }
}

class NoiseLCL extends InMemoryRegister.APU {
  onLoad() {
    this.addField("lengthCounterLoad", 3, 5);
  }

  onWrite(value) {
    this.setValue(value);
    const newLength = noteLengths[this.lengthCounterLoad];
    this.apu.channels.noise.lengthCounter.counter = newLength;
    this.apu.channels.noise.volumeEnvelope.startFlag = true;
  }
}

class DMCControl extends InMemoryRegister.APU {
  onLoad() {
    this.addField("dpcmPeriodId", 0, 4).addField("loop", 6);
  }

  onWrite(value) {
    this.setValue(value);
  }
}

class DMCLoad extends InMemoryRegister.APU {
  onLoad() {
    this.addField("directLoad", 0, 7);
  }

  onWrite(value) {
    this.setValue(value);
    this.apu.channels.dmc.outputSample = this.directLoad;
  }
}

class DMCSampleAddress extends InMemoryRegister.APU {
  onWrite(value) {
    this.setValue(value);
  }
}

class DMCSampleLength extends InMemoryRegister.APU {
  onWrite(value) {
    this.setValue(value);
  }
}

class APUStatus extends InMemoryRegister.APU {
  onRead() {
    const p1 = this.apu.channels.pulses[0].lengthCounter.counter > 0;
    const p2 = this.apu.channels.pulses[1].lengthCounter.counter > 0;
    const t = this.apu.channels.triangle.lengthCounter.counter > 0;
    const n = this.apu.channels.noise.lengthCounter.counter > 0;
    const dmc = this.apu.channels.dmc.dpcm.remainingBytes() > 0;
    return byte.bitfield(p1, p2, t, n, dmc, 0, 0, 0);
  }
}

class APUControl extends InMemoryRegister.APU {
  onLoad() {
    this.addField("enablePulse1", 0)
      .addField("enablePulse2", 1)
      .addField("enableTriangle", 2)
      .addField("enableNoise", 3)
      .addField("enableDMC", 4);
  }

  onWrite(value) {
    this.setValue(value);

    if (this.enablePulse1 == 0) {
      this.apu.channels.pulses[0].lengthCounter.reset();
    }

    if (this.enablePulse2 == 0) {
      this.apu.channels.pulses[1].lengthCounter.reset();
    }

    if (this.enableTriangle == 0) {
      this.apu.channels.triangle.lengthCounter.reset();
      this.apu.channels.triangle.linearLengthCounter.fullReset();
    }

    if (this.enableNoise == 0) {
      this.apu.channels.noise.lengthCounter.reset();
    }

    if (this.enableDMC == 0) {
      this.apu.channels.dmc.dpcm.stop();
    } else if (this.apu.channels.dmc.dpcm.remainingBytes() === 0) {
      this.apu.channels.dmc.dpcm.start();
    }
  }
}

class APUFrameCounter extends InMemoryRegister.APU {
  onLoad() {
    this.addField("use5StepSequencer", 7);
  }

  onWrite(value) {
    this.setValue(value);
    this.apu.frameSequencer.reset();
    this.apu.onQuarterFrameClock();
    this.apu.onHalfFrameClock();
  }
}

export default class AudioRegisters {
  constructor(apu) {
    this.pulses = [0, 1].map((id) => ({
      control: new PulseControl(apu), //                  $4000/$4004
      sweep: new PulseSweep(apu, id), //                  $4001/$4005
      timerLow: new PulseTimerLow(apu, id), //            $4002/$4006
      timerHighLCL: new PulseTimerHighLCL(apu, id) //     $4003/$4007
    }));

    this.triangle = {
      lengthControl: new TriangleLengthControl(apu), //   $4008
      timerLow: new TriangleTimerLow(apu), //             $400A
      timerHighLCL: new TriangleTimerHighLCL(apu) //      $400B
    };

    this.noise = {
      control: new NoiseControl(apu), //                  $400C
      form: new NoiseForm(apu), //                        $400E
      lcl: new NoiseLCL(apu) //                           $400F
    };

    this.dmc = {
      control: new DMCControl(apu), //                    $4010
      load: new DMCLoad(apu), //                          $4011
      sampleAddress: new DMCSampleAddress(apu), //        $4012
      sampleLength: new DMCSampleLength(apu) //           $4013
    };

    this.apuStatus = new APUStatus(apu); //               $4015 (read)
    this.apuControl = new APUControl(apu); //             $4015 (write)
    this.apuFrameCounter = new APUFrameCounter(apu); //   $4017
  }

  read(address) {
    if (address === 0x4015) return this.apuStatus.onRead();

    return this._getRegister(address)?.onRead();
  }

  write(address, value) {
    if (address === 0x4015) return this.apuControl.onWrite(value);

    this._getRegister(address)?.onWrite(value);
  }

  _getRegister(address) {
    switch (address) {
      case 0x4000:
        return this.pulses[0].control;
      case 0x4001:
        return this.pulses[0].sweep;
      case 0x4002:
        return this.pulses[0].timerLow;
      case 0x4003:
        return this.pulses[0].timerHighLCL;
      case 0x4004:
        return this.pulses[1].control;
      case 0x4005:
        return this.pulses[1].sweep;
      case 0x4006:
        return this.pulses[1].timerLow;
      case 0x4007:
        return this.pulses[1].timerHighLCL;
      case 0x4008:
        return this.triangle.lengthControl;
      case 0x400a:
        return this.triangle.timerLow;
      case 0x400b:
        return this.triangle.timerHighLCL;
      case 0x400c:
        return this.noise.control;
      case 0x400e:
        return this.noise.form;
      case 0x400f:
        return this.noise.lcl;
      case 0x4010:
        return this.dmc.control;
      case 0x4011:
        return this.dmc.load;
      case 0x4012:
        return this.dmc.sampleAddress;
      case 0x4013:
        return this.dmc.sampleLength;
      case 0x4017:
        return this.apuFrameCounter;
      default:
    }
  }
}

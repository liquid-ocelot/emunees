

export default class FrequencySweep {
  constructor(channel) {
    this.channel = channel;
    this.startFlag = false;
    this.dividerCount = 0;
    this.mute = false;
  }

  clock() {
    const register = this.channel.registers.sweep;
    const enableFlag = register.enabledFlag;
    const shiftCount = register.shiftCount;
    if (enableFlag && shiftCount > 0 && this.dividerCount == 0 && !this.mute) {
      const sweepDelta = this.channel.timer >> register.shiftCount;
      this.channel.timer += sweepDelta * (register.negateFlag ? -1 : 1);
    }

    if (this.dividerCount == 0 ||  this.startFlag) {
      this.dividerCount = register.dividerPeriodMinusOne;
      this.startFlag = false;
    } else {
      this.dividerCount--;
    }
  }

  muteIfNeeded() {
    this.mute = this.channel.timer < 8 || this.channel.timer > 0x7ff;
  }
}

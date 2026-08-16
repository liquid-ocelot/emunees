import InMemoryRegister from "./../lib/InMemoryRegister";
import byte from "./../lib/byte";

class PPUCtrl extends InMemoryRegister.PPU {
  onLoad() {
    this
      .addField("vramAddressIncrement32", 2)
      .addField("sprite8x8PatternTableId", 3)
      .addField("backgroundPatternTableId", 4)
      .addField("spriteSize", 5)
      .addField("generateNMIOnVBlank", 7);
  }

  onWrite(value) {
    this.setValue(value);
    this.ppu.loopy.onPPUCtrlWrite(value);
  }
}

class PPUMask extends InMemoryRegister.PPU {
  onLoad() {
    this.addField("showBackgroundInFirst8Pixels", 1)
      .addField("showSpritesInFirst8Pixels", 2)
      .addField("showBackground", 3)
      .addField("showSprites", 4)
      .addField("emphasizeRed", 5)
      .addField("emphasizeGreen", 6)
      .addField("emphasizeBlue", 7)
      .addField("grayscale", 0)
  }

  onWrite(value) {
    this.setValue(value);
  }

  isRenderingEnabled() {
    return this.showBackground || this.showSprites;
  }

  transform(color) {
    let r = (color >> 0) & 0xff;
    let g = (color >> 8) & 0xff;
    let b = (color >> 16) & 0xff;

    if (this.grayscale != 0) {
      r = g = b = Math.floor((r + g + b) / 3);
    }

    if (
      this.emphasizeRed != 0 ||
      this.emphasizeGreen != 0 ||
      this.emphasizeBlue != 0 
    ) {

      const all = this.emphasizeRed != 0 &&
        this.emphasizeGreen != 0 &&
        this.emphasizeBlue != 0 ;

      if (this.emphasizeRed == 0 || all) {
        r = Math.floor(r * 0.75);
      }

      if (this.emphasizeGreen == 0 || all) {
        g = Math.floor(g * 0.75);
      }
      
      if (this.emphasizeBlue == 0 || all) {
        b = Math.floor(b * 0.75);
      }
      
    }

    return 0xff000000 | (r << 0) | (g << 8) | (b << 16);
  }
}

class PPUStatus extends InMemoryRegister.PPU {
  onLoad() {
    this.addWritableField("spriteOverflow", 5)
      .addWritableField("sprite0Hit", 6)
      .addWritableField("isInVBlankInterval", 7);

    this.setValue(0b10000000);
  }

  onRead() {
    const value = this.value;
    this.isInVBlankInterval = 0;
    this.ppu.loopy.onPPUStatusRead();
    return value;
  }
}

class OAMAddr extends InMemoryRegister.PPU {
  onWrite(value) {
    this.setValue(value);
  }
}

class OAMData extends InMemoryRegister.PPU {
  onRead() {
    const oamAddress = this.ppu.registers.oamAddr.value;
    return this.ppu.memory.oamRam[oamAddress];
  }

  onWrite(value) {
    const oamAddress = this.ppu.registers.oamAddr.value;
    this.ppu.memory.oamRam[oamAddress] = value;
    this.ppu.registers.oamAddr.setValue(oamAddress + 1);
  }
}

class PPUScroll extends InMemoryRegister.PPU {

  onWrite(value) {
   this.ppu.loopy.onPPUScrollWrite(value);
  }
}

class PPUAddr extends InMemoryRegister.PPU {
  onWrite(value) {
    this.ppu.loopy.onPPUAddrWrite(value);
  }

  get address() {
    return this.ppu.loopy.vAddress.getValue();
  }

  set address(value) {
    this.ppu.loopy.vAddress.setValue(value);
  }
}

class PPUData extends InMemoryRegister.PPU {
  onLoad() {
    this.buffer = 0;
  }

  onRead() {
    let data = this.buffer;
    const address = this.ppu.registers.ppuAddr.address;
    this.buffer = this.ppu.memory.read(address);

    if (address >= 0x3f00 && address <= 0x3fff) {
      data = this.buffer;
    }

    this._incrementAddress();

    return data;
  }

  onWrite(value) {
    this.ppu.memory.write(this.ppu.registers.ppuAddr.address, value);
    this._incrementAddress();
  }

  _incrementAddress() {
    if (this.ppu.registers.ppuCtrl.vramAddressIncrement32 == 1) {
      const newAddress = byte.toU16(this.ppu.registers.ppuAddr.address + 32);
      this.ppu.registers.ppuAddr.address = newAddress;
    } else {
      const newAddress = byte.toU16(this.ppu.registers.ppuAddr.address + 1);
      this.ppu.registers.ppuAddr.address = newAddress;
    }
  }
}

class OAMDMA extends InMemoryRegister.PPU {
  onWrite(value) {
    for(let i = 0; i < 256; i++) {
      const address = byte.buildU16(value, i);
      const result = this.ppu.cpu.memory.read(address);
      this.ppu.memory.oamRam[i] = result;
    }

    this.ppu.cpu.extraCycles += 513;
  }
}

export default class VideoRegisters {
  constructor(ppu) {
    this.ppuCtrl = new PPUCtrl(ppu); //     $2000
    this.ppuMask = new PPUMask(ppu); //     $2001
    this.ppuStatus = new PPUStatus(ppu); // $2002
    this.oamAddr = new OAMAddr(ppu); //     $2003
    this.oamData = new OAMData(ppu); //     $2004
    this.ppuScroll = new PPUScroll(ppu); // $2005
    this.ppuAddr = new PPUAddr(ppu); //     $2006
    this.ppuData = new PPUData(ppu); //     $2007
    this.oamDma = new OAMDMA(ppu); //       $4014
  }

  read(address) {
    return this._getRegister(address)?.onRead();
  }

  write(address, value) {
    this._getRegister(address)?.onWrite(value);
  }

  _getRegister(address) {
    switch (address) {
      case 0x2000:
        return this.ppuCtrl;
      case 0x2001:
        return this.ppuMask;
      case 0x2002:
        return this.ppuStatus;
      case 0x2003:
        return this.oamAddr;
      case 0x2004:
        return this.oamData;
      case 0x2005:
        return this.ppuScroll;
      case 0x2006:
        return this.ppuAddr;
      case 0x2007:
        return this.ppuData;
      case 0x4014:
        return this.oamDma;
      default:
    }
  }
}

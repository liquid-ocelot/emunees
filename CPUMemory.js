import byte from "./lib/byte";

export default class CPUMemory {
  constructor() {
    this.ram = new Uint8Array(2048);
  }

  read(address) {
    // 🐏 WRAM (2 KiB)
  
    if (address >= 0x0000 && address <= 0x07FF) {
      return this.ram[address];
    }

    // 🚽 Mirrors of $0000-$07FF
    if (address >= 0x0800 && address <= 0x1fff)
      return this.read(0x0000 + (address - 0x0800) % 0x0800);

    // 🖥️ PPU registers
    if (address >= 0x2000 && address <= 0x2007)
      return this.ppu.registers.read(address);

    // 🚽 Mirrors of $2000-2007
    if (address >= 0x2008 && address <= 0x3fff)
      return this.read(0x2000 + (address - 0x2008) % 0x0008);


    // 🔊 APU registers
    if (address >= 0x4000 && address <= 0x4013)
      return this.apu.registers.read(address);

    // 🖥️ PPU's OAMDMA register
    if (address == 0x4014)
      return this.ppu.registers.read(address);

    // 🔊 APUStatus register
    if (address == 0x4015)
      return this.apu.registers.read(address);

    // 🎮 Controller port 1
    if (address == 0x4016)
      return this.controllers[0].onRead();

    // 🎮 Controller port 2
    if (address == 0x4017)
      return this.controllers[1].onRead();
    
    // 💾 Cartridge space (PRG-ROM, mapper, etc.)
    if (address >= 0x4020 && address <= 0xffff)
      return this.mapper.cpuRead(address);


    return 0;
  }

  read16(address) {
    let low = this.read(address);
    let high = this.read(address + 1);
    return byte.buildU16(high, low);
  }

  write(address, value) {
    // 🐏 WRAM (2 KiB)
    if (address >= 0x0000 && address <= 0x07FF) {
      // if (address == 0x04a2) {
      //   return this.ram[address] = 2;
      // }
      return this.ram[address] = value;
    }


    // 🚽 Mirrors of $0000-$07FF
    if (address >= 0x0800 && address <= 0x1fff)
      return this.write(0x0000 + (address - 0x0800) % 0x0800, value);

    // 🖥️ PPU registers
    if (address >= 0x2000 && address <= 0x2007)
        return this.ppu.registers.write(address, value);

    // 🚽 Mirrors of $2000-2007
    if (address >= 0x2008 && address <= 0x3fff)
      return this.write(0x2000 + (address - 0x2008) % 0x0008, value);

 
    
    
    // 🔊 APU registers
    if (address >= 0x4000 && address <= 0x4013)
      return this.apu.registers.write(address, value);

    // 🖥️ PPU's OAMDMA register
    if (address == 0x4014)
      return this.ppu.registers.write(address, value);

    // 🔊 APUControl register
    if (address == 0x4015)
      return this.apu.registers.write(address, value);

    // 🎮 Controller port 1
    if (address == 0x4016)
      return this.controllers[0].onWrite(value);

    // 🔊 APUFrameCounter register
    if (address == 0x4017)
      return this.apu.registers.write(address, value);

    // 💾 Cartridge space (PRG-ROM, mapper, etc.)
    if (address >= 0x4020 && address <= 0xffff)
      return this.mapper.cpuWrite(address, value);

  }

  onLoad(ppu, apu, mapper, controllers) {
    this.ppu = ppu;
    this.apu = apu;
    this.mapper = mapper;
    this.controllers = controllers;
  }
}

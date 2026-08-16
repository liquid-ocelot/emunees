import byte from "./lib/byte";


export default class Cartridge {

  header = {
    prgRomPages: 2,
    chrRomPages: 1,
    usesChrRam: false,
    has512BytePadding: false,
    hasPrgRam: false,
    mirroringId: "VERTICAL",
    mapperId: 4
  };

  constructor(bytes) {
    this.bytes = bytes;

    if (
        bytes[0] != 0x4E ||
        bytes[1] != 0x45 ||
        bytes[2] != 0x53 ||
        bytes[3] != 0x1A
      ) {
      throw new Error("/Invalid ROM/");
    }

    this.readHeader(bytes)
    
  }


  readHeader(bytes) {
    this.header.prgRomPages = bytes[4];
    this.header.chrRomPages = bytes[5];
    this.header.usesChrRam = this.header.chrRomPages === 0;
    this.header.has512BytePadding = byte.getFlag(bytes[6], 2);
    this.header.hasPrgRam = byte.getFlag(bytes[6], 1);


    let fourScreen = byte.getFlag(bytes[6], 3);

    if (fourScreen) {
      this.header.mirroringId = "FOUR_SCREEN";
    } else {
      this.header.mirroringId = byte.getFlag(bytes[6], 0) ? "VERTICAL" : "HORIZONTAL";
    }

    

    let lowNib = byte.highNybbleOf(bytes[6]);
    let hiNib = byte.highNybbleOf(bytes[7]);

    
    this.header.mapperId = byte.buildU8(hiNib, lowNib);
  }

  prg() {
    let start = this.header.has512BytePadding ? 512 + 16 : 16;
    let len = 16384 * this.header.prgRomPages;

    return this.bytes.slice(start, start + len);
  }

  chr() {
    if (this.header.usesChrRam) {
      return new Uint8Array(8192);
    }

    let start = this.header.has512BytePadding ? 512 + 16 : 16;
    let prgLen = 16384 * this.header.prgRomPages;
    let chrLen = 8192 * this.header.chrRomPages;

    
    return this.bytes.slice(start + prgLen, start + prgLen + chrLen);
    
  }
  
  
}
import byte from "./../lib/byte";

const unsupported = () => { throw new Error("Unsupported.") };
function read(cpu, argument, hasPageCrossPenalty) {
  return cpu.memory.read(this.getAddress(cpu, argument, hasPageCrossPenalty));
}

const addressingModes = {
  IMPLICIT: {
    inputSize: 0,
    getAddress: () => null,
    getValue: unsupported
  },

  IMMEDIATE: {
    inputSize: 1,
    getAddress: unsupported,
    getValue: (cpu, value) => value
  },

  ABSOLUTE: {
    inputSize: 2,
    getAddress: (cpu, address) => address,
    getValue: read
  },

  ZERO_PAGE: {
    inputSize: 1,
    getAddress: (cpu, zeroPageAddress) => zeroPageAddress,
    getValue: read
  },

  RELATIVE: {
    inputSize: 1,
    getAddress: (cpu, offset, hasPageCrossPenalty) => {
      const pc = cpu.pc.getValue();

      const value = byte.toU16(pc + byte.toS8(offset));

      if (hasPageCrossPenalty && byte.highByteOf(pc) !== byte.highByteOf(value)) {
        cpu.extraCycles++;
      }

      
      return value;
    },
    getValue: unsupported
  },

  INDIRECT: {
    inputSize: 2,
    getAddress: (cpu, absoluteAddress) => {
      //return cpu.memory.read16(absoluteAddress);

      return byte.buildU16(
        cpu.memory.read(
          byte.lowByteOf(absoluteAddress)  === 0xff 
          ? byte.buildU16(byte.highByteOf(absoluteAddress), 0x00)
          : absoluteAddress + 1
        ),
        cpu.memory.read(absoluteAddress)
      );
    },
    getValue: unsupported
  },

  INDEXED_ZERO_PAGE_X: {
    inputSize: 1,
    getAddress: (cpu, zeroPageAddress) => {
      const x = cpu.x.getValue();
      return byte.toU8(x + zeroPageAddress);
    },
    getValue: read
  },

  INDEXED_ZERO_PAGE_Y: {
    inputSize: 1,
    getAddress: (cpu, zeroPageAddress) => {
      const y = cpu.y.getValue();
      return byte.toU8(y + zeroPageAddress);
    },
    getValue: read
  },

  INDEXED_ABSOLUTE_X: {
    inputSize: 2,
    getAddress: (cpu, absoluteAddress, hasPageCrossPenalty) => {
      const x = cpu.x.getValue();
      const result = byte.toU16(x + absoluteAddress);

      if (hasPageCrossPenalty && byte.highByteOf(result) !== byte.highByteOf(absoluteAddress)) {
        cpu.extraCycles++;
      }
      
      return result;
    },
    getValue: read
  },

  INDEXED_ABSOLUTE_Y: {
    inputSize: 2,
    getAddress: (cpu, absoluteAddress, hasPageCrossPenalty) => {
      const y = cpu.y.getValue();
      const result = byte.toU16(y + absoluteAddress);

      if (hasPageCrossPenalty && byte.highByteOf(result) !== byte.highByteOf(absoluteAddress)) {
        cpu.extraCycles++;
      }

      return result;
    },
    getValue: read
  },

  INDEXED_INDIRECT: {
    inputSize: 1,
    getAddress: (cpu, zeroPageAddress) => {
      const x = cpu.x.getValue();
      const start = byte.toU8(zeroPageAddress + x);
      const end = byte.toU8(start + 1);
      const result = byte.buildU16(cpu.memory.read(end), cpu.memory.read(start));
      return result;
    },
    getValue: read
  },

  INDIRECT_INDEXED: {
    inputSize: 1,
    getAddress: (cpu, zeroPageAddress, hasPageCrossPenalty) => {
      const y = cpu.y.getValue();
      const start = byte.toU8(zeroPageAddress);
      const end = byte.toU8(start + 1);
      const address = byte.buildU16(cpu.memory.read(end), cpu.memory.read(start));
      const result = byte.toU16(y + address);
      
      if (hasPageCrossPenalty && byte.highByteOf(result) !== byte.highByteOf(address)) {
        cpu.extraCycles++;
      }
      
      return result;
    },
    getValue: read
  },
};

for (let key in addressingModes) {
  addressingModes[key].id = key;
}

export default addressingModes;

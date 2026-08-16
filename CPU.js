import byte from "./lib/byte";
import interrupts from "./lib/interrupts";
import defineOperations from "./lib/cpu/defineOperations"
import instructions from "./cpu/instructions";
import addressingModes from "./cpu/addressingModes";

export default class CPU {
  constructor(cpuMemory) {
    this.memory = cpuMemory;
    this.cycle = 0;
    this.extraCycles = 0;
    this.operations = defineOperations(instructions, addressingModes);

    this.a = new Register8Bit();
    this.x = new Register8Bit();
    this.y = new Register8Bit();
    this.sp = new Register8Bit();
    this.pc = new Register16Bit();
    this.flags = new FlagsRegister();
    this.stack = new Stack(this.memory, this.sp);
  }



  interrupt(interrupt, withBFlag = false) {
    let iFlag = this.flags.i;

    if (interrupt.id === "IRQ" && iFlag) {
      return 0;
    }

    this.stack.push16(this.pc.getValue());
    let flags = this.flags.getValue();

    if (withBFlag) {
      flags = byte.setBit(flags, 4, 1);
    }

    this.stack.push(flags);

    this.cycle += 7;

    this.flags.i = true;

    const low = this.memory.read(interrupt.vector);
    const high = this.memory.read(interrupt.vector + 1);
    const address = byte.buildU16(high, low);

    this.pc.setValue(address);

    return 7;
  }

  step() {
    const originalPC = this.pc.getValue();

    const operation = this._fetchOperation();
    const input = this._fetchInput(operation);
    const argument = this._fetchArgument(operation, input);

    if (this.logger != null) {
      this.logger(
        this,
        originalPC,
        operation,
        input,
        argument
      );
    }

    operation.instruction.run(this, argument);
    return this._addCycles(operation);
    
  }

  _fetchOperation() {
    const opcode = this.memory.read(this.pc.getValue());
    const operation = this.operations[opcode];

    if (!operation) {
      throw new Error("Invalid opcode.");
    }

    this.pc.increment();
    return operation;
  }

  _fetchInput(operation) {
    const inputSize = operation.addressingMode.inputSize;
    let input = null;

    if (inputSize == 1) {
      input = this.memory.read(this.pc.getValue());
      this.pc.increment();
    } else if (inputSize == 2) {
      input = this.memory.read16(this.pc.getValue());
      this.pc.increment();
      this.pc.increment();
    }

    return input;
  }

  _fetchArgument(operation, input) {
    if (operation.instruction.argument === "value") {
      return operation.addressingMode.getValue(this, input, operation.hasPageCrossPenalty);
    } else {
      return operation.addressingMode.getAddress(this, input, operation.hasPageCrossPenalty);
    }
  }

  _addCycles(operation) {
    const cycles = operation.cycles + this.extraCycles;
    this.cycle += cycles;
    this.extraCycles = 0;
    return cycles;
  }
}


class Register8Bit {
 


  constructor() {
    this.value = new Uint8Array(1);
    this.value[0] = 0;
  }

  getValue() {
    return this.value[0];
  }

  setValue(val) {
    this.value[0] = val;
  }

  increment() {
    this.setValue(this.getValue() + 1);
  }

  decrement() {
    this.setValue(this.getValue() - 1);
  }
}


class Register16Bit {
  value = new Uint16Array(1);


  getValue() {
    return this.value[0];
  }

  setValue(val) {
    this.value[0] = val;
  }

  increment() {
    this.setValue(this.getValue() + 1);
  }

  decrement() {
    this.setValue(this.getValue() - 1);
  }
}


class FlagsRegister {
  c = false;
  z = false;
  i = false;
  d = false;
  v = false;
  n = false;

  getValue() {
    return byte.bitfield(this.c, this.z, this.i, this.d, false, true, this.v, this.n);
  }

  setValue(val) {
    this.c = byte.getFlag(val, 0);
    this.z = byte.getFlag(val, 1);
    this.i = byte.getFlag(val, 2);
    this.d = byte.getFlag(val, 3);
    this.v = byte.getFlag(val, 6);
    this.n = byte.getFlag(val, 7);
  }

  updateZero(value) {
    this.z = value === 0;
  }

  updateNegative(value) {
    this.n = byte.isNegative(value);
  }

  updateZeroAndNegative(value) {
    this.updateZero(value);
    this.updateNegative(value);
  } 

  updateCarry(value) {
    this.c = value;
  }
}

class Stack {

  currentAddress = 0x0100;

  constructor(memory, sp) {
    this.memory = memory;
    this.sp = sp;
  }

  push(value) {
    this.memory.write(this.currentAddress + this.sp.getValue(), value);
    this.sp.decrement();
  }

  pop() {
    this.sp.increment();
    return this.memory.read(this.currentAddress + this.sp.getValue())
  }

  push16(value) {
    let high = byte.highByteOf(value);
    let low = byte.lowByteOf(value);
    this.push(high);
    this.push(low);
  }

  pop16() {
    let low = this.pop();
    let high = this.pop();
    return byte.buildU16(high, low);
  }
  
}





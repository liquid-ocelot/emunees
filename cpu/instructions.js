import byte from "./../lib/byte";
import interrupts from "./../lib/interrupts";

const instructions = {
  // Increment X Register
  INX: {
    argument: "no",
    run(cpu) {
      // Increments [X], updating the Z and N flags.
      cpu.x.increment();
      cpu.flags.updateZeroAndNegative(cpu.x.getValue());
    },
  },

  // Increment Y Register
  INY: {
    argument: "no",
    run(cpu) {
      // Increments [Y], updating the Z and N flags.
      cpu.y.increment();
      cpu.flags.updateZeroAndNegative(cpu.y.getValue());
    },
  },


  // Increment Memory
  INC: {
    argument: "address",
    run(cpu, addr) {
      // Adds one to the value held at <addr>, updating the Z and N flags.
      const value = cpu.memory.read(addr);
      const newValue = byte.toU8(value + 1);
      cpu.memory.write(addr, newValue);
      cpu.flags.updateZeroAndNegative(newValue);
    },
  },

  // Decrement X Register
  DEX: {
    argument: "no",
    run(cpu) {
      // Decrement [X], updating the Z and N flags.
      cpu.x.decrement();
      cpu.flags.updateZeroAndNegative(cpu.x.getValue());
    },
  },

  // Decrement Y Register
  DEY: {
    argument: "no",
    run(cpu) {
      // Decrement [Y], updating the Z and N flags.
      cpu.y.decrement();
      cpu.flags.updateZeroAndNegative(cpu.y.getValue());
    },
  },

  // Decrement Memory
  DEC: {
    argument: "address",
    run(cpu, addr) {
      // Removes one to the value held at <addr>, updating the Z and N flags.
      const value = cpu.memory.read(addr);
      const newValue = byte.toU8(value - 1);
      cpu.memory.write(addr, newValue);
      cpu.flags.updateZeroAndNegative(newValue);
    },
  },



  // Add with Carry
  ADC: {
    argument: "value",
    run(cpu, val) {
      // Adds the contents of <val> to [A] together with the Carry Flag
      // ([A] = [A] + <val> + C), updating the Z and N flags.
      const oldValue = cpu.a.getValue();
      const result = oldValue + val + cpu.flags.c;
      const newValue = byte.toU8(result);
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);

      // C and V flags are set in case of unsigned and signed overflow respectively.
      // Unsigned overflow occurs when the result is >= `256` (use `byte.overflows(...)`)
      // Signed overflow occurs when `Positive + Positive = Negative` or `Negative + Negative = Positive`
      cpu.flags.c = byte.overflows(result);
      cpu.flags.v =
        (byte.isPositive(oldValue) &&
          byte.isPositive(val) &&
          byte.isNegative(newValue)) ||
        (byte.isNegative(oldValue) &&
          byte.isNegative(val) &&
          byte.isPositive(newValue));
    },
  },


  // Arithmetic Shift Left
  ASL: {
    argument: "address",
    run(cpu, addr) {
      const value = cpu.memory.read(addr);
      const carry = value & 0x80;
      const newValue = byte.toU8(value << 1);
      cpu.memory.write(addr, newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },

  // Arithmetic Shift Left (Accumulator)
  ASLa: {
    argument: "no",
    run(cpu) {
      const value = cpu.a.getValue();
      const carry = value & 0x80;
      const newValue = byte.toU8(value << 1);
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },


  // Logical Shift Right
  LSR: {
    argument: "address",
    run(cpu, addr) {
      const value = cpu.memory.read(addr);
      const carry = value & 0x01;
      const newValue = byte.toU8(value >> 1);
      cpu.memory.write(addr, newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },

  //  Logical Shift Right (Accumulator)
  LSRa: {
    argument: "no",
    run(cpu) {
      const value = cpu.a.getValue();
      const carry = value & 0x01;
      const newValue = byte.toU8(value >> 1);
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },

  // Rotate Left
  ROL: {
    argument: "address",
    run(cpu, addr) {
      const value = cpu.memory.read(addr);
      const carry = value & 0x80;
      const newValue = byte.toU8((value << 1) | cpu.flags.c);
      cpu.memory.write(addr, newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },

  // Rotate Left (Accumulator)
  ROLa: {
    argument: "no",
    run(cpu) {
      const value = cpu.a.getValue();
      const carry = value & 0x80;
      const newValue = byte.toU8((value << 1) | cpu.flags.c);
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },


  // Rotate Right
  ROR: {
    argument: "address",
    run(cpu, addr) {
      const value = cpu.memory.read(addr);
      const carry = value & 0x01;
      const newValue = byte.toU8((value >> 1) | (cpu.flags.c << 7));
      cpu.memory.write(addr, newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },

  // Rotate Right (Accumulator)
  RORa: {
    argument: "no",
    run(cpu) {
      const value = cpu.a.getValue();
      const carry = value & 0x01;
      const newValue = byte.toU8((value >> 1) | (cpu.flags.c << 7));
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);
      cpu.flags.updateCarry(carry !== 0);
    }
  },

  // 	Subtract with Carry
  SBC: {
    argument: "value",
    run(cpu, val) {
      // Subtracts the contents of <val> from [A] together with the NOT of the Carry flag
      // ([A] = [A] - <val> - (1 - C)), updating the Z, N, C, and V flags.
      const oldValue = cpu.a.getValue();
      const result = oldValue - val - (1 - cpu.flags.c);
      const newValue = byte.toU8(result);
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);

      // V flag: set if there was a signed overflow (sign is wrong)
      // Signed overflow occurs when:
      // - Positive - Negative = Negative
      // - Negative - Positive = Positive
      cpu.flags.c = result >= 0;
      cpu.flags.v =
        (byte.isPositive(oldValue) &&
         byte.isNegative(val) &&
         byte.isNegative(newValue)) ||
        (byte.isNegative(oldValue) &&
         byte.isPositive(val) &&
         byte.isPositive(newValue));
    },
  },

  // Clear Carry Flag
  CLC: {
    argument: "no",
    run(cpu) {
      cpu.flags.c = false;
    },
  },

  // Clear Decimal Mode
  CLD: {
    argument: "no",
    run(cpu) {
      cpu.flags.d = false;
    },
  },

  // Clear Interrupt Disable
  CLI: {
    argument: "no",
    run(cpu) {
      cpu.flags.i = false;
    },
  },

  // Clear Overflow Flag
  CLV: {
    argument: "no",
    run(cpu) {
      cpu.flags.v = false;
    },
  },


  // Load Accumulator
  LDA: {
    argument: "value",
    run(cpu, val) {
      cpu.a.setValue(val);
      cpu.flags.updateZeroAndNegative(val);
    }
  },

  // Load X Register
  LDX: {
    argument: "value",
    run(cpu, val) {
      cpu.x.setValue(val);
      cpu.flags.updateZeroAndNegative(val);
    }
  },

  // Load Y Register
  LDY: {
    argument: "value",
    run(cpu, val) {
      cpu.y.setValue(val);
      cpu.flags.updateZeroAndNegative(val);
    }
  },

  // Push Accumulator
  PHA: {
    argument: "no",
    run(cpu) {
      let value = cpu.a.getValue();
      cpu.stack.push(value);
    },
  },



  // Push Processor Status
  PHP: {
    argument: "no",
    run(cpu) {
      let value = cpu.flags.getValue();
      cpu.stack.push(byte.setBit(value, 4, 1));
    },
  },

  // Pull Accumulator
  PLA: {
    argument: "no",
    run(cpu) {
      let value = cpu.stack.pop();
      cpu.a.setValue(value);
      cpu.flags.updateZeroAndNegative(value);
    },
  },

  // Pull Processor Status
  PLP: {
    argument: "no",
    run(cpu) {
      let value = cpu.stack.pop();
      cpu.flags.setValue(value);
    },
  },

  // Set Carry Flag
  SEC: {
    argument: "no",
    run(cpu) {
      cpu.flags.c = true;
    },
  },

  //Set Decimal Flag
  SED: {
    argument: "no",
    run(cpu) {
      cpu.flags.d = true;
    },
  },

  //	Set Interrupt Disable	
  SEI: {
    argument: "no",
    run(cpu) {
      cpu.flags.i = true;
    },
  },


  // Store Accumulator
  STA: {
    argument: "address",
    run(cpu, addr) {
      const value = cpu.a.getValue();
      cpu.memory.write(addr, value);
    }
  },

  //Store X Register
  STX: {
    argument: "address",
    run(cpu, addr) {
      const value = cpu.x.getValue();
      cpu.memory.write(addr, value);
    }
  },

  //Store Y Register
  STY: {
    argument: "address",
    run(cpu, addr) {
      const value = cpu.y.getValue();
      cpu.memory.write(addr, value);
    }
  },

  // Transfer Accumulator to X	
  TAX: {
    argument: "no",
    run(cpu) {
      const value = cpu.a.getValue();
      cpu.x.setValue(value);
      cpu.flags.updateZeroAndNegative(value);
    },
  },


  // Transfer Accumulator to Y	
  TAY: {
    argument: "no",
    run(cpu) {
      const value = cpu.a.getValue();
      cpu.y.setValue(value);
      cpu.flags.updateZeroAndNegative(value);
    },
  },

  //Transfer Stack Pointer to X	
  TSX: {
    argument: "no",
    run(cpu) {
      const value = cpu.sp.getValue();
      cpu.x.setValue(value);
      cpu.flags.updateZeroAndNegative(value);
    },
  },

  //Transfer X to Accumulator	
  TXA: {
    argument: "no",
    run(cpu) {
      const value = cpu.x.getValue();
      cpu.a.setValue(value);
      cpu.flags.updateZeroAndNegative(value);
    },
  },

  //Transfer X to Stack Pointer	
  TXS: {
    argument: "no",
    run(cpu) {
      const value = cpu.x.getValue();
      cpu.sp.setValue(value);
    },
  },

  //Transfer Y to Accumulator	
  TYA: {
    argument: "no",
    run(cpu) {
      const value = cpu.y.getValue();
      cpu.a.setValue(value);
      cpu.flags.updateZeroAndNegative(value);
    },
  },


  //	Bit Test
  BIT: {
    argument: "value",
    run(cpu, val) {
      let a = cpu.a.getValue();
      cpu.flags.z = (val & a) == 0;
      cpu.flags.v = byte.getFlag(val, 6);
      cpu.flags.n = byte.getFlag(val, 7);
    }
  },

  // Compare
  CMP: {
    argument: "value",
    run(cpu, val) {
      let a = cpu.a.getValue();
      cpu.flags.z = val == a;
      cpu.flags.c = a >= val;
      cpu.flags.n = byte.getFlag(a - val, 7);
    }
  },

  // Compare X Register
  CPX: {
    argument: "value",
    run(cpu, val) {
      let x = cpu.x.getValue();
      cpu.flags.z = val == x;
      cpu.flags.c = x >= val;
      cpu.flags.n = byte.getFlag(x - val, 7);
    }
  },

  // Compare Y Register
  CPY: {
    argument: "value",
    run(cpu, val) {
      let y = cpu.y.getValue();
      cpu.flags.z = val == y;
      cpu.flags.c = y >= val;
      cpu.flags.n = byte.getFlag(y - val, 7);
    }
  },

  //Logical AND
  AND: {
    argument: "value",
    run(cpu, val) {
      let a = cpu.a.getValue();
      const newValue = a & val;
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);
    }
  },

  //Exclusive OR
  EOR: {
    argument: "value",
    run(cpu, val) {
      let a = cpu.a.getValue();
      const newValue = a ^ val;
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);
    }
  },

  //Logical Inclusive OR
  ORA: {
    argument: "value",
    run(cpu, val) {
      let a = cpu.a.getValue();
      const newValue = a | val;
      cpu.a.setValue(newValue);
      cpu.flags.updateZeroAndNegative(newValue);
    }
  },


  //Branch if Carry Clear
  BCC: {
    argument: "address",
    run(cpu, addr) {
      let c = cpu.flags.c;
      if (!c) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },

  //Branch if Carry Set
  BCS: {
    argument: "address",
    run(cpu, addr) {
      let c = cpu.flags.c;
      if (c) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },

  //Branch if Equal
  BEQ: {
    argument: "address",
    run(cpu, addr) {
      let z = cpu.flags.z;
      if (z) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },

  //	Branch if Minus
  BMI: {
    argument: "address",
    run(cpu, addr) {
      let n = cpu.flags.n;
      if (n) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },

  //Branch if Not Equal
  BNE: {
    argument: "address",
    run(cpu, addr) {
      let z = cpu.flags.z;
      if (!z) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },

  //Branch if Positive
  BPL: {
    argument: "address",
    run(cpu, addr) {
      let n = cpu.flags.n;
      if (!n) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },


  //Branch if Overflow Clear
  BVC: {
    argument: "address",
    run(cpu, addr) {
      let v = cpu.flags.v;
      if (!v) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },

  //	Branch if Overflow Set
  BVS: {
    argument: "address",
    run(cpu, addr) {
      let v = cpu.flags.v;
      if (v) {
        cpu.pc.setValue(addr);
        cpu.extraCycles++;
      } else {
        cpu.extraCycles = 0;
      }
    },
  },

  //Jump
  JMP: {
    argument: "address",
    run(cpu, addr) {
      cpu.pc.setValue(addr);
    },
  },

  //Jump to Subroutine
  JSR: {
    argument: "address",
    run(cpu, addr) {
      let pc = cpu.pc.getValue() - 1;
      cpu.stack.push16(pc);
      cpu.pc.setValue(addr);
    },
  },


  //	Return from Interrupt
  RTI: {
    argument: "no",
    run(cpu) {
      const flags = cpu.stack.pop();
      cpu.flags.setValue(flags);
      const pc = cpu.stack.pop16();
      cpu.pc.setValue(pc);
    },
  },

  //Return from Subroutine
  RTS: {
    argument: "no",
    run(cpu) {
      const pc = cpu.stack.pop16();
      cpu.pc.setValue(pc + 1);
    },
  },

  //	Force Interrupt
  BRK: {
    argument: "no",
    run(cpu) {
      cpu.pc.increment();
      cpu.cycle -= cpu.interrupt(interrupts.BRK, true);
    },
  },

  //No Operation
  NOP: {
    argument: "no",
    run() {},
  },
  
  
  
};

for (let key in instructions) {
  instructions[key].id = key;
}

export default instructions;

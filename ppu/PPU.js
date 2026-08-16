import PPUMemory from "./PPUMemory";
import VideoRegisters from "./VideoRegisters";
import byte from "./../lib/byte";
import interrupts from "./../lib/interrupts";
import masterPalette from "./../lib/ppu/masterPalette"
import Sprite from "./../lib/ppu/Sprite"
import LoopyRegister from "./../lib/ppu/LoopyRegister"

export default class PPU {
  constructor(cpu) {
    this.cpu = cpu;

    this.cycle = 0;
    this.scanline = -1;
    this.frame = 0;

    this.frameBuffer = new Uint32Array(256 * 240);
    this.memory = new PPUMemory();
    this.registers = new VideoRegisters(this);
    this.backgroundRenderer = new BackgroundRenderer(this);
    this.spriteRenderer = new SpriteRenderer(this);
    this.colorIndexes = new Uint8Array(256 * 240);
    this.loopy = new LoopyRegister();
  }

  onLoad(mapper) {
     this.mapper = mapper;
  }

  step(onFrame, onInterrupt) {
    

    if (this.scanline == -1) {
      this._onPreLine();
    } else if (this.scanline < 240) {
      this._onVisibleLine();
    } else if (this.scanline == 241) {
      this._onVBlankLine(onInterrupt);
    }

    this.cycle++;
    
    if (this.cycle >= 341) {
      this.cycle = 0;
      this.scanline++;
      if (this.scanline >= 261) {
        this.scanline = -1;
        this.frame++;
        onFrame(this.frameBuffer);
      }
    }
  }

  plot(x, y, color) {
    const transformedColor = this.registers.ppuMask.transform(color);
    this.frameBuffer[y * 256 + x] = transformedColor;
  }

  plotBG(x, y, color, colorIndex) {
    this.colorIndexes[y * 256 + x] = colorIndex;
    this.plot(x, y, color);
    if (this.registers.ppuMask.showBackground)
      this.loopy.onPlot(x)
  }

  isBackgroundPixelOpaque(x, y) {
    return this.colorIndexes[y * 256 + x] > 0;
  }

  _onPreLine() {
    if (this.cycle == 1) {
      this.registers.ppuStatus.isInVBlankInterval = 0;
      this.registers.ppuStatus.spriteOverflow = 0;
      this.registers.ppuStatus.sprite0Hit = 0;
    }

    if (!this.registers.ppuMask.isRenderingEnabled()) return;
    this.loopy.onPreLine(this.cycle);
    if (this.cycle === 260) this.mapper.tick();
  }

  _onVisibleLine() {
    if (this.cycle == 0) {
      this.backgroundRenderer.renderScanline();
      this.spriteRenderer.renderScanline();
    }

    if (!this.registers.ppuMask.isRenderingEnabled()) return;
    this.loopy.onVisibleLine(this.cycle);
    if (this.cycle === 260) this.mapper.tick();
  }

  _onVBlankLine(onInterrupt) {
    if (this.cycle == 0) {
      this.registers.ppuStatus.isInVBlankInterval = 1;
    } else if (this.cycle == 1) {
      if (this.registers.ppuCtrl.generateNMIOnVBlank) {
       onInterrupt(interrupts.NMI); 
      }
    }
  }

  getColor(paletteId, colorIndex) {
    const startAddress = 0x3f00 + paletteId * 4;
    const masterColorIndex = this.memory.read(startAddress + colorIndex);
    return masterPalette[masterColorIndex % 64];
  }
}

class Tile {


  constructor(ppu, patternTableId, tileId, y) {
    const tableAddress = patternTableId == 1 ? 0x1000 : 0x0000;
    const lowPlaneAddress = tableAddress + tileId * 16;
    const highPlaneAddress = lowPlaneAddress + 8;
    this._lowRow = ppu.memory.read(lowPlaneAddress + y);
    this._highRow =  ppu.memory.read(highPlaneAddress + y);

  }

  getColorIndex(x) {
    const low = byte.getBit(this._lowRow, 7 - x);
    const high = byte.getBit(this._highRow, 7 - x);
    return byte.buildU2(high, low);
  }
}


class BackgroundRenderer {

  constructor(ppu) {
    this.ppu = ppu;
  }

  renderScanline() {

    const y = this.ppu.scanline;
    if (this.ppu.cycle == 0 && y >= 0 && y < 240) {
      for (let x = 0; x < 256;) {
        if (this.ppu.registers.ppuMask.showBackground == 0 || (this.ppu.registers.ppuMask.showBackgroundInFirst8Pixels == 0 && x < 8)) {
          const color = this.ppu.getColor(0, 0);
          this.ppu.plotBG(x, y, color, 0);
          x += 1;
          continue;
        }


        // scroll coordinates:
        // const scrollX = this.ppu.registers.ppuScroll.x;
        // const scrollY = this.ppu.registers.ppuScroll.y;
        // current point to draw:
        const scrolledX = this.ppu.loopy.scrolledX(x);
        const scrolledY =  this.ppu.loopy.scrolledY(y);
        // base name table address:
        const nameTableId = this.ppu.loopy.nameTableId(scrolledX);
        const nameTableAddress = 0x2000 + nameTableId * 1024;
        // current point, relative to the name table:
        const nameTableX = scrolledX % 256;
        const nameTableY = scrolledY % 240;


        const patternTable = this.ppu.registers.ppuCtrl.backgroundPatternTableId;
        const tileX = Math.floor(nameTableX / 8);
        const tileY = Math.floor(nameTableY / 8);
        const tileIndex = tileY * 32 + tileX;
        const tileId = this.ppu.memory.read(nameTableAddress + tileIndex)

        const paletteId = this._getBackgroundPaletteId(nameTableId, nameTableX, nameTableY);
        const tileStartX = nameTableX % 8;
        const tileInsideY = nameTableY % 8;
        const tilePixels = Math.min(
          8 - tileStartX,
          256 - x
        );

        const tile = new Tile(this.ppu, patternTable, tileId, tileInsideY);

        

        for (let xx = 0; xx < tilePixels; xx++) {
          const colorIndex = tile.getColorIndex(tileStartX + xx);
          const color = colorIndex > 0 ? this.ppu.getColor(paletteId, colorIndex) : this.ppu.getColor(0, 0);
          this.ppu.plotBG(x + xx, y, color, colorIndex);
        }
        x += tilePixels;
      }
      
    } 
    
  }

  _getBackgroundPaletteId(nameTableId, x, y) {
    const tableAddress = 0x2000 + nameTableId * 1024;
    const metadataAddress = tableAddress + 960;
    const metablockX = Math.floor(x / 32);
    const metablockY = Math.floor(y / 32);
    const metablockIndex = metablockY * 8 + metablockX;
    const block = this.ppu.memory.read(metadataAddress + metablockIndex);
    const blockX = Math.floor((x % 32) / 16);
    const blockY = Math.floor((y % 32) / 16);
    const blockIndex = blockY * 2 + blockX;
    return byte.getBits(block, blockIndex * 2, 2);
  }
  
}


class SpriteRenderer {
  constructor(ppu) {
    this.ppu = ppu; 
  }

  renderScanline() {

    if (this.ppu.registers.ppuMask.showSprites == 0) {
      return;
    }
    
    const sprites = this._evaluate();
    const buffer = this._render(sprites);
    this._draw(buffer);
  }

  _draw(buffer) {
    const y = this.ppu.scanline;
    for (let element of buffer) {
      if (element != undefined) {
        const isInFront = element.sprite.isInFrontOfBackground;
        const isBGOpaque = this.ppu.isBackgroundPixelOpaque(element.x, y);

        if (isInFront || !isBGOpaque) {
          this.ppu.plot(element.x, y, element.color);
        }
      }
    }
  }

  _createSprite(id) {
    const is8x16 = this.ppu.registers.ppuCtrl.spriteSize === 1;
    const oamEntryY = this.ppu.memory.oamRam[id * 4] + 1;
    const oamEntryTileIndex = this.ppu.memory.oamRam[id * 4 + 1];
    const oamEntrySpriteAttributes = this.ppu.memory.oamRam[id * 4 + 2];
    const oamEntryX = this.ppu.memory.oamRam[id * 4 + 3];

    let patternTableId;
    let topTileId;

    if (is8x16) {
      patternTableId = oamEntryTileIndex & 0b00000001;
      topTileId = oamEntryTileIndex & 0b11111110;
    } else {
      patternTableId = this.ppu.registers.ppuCtrl.sprite8x8PatternTableId;
      topTileId = oamEntryTileIndex;
    }

    return new Sprite(id, oamEntryX, oamEntryY, is8x16, patternTableId, topTileId, oamEntrySpriteAttributes);
  }

  _evaluate () {
    let sprites = [];

    for(let i = 0; i < 64; i++) {
      const sprite = this._createSprite(i);

      if (sprite.shouldRenderInScanline(this.ppu.scanline)) {
        if (sprites.length < 8) {
          sprites.push(sprite);
        } else {
          this.ppu.registers.ppuStatus.spriteOverflow = 1;
          break;
        }
      }
    }

    return sprites.reverse();
  }

  _render(sprites) {
    const buffer = [];
  
    const y = this.ppu.scanline;

    for (const sprite of sprites) {
      const insideY = sprite.diffY(y);

      const tileInsideY = insideY % 8;
      const tile = new Tile(this.ppu, sprite.patternTableId, sprite.tileIdFor(insideY), sprite.flipY ? 7 - tileInsideY : tileInsideY);
      //const tile = new Tile(this.ppu, sprite.patternTableId, sprite.tileIdFor(insideY), insideY);

      const paletteColors = [
        this.ppu.getColor(sprite.paletteId, 0),
        this.ppu.getColor(sprite.paletteId, 1),
        this.ppu.getColor(sprite.paletteId, 2),
        this.ppu.getColor(sprite.paletteId, 3)
      ];

      for (let insideX = 0; insideX < 8; insideX++) {
        const colorIndex = tile.getColorIndex(insideX);
        if (colorIndex > 0) {
          let offsetX;
          if (sprite.flipX) {
            offsetX = 7 - insideX;
          } else {
            offsetX = insideX;
          }

          const x = sprite.x + offsetX;

          if (this.ppu.registers.ppuMask.showSpritesInFirst8Pixels == 0 && x < 8) {
            continue;
          }

        
          const color = paletteColors[colorIndex];
          buffer[x] = {x, sprite, color};
          if (sprite.id === 0 && this.ppu.isBackgroundPixelOpaque(x, y) && this.ppu.registers.ppuMask.showBackground != 0) {
            this.ppu.registers.ppuStatus.sprite0Hit = 1;
          }
        }
      }
    }
    return buffer;
  }
}

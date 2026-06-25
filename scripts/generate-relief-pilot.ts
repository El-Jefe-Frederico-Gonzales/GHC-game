import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { deflateSync, inflateSync } from 'node:zlib';

import { RELIEF_PILOT_CONFIG, WEB_MERCATOR_MAX_LATITUDE } from '../src/config/cartography';

const projectRoot = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const defaultOutputPath = resolve(projectRoot, `public${RELIEF_PILOT_CONFIG.assetPath}`);
const defaultOutputWidth = RELIEF_PILOT_CONFIG.outputDimensions.width;
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

interface Options {
  source: string;
  output: string;
  width: number;
}

interface PngImage {
  width: number;
  height: number;
  channels: 3 | 4;
  data: Buffer;
}

function parseOptions(args: string[]): Options {
  const options: Partial<Options> & Pick<Options, 'output' | 'width'> = {
    output: defaultOutputPath,
    width: defaultOutputWidth,
  };

  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];

    if (argument === '--source') {
      const value = args[index + 1];
      if (!value) {
        throw new Error('--source requires a path to an extracted Natural Earth shaded relief raster.');
      }
      options.source = resolve(value);
      index += 1;
      continue;
    }

    if (argument === '--output') {
      const value = args[index + 1];
      if (!value) {
        throw new Error('--output requires a PNG output path.');
      }
      options.output = resolve(value);
      index += 1;
      continue;
    }

    if (argument === '--width') {
      const value = Number(args[index + 1]);
      if (!Number.isInteger(value) || value <= 0) {
        throw new Error('--width requires a positive integer pixel width.');
      }
      options.width = value;
      index += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${argument}`);
  }

  if (!options.source) {
    throw new Error([
      'Missing --source.',
      'Download and extract the Natural Earth 1:10m Natural Earth I with Shaded Relief and Water medium raster first:',
      '  curl -L https://naturalearth.s3.amazonaws.com/10m_raster/NE1_LR_LC_SR_W.zip -o /tmp/NE1_LR_LC_SR_W.zip',
      '  unzip -q /tmp/NE1_LR_LC_SR_W.zip -d /tmp/NE1_LR_LC_SR_W',
      'Then run:',
      '  npm run generate:relief -- --source /tmp/NE1_LR_LC_SR_W/NE1_LR_LC_SR_W.tif',
      'Raw source rasters must stay outside the repository.',
    ].join('\n'));
  }

  return {
    source: options.source,
    output: options.output,
    width: options.width,
  };
}

function run(command: string, args: string[]): string {
  const result = spawnSync(command, args, { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error([
      `${command} ${args.join(' ')} failed.`,
      result.stdout,
      result.stderr,
    ].filter(Boolean).join('\n'));
  }

  return result.stdout;
}

function readSipsNumber(path: string, property: 'pixelWidth' | 'pixelHeight'): number {
  const output = run('sips', ['-g', property, path]);
  const match = output.match(new RegExp(`${property}:\\s*(\\d+)`));
  if (!match) {
    throw new Error(`Unable to read ${property} from ${path}.`);
  }
  return Number(match[1]);
}

function siblingPath(path: string, extension: string): string {
  return path.replace(/\.[^.]+$/, extension);
}

function inspectSourceProjection(source: string): {
  prjPath: string;
  tfwPath: string;
  projection: string;
  worldFileValues: number[];
} {
  const prjPath = siblingPath(source, '.prj');
  const tfwPath = siblingPath(source, '.tfw');
  if (!existsSync(prjPath) || !existsSync(tfwPath)) {
    throw new Error('Natural Earth relief source must be accompanied by .prj and .tfw sidecars for deterministic projection checks.');
  }

  const projection = readFileSync(prjPath, 'utf8').trim();
  const worldFileValues = readFileSync(tfwPath, 'utf8')
    .trim()
    .split(/\s+/)
    .map(Number);
  if (!projection.includes('GEOGCS') || !projection.includes('WGS_1984')) {
    throw new Error(`Expected WGS84 geographic source projection; got ${projection}`);
  }
  if (
    worldFileValues.length !== 6 ||
    !worldFileValues.every(Number.isFinite) ||
    Math.abs(worldFileValues[1]) > Number.EPSILON ||
    Math.abs(worldFileValues[2]) > Number.EPSILON ||
    worldFileValues[0] <= 0 ||
    worldFileValues[3] >= 0
  ) {
    throw new Error(`Unexpected source world-file transform: ${worldFileValues.join(', ')}`);
  }

  return { prjPath, tfwPath, projection, worldFileValues };
}

function crcTable(): Uint32Array {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
}

const crc32Table = crcTable();

function crc32(buffer: Buffer): number {
  let c = 0xffffffff;
  for (const byte of buffer) {
    c = crc32Table[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBuffer = Buffer.from(type, 'ascii');
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function decodePng(path: string): PngImage {
  const png = readFileSync(path);
  if (!png.subarray(0, pngSignature.length).equals(pngSignature)) {
    throw new Error(`${path} is not a PNG file.`);
  }

  let offset = pngSignature.length;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatChunks: Buffer[] = [];

  while (offset < png.length) {
    const length = png.readUInt32BE(offset);
    const type = png.subarray(offset + 4, offset + 8).toString('ascii');
    const data = png.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
      const interlace = data[12];
      if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
        throw new Error(`Unsupported PNG format: bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}.`);
      }
    } else if (type === 'IDAT') {
      idatChunks.push(Buffer.from(data));
    } else if (type === 'IEND') {
      break;
    }
  }

  const channels = colorType === 6 ? 4 : 3;
  const bytesPerPixel = channels;
  const rowBytes = width * channels;
  const inflated = inflateSync(Buffer.concat(idatChunks));
  const data = Buffer.allocUnsafe(rowBytes * height);
  let sourceOffset = 0;
  let targetOffset = 0;
  const previous = Buffer.alloc(rowBytes);

  for (let y = 0; y < height; y += 1) {
    const filter = inflated[sourceOffset];
    sourceOffset += 1;
    const row = inflated.subarray(sourceOffset, sourceOffset + rowBytes);
    sourceOffset += rowBytes;
    const outputRow = data.subarray(targetOffset, targetOffset + rowBytes);

    for (let x = 0; x < rowBytes; x += 1) {
      const left = x >= bytesPerPixel ? outputRow[x - bytesPerPixel] : 0;
      const up = previous[x] ?? 0;
      const upLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel] ?? 0 : 0;
      const value = row[x];
      switch (filter) {
        case 0:
          outputRow[x] = value;
          break;
        case 1:
          outputRow[x] = (value + left) & 0xff;
          break;
        case 2:
          outputRow[x] = (value + up) & 0xff;
          break;
        case 3:
          outputRow[x] = (value + Math.floor((left + up) / 2)) & 0xff;
          break;
        case 4: {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left);
          const pb = Math.abs(p - up);
          const pc = Math.abs(p - upLeft);
          const predictor = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
          outputRow[x] = (value + predictor) & 0xff;
          break;
        }
        default:
          throw new Error(`Unsupported PNG row filter ${filter}.`);
      }
    }

    outputRow.copy(previous);
    targetOffset += rowBytes;
  }

  return { width, height, channels: channels as 3 | 4, data };
}

function mercatorLatitudeForPixel(y: number, height: number): number {
  const normalizedY = (y + 0.5) / height;
  const mercator = Math.PI * (1 - 2 * normalizedY);
  return Math.atan(Math.sinh(mercator)) * 180 / Math.PI;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sampleBilinear(source: PngImage, x: number, y: number): [number, number, number] {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(source.width - 1, x0 + 1);
  const y1 = Math.min(source.height - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const channels = source.channels;

  function channel(px: number, py: number, c: number): number {
    return source.data[(py * source.width + px) * channels + c] ?? 0;
  }

  const out: number[] = [];
  for (let c = 0; c < 3; c += 1) {
    const top = channel(x0, y0, c) * (1 - tx) + channel(x1, y0, c) * tx;
    const bottom = channel(x0, y1, c) * (1 - tx) + channel(x1, y1, c) * tx;
    out.push(Math.round(top * (1 - ty) + bottom * ty));
  }

  return [out[0] ?? 0, out[1] ?? 0, out[2] ?? 0];
}

function projectEquirectangularToWebMercator(source: PngImage, outputSize: number): Buffer {
  const channels = 3;
  const output = Buffer.allocUnsafe(outputSize * outputSize * channels);
  let offset = 0;

  for (let y = 0; y < outputSize; y += 1) {
    const lat = mercatorLatitudeForPixel(y, outputSize);
    const sourceY = clamp(((90 - lat) / 180) * source.height - 0.5, 0, source.height - 1);

    for (let x = 0; x < outputSize; x += 1) {
      const lon = -180 + ((x + 0.5) / outputSize) * 360;
      const sourceX = clamp(((lon + 180) / 360) * source.width - 0.5, 0, source.width - 1);
      const [red, green, blue] = sampleBilinear(source, sourceX, sourceY);
      output[offset] = red;
      output[offset + 1] = green;
      output[offset + 2] = blue;
      offset += channels;
    }
  }

  return output;
}

function paeth(left: number, up: number, upLeft: number): number {
  const p = left + up - upLeft;
  const pa = Math.abs(p - left);
  const pb = Math.abs(p - up);
  const pc = Math.abs(p - upLeft);
  return pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
}

function filteredRow(filter: number, row: Buffer, previous: Buffer, bytesPerPixel: number): Buffer {
  const filtered = Buffer.allocUnsafe(row.length + 1);
  filtered[0] = filter;

  for (let index = 0; index < row.length; index += 1) {
    const left = index >= bytesPerPixel ? row[index - bytesPerPixel] : 0;
    const up = previous[index] ?? 0;
    const upLeft = index >= bytesPerPixel ? previous[index - bytesPerPixel] ?? 0 : 0;
    const value = row[index];
    switch (filter) {
      case 0:
        filtered[index + 1] = value;
        break;
      case 1:
        filtered[index + 1] = (value - left + 256) & 0xff;
        break;
      case 2:
        filtered[index + 1] = (value - up + 256) & 0xff;
        break;
      case 3:
        filtered[index + 1] = (value - Math.floor((left + up) / 2) + 256) & 0xff;
        break;
      case 4:
        filtered[index + 1] = (value - paeth(left, up, upLeft) + 256) & 0xff;
        break;
      default:
        throw new Error(`Unsupported PNG encode filter ${filter}.`);
    }
  }

  return filtered;
}

function filterScore(row: Buffer): number {
  let score = 0;
  for (const byte of row.subarray(1)) {
    score += byte < 128 ? byte : 256 - byte;
  }
  return score;
}

function encodePngRgb(width: number, height: number, data: Buffer): Buffer {
  const channels = 3;
  const rowBytes = width * channels;
  const scanlines: Buffer[] = [];
  let previous = Buffer.alloc(rowBytes);

  for (let y = 0; y < height; y += 1) {
    const row = data.subarray(y * rowBytes, (y + 1) * rowBytes);
    const candidates = [0, 1, 2, 3, 4].map((filter) => filteredRow(filter, row, previous, channels));
    candidates.sort((a, b) => filterScore(a) - filterScore(b));
    scanlines.push(candidates[0]);
    previous = Buffer.from(row);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    pngSignature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(Buffer.concat(scanlines), { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sha256(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

const options = parseOptions(process.argv.slice(2));
const sourceWidth = readSipsNumber(options.source, 'pixelWidth');
const sourceHeight = readSipsNumber(options.source, 'pixelHeight');
const sourceProjection = inspectSourceProjection(options.source);
const outputSize = options.width;
const stagingDirectory = mkdtempSync(join(tmpdir(), 'geography-relief-'));
const sourcePng = join(stagingDirectory, 'natural-earth-source-geographic.png');

try {
  mkdirSync(dirname(options.output), { recursive: true });
  run('sips', [
    '-s',
    'format',
    'png',
    options.source,
    '--out',
    sourcePng,
  ]);
  const sourceImage = decodePng(sourcePng);
  if (sourceImage.width !== sourceWidth || sourceImage.height !== sourceHeight) {
    throw new Error(`Converted source PNG dimensions ${sourceImage.width}x${sourceImage.height} do not match source TIFF ${sourceWidth}x${sourceHeight}.`);
  }

  const projected = projectEquirectangularToWebMercator(sourceImage, outputSize);
  const png = encodePngRgb(outputSize, outputSize, projected);
  writeFileSync(options.output, png);

  const outputBytes = statSync(options.output).size;
  console.log(`Generated ${options.output.replace(`${projectRoot}/`, '')}`);
  console.log(`Source raster: ${options.source}`);
  console.log(`Source dimensions: ${sourceWidth}x${sourceHeight}`);
  console.log(`Source projection: ${sourceProjection.projection}`);
  console.log(`Source world file: ${sourceProjection.worldFileValues.join(', ')}`);
  console.log(`Projection process: geographic WGS84/equirectangular source resampled to square Web Mercator EPSG:3857 visual grid`);
  console.log(`Output coverage: longitude [-180, 180], latitude ±${WEB_MERCATOR_MAX_LATITUDE}`);
  console.log(`Output dimensions: ${outputSize}x${outputSize}`);
  console.log('Compression: PNG deflate level 9 with adaptive row filters');
  console.log(`Output size: ${outputBytes.toLocaleString('en-US')} bytes`);
  console.log(`Output SHA-256: ${sha256(options.output)}`);
} finally {
  rmSync(stagingDirectory, { force: true, recursive: true });
}

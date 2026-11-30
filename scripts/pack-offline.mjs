import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const offlineDir = path.resolve(rootDir, 'dist-offline');
const htmlPath = path.join(offlineDir, 'index.html');
const zipPath = path.join(offlineDir, 'k12-offline.zip');

if (!fs.existsSync(htmlPath)) {
  console.error('dist-offline/index.html not found. Run "npm run build:html" first.');
  process.exit(1);
}

// Standard IEEE 802.3 CRC-32 lookup table
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(date = new Date()) {
  const year = Math.max(1980, date.getFullYear());
  const dosTime =
    ((date.getHours() & 0x1f) << 11) |
    ((date.getMinutes() & 0x3f) << 5) |
    ((date.getSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getMonth() + 1) & 0x0f) << 5) |
    (date.getDate() & 0x1f);
  return { dosTime, dosDate };
}

function createZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  const { dosTime, dosDate } = dosDateTime();
  const utf8Flag = 0x0800;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const rawBuf = Buffer.isBuffer(entry.data)
      ? entry.data
      : Buffer.from(entry.data, 'utf8');
    const compressed = zlib.deflateRawSync(rawBuf, { level: 9 });
    const crc = crc32(rawBuf);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(utf8Flag, 6);
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(utf8Flag, 8);
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

const htmlBytes = fs.readFileSync(htmlPath);
const readmeText = [
  '全科知识图谱与错题自适应系统 — 手机/电脑离线包使用说明',
  '================================================',
  '',
  '本压缩包已内置全部 61 个小学至高中知识点与 10,000 道题库，',
  '无需安装 Node.js、无需任何配置、无需联网即可直接运行！',
  '',
  '【一、华为手机 / 安卓手机打开方式】',
  '1. 解压本压缩包后，找到「全科知识图谱-点我直接打开.html」。',
  '2. 点击该文件，选择使用「华为浏览器」（或 Chrome / Edge）打开即可使用。',
  '   ※ 注意：不要用微信或文件管理内置纯文本阅读器预览，请选「用浏览器打开」。',
  '',
  '【二、苹果手机（iPhone / iPad）打开方式】',
  '1. 在微信或浏览器下载本压缩包后，点击「存储到“文件”」。',
  '2. 打开苹果自带「文件」App，轻点压缩包即可自动解压出文件夹。',
  '3. 若直接轻点 .html 出现脚本受限提示：点左下角「分享」图标 -> 选择「在 Safari 中打开」或用本地快捷打开即可。',
  '   ※ 更推荐手机直接用 Safari 访问在线共享网址，点分享 ->「添加到主屏幕」，即可像原生 App 一样桌面一键打开且全量离线可用！',
  '',
  '【三、Windows / Mac 电脑打开方式】',
  '解压后直接双击「全科知识图谱-点我直接打开.html」，使用任意浏览器即可打开使用。',
  '',
].join('\r\n');

const zipBuffer = createZip([
  {
    name: '全科知识图谱-点我直接打开.html',
    data: htmlBytes,
  },
  {
    name: '打开说明(华为与苹果手机).txt',
    data: readmeText,
  },
]);

fs.writeFileSync(zipPath, zipBuffer);
console.log(
  `Created ${path.relative(rootDir, zipPath)} (${(zipBuffer.length / 1024).toFixed(1)} KB)`
);

const distDir = path.resolve(rootDir, 'dist');
if (fs.existsSync(distDir)) {
  const distDownloadDir = path.join(distDir, 'download');
  fs.mkdirSync(distDownloadDir, { recursive: true });
  fs.copyFileSync(zipPath, path.join(distDownloadDir, 'k12-offline.zip'));
  fs.copyFileSync(htmlPath, path.join(distDownloadDir, 'k12-offline.html'));
}

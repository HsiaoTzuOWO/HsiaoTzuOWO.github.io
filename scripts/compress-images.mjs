// 自動壓縮 images/ 底下的圖片（由 GitHub Actions 執行，也可在本機執行）
// 用法：node scripts/compress-images.mjs [資料夾，預設 images]
// - 檔名與格式不變，HTML 不用改
// - 只在「縮小超過 5%」時才覆蓋原檔，所以重複執行不會一直改動已壓過的圖
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = process.argv[2] || 'images';

// 各資料夾的最大寬高（像素）。卡片只顯示 120px，留 3~4 倍給高解析度螢幕
const MAX_SIZE = [
  { match: /^images[\\/](Cooperation|Past collaborations)[\\/]/, size: 480 },
  { match: /^images[\\/]Partners[\\/]/, size: 400 },
  { match: /.*/, size: 800 }, // 頭貼與其他圖片
];

// 小於這個大小、且尺寸沒超過上限的圖片視為「已壓縮」，不再處理
const SKIP_BELOW_BYTES = 150 * 1024;

const EXT = new Set(['.png', '.jpg', '.jpeg', '.webp']);

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else if (EXT.has(path.extname(entry.name).toLowerCase())) yield p;
  }
}

const kb = (n) => (n / 1024).toFixed(0) + ' KB';
let before = 0, after = 0, changed = 0;

for await (const file of walk(ROOT)) {
  const rel = file.split(path.sep).join('/');
  const size = MAX_SIZE.find((r) => r.match.test(rel)).size;
  const input = await readFile(file);
  const ext = path.extname(file).toLowerCase();

  try {
    // 已經壓過的圖（尺寸在上限內、檔案也夠小）就跳過，避免每次推送都重壓、畫質一直變差
    const meta = await sharp(input, { failOn: 'none' }).metadata();
    if (Math.max(meta.width || 0, meta.height || 0) <= size && input.length <= SKIP_BELOW_BYTES) {
      before += input.length;
      after += input.length;
      continue;
    }

    let img = sharp(input, { failOn: 'none' })
      .rotate() // 依照 EXIF 轉正
      .resize(size, size, { fit: 'inside', withoutEnlargement: true });

    if (ext === '.png') img = img.png({ palette: true, quality: 90, effort: 10, compressionLevel: 9 });
    else if (ext === '.webp') img = img.webp({ quality: 82, effort: 6 });
    else img = img.jpeg({ quality: 82, mozjpeg: true });

    const output = await img.toBuffer();
    before += input.length;
    if (output.length < input.length * 0.95) {
      await writeFile(file, output);
      after += output.length;
      changed++;
      console.log(`壓縮 ${rel}: ${kb(input.length)} → ${kb(output.length)}`);
    } else {
      after += input.length;
    }
  } catch (err) {
    console.warn(`略過 ${rel}: ${err.message}`);
  }
}

console.log(`\n完成：${changed} 張已壓縮，總大小 ${kb(before)} → ${kb(after)}`);

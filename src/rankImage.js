// 把前 20 名的头像、名字、签数画到排行榜模板图上
const path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');

const ASSETS = path.join(__dirname, '..', 'assets');
const FAMILY = 'KitchenSans';

const INK = '#9B1110';      // 名字：醒目圣诞深红
const HALO = 'rgba(255, 252, 245, 0.92)';
const RED = '#D91E18';      // 签数：高饱和圣诞正红
const PILL_BORDER = '#FFF3C4';
const WHITE = '#FFFFFF';
const MUTED = 'rgba(74,29,18,0.42)';

// 各档位（#1、#2-3、#4-5、#6-12、#13-20）在 1672×941 画布上的字号与签数红标规格
const TIER_SPEC = {
  1: { nameSize: 28, minSize: 18, emptySize: 22, pillFont: 28, pillPadX: 24, pillH: 40, pillRx: 0.96, pillRy: -0.62 },
  2: { nameSize: 24, minSize: 15, emptySize: 20, pillFont: 26, pillPadX: 22, pillH: 37, pillRx: 0.96, pillRy: -0.62 },
  3: { nameSize: 21, minSize: 14, emptySize: 16, pillFont: 22, pillPadX: 18, pillH: 32, pillRx: 0.98, pillRy: -0.66 },
  4: { nameSize: 18, minSize: 13, emptySize: 14, pillFont: 20, pillPadX: 16, pillH: 29, pillRx: 0.98, pillRy: -0.66 },
  5: { nameSize: 18, minSize: 13, emptySize: 14, pillFont: 20, pillPadX: 16, pillH: 29, pillRx: 0.98, pillRy: -0.66 },
};

let fontReady = false;
function ensureFont() {
  if (fontReady) return;
  GlobalFonts.registerFromPath(path.join(ASSETS, 'fonts', 'KitchenSans-Bold.otf'), FAMILY);
  fontReady = true;
}

const SLOTS = require(path.join(ASSETS, 'rank', 'slots.json')); // [#1 .. #20]

let assetsPromise = null;
function getAssets() {
  if (!assetsPromise) {
    assetsPromise = Promise.all([
      loadImage(path.join(ASSETS, 'rank', 'template.png')),
      loadImage(path.join(ASSETS, 'rank', 'mask.png')),
    ]).then(([template, mask]) => ({ template, mask }));
  }
  return assetsPromise;
}

// 去掉表情符号等字体里没有的字符，避免出现方块
function cleanName(name) {
  const s = String(name || '')
    .replace(/[\p{Extended_Pictographic}‍️\u{1F3FB}-\u{1F3FF}]/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s || '厨房伙伴';
}

function fitText(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 1 && ctx.measureText(chars.join('') + '…').width > maxW) chars.pop();
  return chars.join('') + '…';
}

function drawText(ctx, text, x, y, size, fill, align, maxW, halo = false) {
  ctx.font = `bold ${size}px ${FAMILY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  const shown = maxW ? fitText(ctx, text, maxW) : text;
  const m = ctx.measureText(shown);
  const drawY =
    m.actualBoundingBoxAscent !== undefined && m.actualBoundingBoxDescent !== undefined
      ? y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
      : y;
  if (halo) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = HALO;
    ctx.strokeText(shown, x, drawY);
  }
  ctx.fillStyle = fill;
  ctx.fillText(shown, x, drawY);
}

function hashColor(seed) {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `hsl(${h % 360}, 45%, 45%)`;
}

// 把头像按 cover 方式铺满椭圆框（保持原图比例不拉伸，之后统一用 mask.png 裁出花环遮挡）
async function drawAvatarCover(ctx, avatarBuf, slot, name) {
  let img = null;
  if (avatarBuf) {
    try {
      img = await loadImage(avatarBuf);
    } catch (e) {
      img = null;
    }
  }
  const pad = 5;
  const rx = (slot.rx || slot.R) + pad;
  const ry = (slot.ry || slot.R) + pad;
  const boxX = slot.cx - rx;
  const boxY = slot.cy - ry;
  const boxW = rx * 2;
  const boxH = ry * 2;

  if (img) {
    const scale = Math.max(boxW / img.width, boxH / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, slot.cx - dw / 2, slot.cy - dh / 2, dw, dh);
  } else {
    ctx.fillStyle = hashColor(name);
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${Math.round(ry * 1.15)}px ${FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(Array.from(name)[0] || '?', slot.cx, slot.cy);
  }
}

// 画圆角红色签数胶囊
function drawTicketPill(ctx, cx, cy, label, spec) {
  ctx.font = `bold ${spec.pillFont}px ${FAMILY}`;
  const h = spec.pillH;
  const r = h / 2;
  const w = Math.max(h + 10, ctx.measureText(label).width + spec.pillPadX);
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(x0 + r, y0);
    ctx.lineTo(x0 + w - r, y0);
    ctx.arc(x0 + w - r, y0 + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x0 + r, y0 + h);
    ctx.arc(x0 + r, y0 + r, r, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
  };

  ctx.save();
  ctx.shadowColor = 'rgba(40, 5, 5, 0.55)';
  ctx.shadowBlur = 7;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 2;
  trace();
  ctx.fillStyle = RED;
  ctx.fill();
  ctx.restore();

  trace();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PILL_BORDER;
  ctx.stroke();

  drawText(ctx, label, cx, cy, spec.pillFont, WHITE, 'center');
}

// entries: [{ name, tickets, avatar(Buffer|null) }]，已按名次排好，最多用前 20 个
async function renderRankImage(entries) {
  ensureFont();
  const { template, mask } = await getAssets();
  const canvas = createCanvas(template.width, template.height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(template, 0, 0);

  // 1) 头像：先全部画到一张透明图层上，再用 mask.png 一次裁进 20 个相框（花环和星星保留在前面）
  const layer = createCanvas(template.width, template.height);
  const lctx = layer.getContext('2d');
  lctx.imageSmoothingEnabled = true;
  lctx.imageSmoothingQuality = 'high';
  for (let i = 0; i < SLOTS.length && i < entries.length; i++) {
    await drawAvatarCover(lctx, entries[i].avatar, SLOTS[i], cleanName(entries[i].name));
  }
  lctx.globalCompositeOperation = 'destination-in';
  lctx.drawImage(mask, 0, 0);
  ctx.drawImage(layer, 0, 0);

  // 2) 全部 20 个名额：铭牌写名字，相框右上角贴红色签数小标
  for (let i = 0; i < SLOTS.length; i++) {
    const slot = SLOTS[i];
    const spec = TIER_SPEC[slot.tier] || TIER_SPEC[5];
    const plateX = slot.plateX ?? slot.cx;
    const e = entries[i];

    if (!e) {
      drawText(ctx, '虚位以待', plateX, slot.plateY, spec.emptySize, MUTED, 'center', slot.plateMaxW);
      continue;
    }

    const name = cleanName(e.name);
    let size = spec.nameSize;
    ctx.font = `bold ${size}px ${FAMILY}`;
    while (size > spec.minSize && ctx.measureText(name).width > slot.plateMaxW) {
      size -= 1;
      ctx.font = `bold ${size}px ${FAMILY}`;
    }
    drawText(ctx, name, plateX, slot.plateY, size, INK, 'center', slot.plateMaxW, true);

    const pillCx = slot.cx + slot.rx * spec.pillRx;
    const pillCy = slot.cy + slot.ry * spec.pillRy;
    drawTicketPill(ctx, pillCx, pillCy, `${e.tickets}签`, spec);
  }

  return canvas.toBuffer('image/png');
}

module.exports = { renderRankImage };

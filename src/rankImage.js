// 把前 20 名的头像、名字（红丝带）、签数（奶油小牌）画到圣诞树排行榜模板图上
const path = require('path');
const { createCanvas, loadImage, GlobalFonts } = require('@napi-rs/canvas');

const ASSETS = path.join(__dirname, '..', 'assets');
const FAMILY = 'KitchenSans';

const NAME_COLOR = '#FFFFFF';                  // 红丝带上的名字：纯白粗字
const EMPTY_COLOR = 'rgba(255, 241, 214, 0.58)'; // 空位提示：柔奶油色
const TICKET_COLOR = '#B81410';                // 奶油小牌上的签数：高饱和圣诞深红
const TICKET_HALO = 'rgba(255, 252, 245, 0.85)';

// 各档位（#1、#2-3、#4-7、#8-13、#14-20）在 1672×941 画布上的字号规格
const TIER_SPEC = {
  1: { nameSize: 28, minSize: 17, emptySize: 22, ticketSize: 27 },
  2: { nameSize: 25, minSize: 16, emptySize: 20, ticketSize: 24 },
  3: { nameSize: 18, minSize: 12, emptySize: 15, ticketSize: 19 },
  4: { nameSize: 17, minSize: 12, emptySize: 14, ticketSize: 18 },
  5: { nameSize: 17, minSize: 12, emptySize: 14, ticketSize: 18 },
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

function drawText(ctx, text, x, y, size, fill, align, maxW, style = {}) {
  ctx.font = `bold ${size}px ${FAMILY}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  const shown = maxW ? fitText(ctx, text, maxW) : text;
  const m = ctx.measureText(shown);
  const drawY =
    m.actualBoundingBoxAscent !== undefined && m.actualBoundingBoxDescent !== undefined
      ? y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
      : y;

  if (style.halo) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = 2;
    ctx.strokeStyle = TICKET_HALO;
    ctx.strokeText(shown, x, drawY);
  }

  ctx.save();
  if (style.shadow) {
    ctx.shadowColor = 'rgba(65, 5, 5, 0.78)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1.5;
  }
  ctx.fillStyle = fill;
  ctx.fillText(shown, x, drawY);
  ctx.restore();
}

function hashColor(seed) {
  let h = 0;
  for (const ch of String(seed)) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return `hsl(${h % 360}, 45%, 45%)`;
}

// 把头像按 cover 方式铺满挂球（保持原图比例不拉伸，之后统一用 mask.png 裁出挂球边框）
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

// entries: [{ name, tickets, avatar(Buffer|null) }]，已按名次排好，最多用前 20 个
async function renderRankImage(entries) {
  ensureFont();
  const { template, mask } = await getAssets();
  const canvas = createCanvas(template.width, template.height);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(template, 0, 0);

  // 1) 头像：先全部画到一张透明图层上，再用 mask.png 一次裁进 20 个圣诞挂球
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

  // 2) 全部 20 个名额：红丝带写纯白名字，奶油小牌写深红签数
  for (let i = 0; i < SLOTS.length; i++) {
    const slot = SLOTS[i];
    const spec = TIER_SPEC[slot.tier] || TIER_SPEC[5];
    const e = entries[i];

    if (!e) {
      drawText(ctx, '虚位以待', slot.nameX, slot.nameY, spec.emptySize, EMPTY_COLOR, 'center', slot.nameMaxW);
      continue;
    }

    const name = cleanName(e.name);
    let size = spec.nameSize;
    ctx.font = `bold ${size}px ${FAMILY}`;
    while (size > spec.minSize && ctx.measureText(name).width > slot.nameMaxW) {
      size -= 1;
      ctx.font = `bold ${size}px ${FAMILY}`;
    }
    drawText(ctx, name, slot.nameX, slot.nameY, size, NAME_COLOR, 'center', slot.nameMaxW, { shadow: true });

    drawText(
      ctx,
      `${e.tickets} 签`,
      slot.ticketX,
      slot.ticketY,
      spec.ticketSize,
      TICKET_COLOR,
      'center',
      slot.ticketMaxW,
      { halo: true }
    );
  }

  return canvas.toBuffer('image/png');
}

module.exports = { renderRankImage };

// src/flood-fill.ts
var floodFill = (data, width, height, startX, startY, fillColor) => {
  const getPixel = (x, y) => {
    const index = (y * width + x) * 4;
    return [data[index], data[index + 1], data[index + 2], data[index + 3]];
  };
  const setPixel = (x, y, color2) => {
    const index = (y * width + x) * 4;
    [data[index], data[index + 1], data[index + 2], data[index + 3]] = color2;
  };
  const colorsMatch = (a, b) => a.every((value, i) => value === b[i]);
  const x0 = Math.floor(startX);
  const y0 = Math.floor(startY);
  if (x0 < 0 || y0 < 0 || x0 >= width || y0 >= height) return null;
  const targetColor = getPixel(x0, y0);
  if (colorsMatch(targetColor, fillColor)) return null;
  const queue = [[x0, y0]];
  while (queue.length > 0) {
    const item = queue.pop();
    if (!item) break;
    const [x, y] = item;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const currentColor = getPixel(x, y);
    if (!colorsMatch(currentColor, targetColor)) continue;
    setPixel(x, y, fillColor);
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return data;
};
var floodFillMask = (data, width, height, startX, startY, options = {}) => {
  const x0 = Math.floor(startX);
  const y0 = Math.floor(startY);
  if (x0 < 0 || y0 < 0 || x0 >= width || y0 >= height) return null;
  const grow = Math.max(0, Math.floor(options.grow ?? 0));
  const start = (y0 * width + x0) * 4;
  const tr = data[start];
  const tg = data[start + 1];
  const tb = data[start + 2];
  const ta = data[start + 3];
  const matches = (index) => {
    const a = data[index + 3];
    if (ta === 0 || a === 0) return a === ta;
    return data[index] === tr && data[index + 1] === tg && data[index + 2] === tb && a === ta;
  };
  const mask = new Uint8Array(width * height);
  const stack = [x0, y0];
  while (stack.length > 0) {
    const y = stack.pop();
    let x = stack.pop();
    while (x >= 0 && !mask[y * width + x] && matches((y * width + x) * 4)) x--;
    x++;
    let spanAbove = false;
    let spanBelow = false;
    while (x < width && !mask[y * width + x] && matches((y * width + x) * 4)) {
      mask[y * width + x] = 1;
      if (y > 0) {
        const up = (y - 1) * width + x;
        const ok = !mask[up] && matches(up * 4);
        if (ok && !spanAbove) {
          stack.push(x, y - 1);
          spanAbove = true;
        } else if (!ok) {
          spanAbove = false;
        }
      }
      if (y < height - 1) {
        const down = (y + 1) * width + x;
        const ok = !mask[down] && matches(down * 4);
        if (ok && !spanBelow) {
          stack.push(x, y + 1);
          spanBelow = true;
        } else if (!ok) {
          spanBelow = false;
        }
      }
      x++;
    }
  }
  if (grow > 0) growMask(mask, width, height, grow);
  return mask;
};
var growMask = (mask, width, height, amount) => {
  for (let step = 0; step < amount; step++) {
    const previous = mask.slice();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = y * width + x;
        if (previous[index]) continue;
        if (x > 0 && previous[index - 1] || x < width - 1 && previous[index + 1] || y > 0 && previous[index - width] || y < height - 1 && previous[index + width]) {
          mask[index] = 1;
        }
      }
    }
  }
  return mask;
};
var paintMask = (data, mask, fillColor, alpha = 1, alphaLocked = false, core) => {
  const a = Math.min(1, Math.max(0, alpha));
  const [fr, fg, fb, fa] = fillColor;
  const sourceAlpha = fa / 255 * a;
  if (sourceAlpha === 0) return data;
  const view = new Uint32Array(data.buffer, data.byteOffset, data.length >> 2);
  let replaceable = null;
  if (core) {
    replaceable = /* @__PURE__ */ new Set();
    for (let i = 0; i < core.length; i++) if (core[i]) replaceable.add(view[i]);
  }
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const index = i * 4;
    const destinationAlpha = data[index + 3];
    if (alphaLocked && destinationAlpha === 0) continue;
    if (replaceable && !core?.[i] && destinationAlpha > 0 && !replaceable.has(view[i])) {
      const da2 = destinationAlpha / 255;
      const under = sourceAlpha * (1 - da2);
      const outAlpha2 = da2 + under;
      const behind = (source, destination) => (destination * da2 + source * under) / outAlpha2;
      data[index] = behind(fr, data[index]);
      data[index + 1] = behind(fg, data[index + 1]);
      data[index + 2] = behind(fb, data[index + 2]);
      if (!alphaLocked) data[index + 3] = Math.round(outAlpha2 * 255);
      continue;
    }
    if (sourceAlpha >= 1 && !alphaLocked) {
      data[index] = fr;
      data[index + 1] = fg;
      data[index + 2] = fb;
      data[index + 3] = 255;
      continue;
    }
    const da = destinationAlpha / 255;
    const outAlpha = alphaLocked ? da : sourceAlpha + da * (1 - sourceAlpha);
    if (outAlpha === 0) continue;
    const blend = alphaLocked ? (source, destination) => source * sourceAlpha + destination * (1 - sourceAlpha) : (source, destination) => (source * sourceAlpha + destination * da * (1 - sourceAlpha)) / outAlpha;
    data[index] = blend(fr, data[index]);
    data[index + 1] = blend(fg, data[index + 1]);
    data[index + 2] = blend(fb, data[index + 2]);
    data[index + 3] = Math.round(outAlpha * 255);
  }
  return data;
};
var fillRevealOrder = (mask, width, height, startX, startY, core = mask) => {
  const size = width * height;
  const level = new Int32Array(size).fill(-1);
  const queue = new Int32Array(size);
  let tail = 0;
  const x0 = Math.min(width - 1, Math.max(0, Math.floor(startX)));
  const y0 = Math.min(height - 1, Math.max(0, Math.floor(startY)));
  const seed = y0 * width + x0;
  if (core[seed] && mask[seed]) {
    level[seed] = 0;
    queue[tail++] = seed;
  }
  let maxLevel = 0;
  for (let head = 0; head < tail; head++) {
    const i = queue[head];
    const d = level[i];
    const diagonal = d % 2 === 1;
    const x = i % width;
    const y = (i - x) / width;
    for (let dy = -1; dy <= 1; dy++) {
      const ny = y + dy;
      if (ny < 0 || ny >= height) continue;
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        if (!diagonal && dx !== 0 && dy !== 0) continue;
        const nx = x + dx;
        if (nx < 0 || nx >= width) continue;
        const n = ny * width + nx;
        if (!core[n] || !mask[n] || level[n] !== -1) continue;
        level[n] = d + 1;
        if (d + 1 > maxLevel) maxLevel = d + 1;
        queue[tail++] = n;
      }
    }
  }
  let frontier = [];
  for (let k = 0; k < tail; k++) frontier.push(queue[k]);
  while (frontier.length > 0) {
    const next = [];
    for (const i of frontier) {
      const x = i % width;
      const d = level[i] + 1;
      const neighbors = [
        x > 0 ? i - 1 : -1,
        x < width - 1 ? i + 1 : -1,
        i - width,
        i + width
      ];
      for (const n of neighbors) {
        if (n < 0 || n >= size || !mask[n] || core[n]) continue;
        if (level[n] !== -1 && level[n] <= d) continue;
        if (level[n] === -1) next.push(n);
        level[n] = d;
        if (d > maxLevel) maxLevel = d;
      }
    }
    frontier = next;
  }
  let stray = false;
  for (let i = 0; i < size; i++) {
    if (mask[i] && level[i] === -1) {
      level[i] = maxLevel + 1;
      stray = true;
    }
  }
  if (stray) maxLevel++;
  const levels = new Array(maxLevel + 2).fill(0);
  let total = 0;
  for (let i = 0; i < size; i++) {
    if (level[i] === -1) continue;
    levels[level[i] + 1]++;
    total++;
  }
  if (total === 0) return { order: new Int32Array(0), levels: [0] };
  for (let d = 1; d < levels.length; d++) levels[d] += levels[d - 1];
  const order = new Int32Array(total);
  const cursor = levels.slice(0, -1);
  for (let i = 0; i < size; i++) {
    if (level[i] === -1) continue;
    order[cursor[level[i]]++] = i;
  }
  return { order, levels };
};

// src/linked-list.ts
var LinkedList = class {
  #cursor;
  constructor() {
    const node = { value: null, prev: null, next: null };
    this.#cursor = node;
  }
  /**
   * 履歴を1つ追加
   */
  add(value) {
    const node = {
      value,
      prev: this.#cursor,
      next: null
    };
    this.#cursor.next = node;
    this.#cursor = node;
  }
  /**
   * 履歴を1つ戻す
   */
  undo() {
    const { prev } = this.#cursor;
    if (prev === null || prev.value === null) return null;
    this.#cursor = prev;
    return this.#cursor.value;
  }
  /**
   * 履歴を1つ進める
   */
  redo() {
    const { next } = this.#cursor;
    if (next === null || next.value === null) return null;
    this.#cursor = next;
    return this.#cursor.value;
  }
};

// src/layered-canvas.ts
var g_layer_container = null;
var g_width;
var g_height;
var g_dot_size;
var g_lower;
var g_upper;
var g_serial_number = 0;
var g_layers = [];
var Config = class {
  #value;
  #reactive;
  constructor(defaultValue, reactive) {
    this.#value = defaultValue;
    this.#reactive = reactive ?? null;
  }
  get value() {
    return this.#value;
  }
  set value(next) {
    this.#value = next;
    this.#reactive?.();
  }
};
var color = new Config("#222222");
var brushSize = new Config(2);
var penSize = new Config(16);
var eraserSize = new Config(32);
var opacity = new Config(100);
var softness = new Config(0);
var toTransparent = (css) => {
  const hex = css.trim();
  if (hex.startsWith("#")) {
    const body = hex.slice(1);
    const expand = (s) => Number.parseInt(s.repeat(2 / s.length), 16);
    if (body.length === 3 || body.length === 4) {
      const [r, g, b] = [...body.slice(0, 3)].map((c) => expand(c));
      return `rgba(${r}, ${g}, ${b}, 0)`;
    }
    if (body.length === 6 || body.length === 8) {
      const [r, g, b] = [0, 2, 4].map(
        (i) => Number.parseInt(body.slice(i, i + 2), 16)
      );
      return `rgba(${r}, ${g}, ${b}, 0)`;
    }
  }
  const m = hex.match(/^rgba?\(([^)]+)\)$/i);
  if (m) {
    const [r, g, b] = m[1].split(",").map((v) => Number.parseFloat(v));
    return `rgba(${r}, ${g}, ${b}, 0)`;
  }
  return "rgba(0, 0, 0, 0)";
};
var flipped = new Config(false, () => {
  if (g_layer_container)
    g_layer_container.style.transform = `scaleX(${flipped.value ? -1 : 1})`;
});
var getDotSize = () => g_dot_size;
var setDotSize = (dotPenScale = 1, maxDotCount = 64, canvasLength = g_height) => {
  g_dot_size = Math.max(
    1,
    Math.floor(Math.floor(canvasLength / maxDotCount) * dotPenScale)
  );
  resetTranslation();
};
var accDx = 0;
var accDy = 0;
var snappedX = 0;
var snappedY = 0;
var offsetX = 0;
var offsetY = 0;
var translating = null;
var resetTranslation = () => {
  accDx = 0;
  accDy = 0;
  snappedX = 0;
  snappedY = 0;
  offsetX = 0;
  offsetY = 0;
  translating = null;
  resetSelectionMoveByDot();
  resetSelectionRotateByDot();
};
var selMoveAccDx = 0;
var selMoveAccDy = 0;
var selMoveSnappedDx = 0;
var selMoveSnappedDy = 0;
var resetSelectionMoveByDot = () => {
  selMoveAccDx = 0;
  selMoveAccDy = 0;
  selMoveSnappedDx = 0;
  selMoveSnappedDy = 0;
};
var selRotateAcc = 0;
var selRotateSnapped = 0;
var resetSelectionRotateByDot = () => {
  selRotateAcc = 0;
  selRotateSnapped = 0;
};
var g_sel_layer = null;
var g_sel_rect = null;
var g_sel_floating = null;
var g_sel_base = null;
var g_sel_angle = 0;
var g_sel_pixelated = false;
var g_sel_mask = null;
var g_sel_points = null;
var g_sel_origin = null;
var clearSelection = () => {
  g_sel_layer = null;
  g_sel_rect = null;
  g_sel_floating = null;
  g_sel_base = null;
  g_sel_angle = 0;
  g_sel_pixelated = false;
  g_sel_mask = null;
  g_sel_points = null;
  g_sel_origin = null;
  resetSelectionMoveByDot();
  resetSelectionRotateByDot();
  if (g_upper) g_upper.ctx.clearRect(0, 0, g_width, g_height);
};
var drawMarquee = () => {
  const ctx = g_upper.ctx;
  ctx.clearRect(0, 0, g_width, g_height);
  if (!g_sel_rect) return;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  if (g_sel_points && g_sel_origin) {
    const { x, y, w, h } = g_sel_rect;
    const { x: ox, y: oy, w: ow, h: oh } = g_sel_origin;
    const scaleX = ow > 0 ? w / ow : 1;
    const scaleY = oh > 0 ? h / oh : 1;
    const cx = x + w / 2;
    const cy = y + h / 2;
    const ocx = ox + ow / 2;
    const ocy = oy + oh / 2;
    const rad = g_sel_angle * Math.PI / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    g_sel_points.forEach(([px, py], i) => {
      const rx = (px - ocx) * scaleX;
      const ry = (py - ocy) * scaleY;
      const tx = cx + rx * cos - ry * sin;
      const ty = cy + rx * sin + ry * cos;
      if (i === 0) ctx.moveTo(tx, ty);
      else ctx.lineTo(tx, ty);
    });
    ctx.closePath();
  } else {
    const { x, y, w, h } = g_sel_rect;
    ctx.rect(x + 0.5, y + 0.5, w - 1, h - 1);
  }
  ctx.strokeStyle = "#ffffff";
  ctx.stroke();
  ctx.strokeStyle = "#000000";
  ctx.lineDashOffset = 4;
  ctx.stroke();
  ctx.restore();
};
var getLayers = () => g_layers.filter((v) => v !== null);
var insertAfter = (sp1, sp2) => g_layer_container?.insertBefore(sp1, sp2.nextSibling);
var setLayers = (layers) => {
  for (const layer of g_layers) {
    layer?.canvas.remove();
  }
  g_layers = layers;
  refresh();
  let el = g_lower.canvas;
  for (const layer of g_layers) {
    if (layer) {
      insertAfter(layer.canvas, el);
      el = layer.canvas;
    }
  }
};
var lowerLayer = new Config(null);
var upperLayer = new Config(null);
var init = (mountTarget, width = 640, height = 360) => {
  const layerContainer = document.createElement("div");
  mountTarget.innerHTML = "";
  mountTarget.append(layerContainer);
  g_layer_container = layerContainer;
  g_width = Math.floor(width);
  g_height = Math.floor(height);
  layerContainer.innerHTML = "";
  layerContainer.style.position = "relative";
  layerContainer.style.zIndex = "0";
  layerContainer.style.display = "inline-block";
  layerContainer.style.width = `${width}px`;
  layerContainer.style.height = `${height}px`;
  if (flipped.value) layerContainer.style.transform = "scaleX(-1)";
  g_serial_number = 0;
  g_sel_layer = null;
  g_sel_rect = null;
  g_sel_floating = null;
  g_sel_base = null;
  g_sel_angle = 0;
  g_sel_pixelated = false;
  g_sel_mask = null;
  g_sel_points = null;
  g_sel_origin = null;
  g_lower = new LayeredCanvas("");
  g_upper = new LayeredCanvas("");
  g_upper.canvas.style.zIndex = String(2 ** 16 + 3);
  lowerLayer.value = g_lower;
  upperLayer.value = g_upper;
  g_layers = [];
};
var getXY = (e) => {
  const { clientX, clientY } = e;
  const rect = g_upper.canvas.getBoundingClientRect();
  let x = Math.floor(clientX - rect.left);
  const y = Math.floor(clientY - rect.top);
  if (flipped.value) x = g_width - 1 - x;
  return [x, y, e.buttons];
};
var onClick = (callback) => {
  g_upper.canvas.addEventListener(
    "click",
    (e) => requestAnimationFrame(() => callback(...getXY(e))),
    { passive: true }
  );
  g_upper.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  g_upper.canvas.addEventListener("auxclick", (e) => {
    e.preventDefault();
    requestAnimationFrame(() => callback(...getXY(e)));
  });
};
var onDraw = (callback) => {
  g_upper.canvas.addEventListener(
    "pointerdown",
    (e) => {
      resetTranslation();
      g_upper.canvas.setPointerCapture(e.pointerId);
      drawing = true;
      requestAnimationFrame(() => callback(...getXY(e)));
    },
    { passive: true }
  );
  g_upper.canvas.addEventListener(
    "pointermove",
    (e) => {
      if (drawing) {
        for (const ev of e.getCoalescedEvents?.() ?? []) {
          requestAnimationFrame(() => callback(...getXY(ev)));
        }
        requestAnimationFrame(() => callback(...getXY(e)));
      }
    },
    { passive: true }
  );
  g_upper.canvas.addEventListener("touchstart", (e) => e.preventDefault());
  g_upper.canvas.addEventListener("touchmove", (e) => e.preventDefault());
};
var drawing = false;
var onDrawn = (callback) => {
  const finish = (e) => {
    if (g_upper.canvas.hasPointerCapture(e.pointerId))
      g_upper.canvas.releasePointerCapture(e.pointerId);
    drawing = false;
    requestAnimationFrame(() => callback(...getXY(e)));
  };
  g_upper.canvas.addEventListener("pointerup", finish, { passive: true });
  g_upper.canvas.addEventListener("pointercancel", finish, { passive: true });
};
var LayeredCanvas = class {
  canvas;
  ctx;
  /**
   * レイヤー名
   */
  name;
  /**
   * 内部レイヤーリストの添え字
   */
  index;
  /**
   * レイヤーの描画履歴
   */
  history = new LinkedList();
  /**
   * 差分検出用ハッシュ
   */
  hash = 0;
  /**
   * レイヤーの可視性
   */
  #visible = true;
  /**
   * レイヤーの不透明度[%]
   */
  #opacity = 100;
  /**
   * レイヤーロック
   */
  locked = false;
  /**
   * 透明ロック
   *
   * 既に色が乗っている画素にしか描けなくなる。
   * ベタ塗りしてからロックすれば、影を塗ってもシルエットの外へはみ出さない
   */
  alphaLocked = false;
  /**
   * ストローク中の一時キャンバス
   *
   * ひと筆ぶんをここへ溜めて、離した瞬間に不透明度を掛けて1回だけ合成する。
   * 筆が重なった所だけ濃くなる事故を防ぐため
   */
  #stroke = null;
  /**
   * バケツの塗りを広げて見せている最中の演出
   *
   * レイヤー本体（と履歴）はもう塗り終わっていて、上にかぶせた板が見た目だけを遅らせている
   */
  #reveal = null;
  /**
   * 使用済みレイヤー
   */
  used = false;
  /**
   * レイヤーの一意なid
   */
  uuid;
  constructor(name = "", uuid = "") {
    this.name = name;
    this.uuid = uuid || crypto.randomUUID();
    const canvas = document.createElement("canvas");
    g_layer_container?.append(canvas);
    canvas.width = g_width;
    canvas.height = g_height;
    canvas.style.position = "absolute";
    canvas.style.zIndex = String(++g_serial_number);
    canvas.style.left = "0";
    canvas.style.top = "0";
    canvas.style.touchAction = "none";
    this.canvas = canvas;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Failed to get 2D rendering context");
    this.ctx = ctx;
    g_layers.push(this);
    this.index = g_layers.length - 1;
    this.trace();
  }
  /**
   * ストレージなどに一時保存可能なレイヤー情報
   */
  get meta() {
    const { name, index, hash, visible, opacity: opacity2, locked, used, uuid } = this;
    const alphaLocked = this.alphaLocked;
    return {
      name,
      index,
      hash,
      visible,
      opacity: opacity2,
      locked,
      alphaLocked,
      used,
      uuid
    };
  }
  /**
   * ストレージなどに一時保存可能なレイヤー情報
   */
  set meta(meta) {
    this.name = meta.name;
    this.index = meta.index;
    this.hash = meta.hash;
    this.visible = meta.visible;
    this.opacity = meta.opacity;
    this.locked = meta.locked;
    this.alphaLocked = meta.alphaLocked ?? false;
    this.used = meta.used;
    this.uuid = meta.uuid;
  }
  /**
   * レイヤーの削除
   */
  delete() {
    this.finishReveal();
    this.deselect();
    g_layers[this.index] = null;
    this.canvas.remove();
  }
  /**
   * 1つ背面のレイヤー
   */
  get below() {
    const layer = g_layers.slice(0, this.index).findLast((v) => v);
    return layer ? layer : null;
  }
  /**
   * 1つ前面のレイヤー
   */
  get above() {
    const layer = g_layers.slice(this.index + 1).find((v) => v);
    return layer ? layer : null;
  }
  /**
   * レイヤーの入れ替え
   */
  swap(to) {
    this.finishReveal();
    const from = this.index;
    if (to === from) return;
    const that = g_layers[to];
    if (!that) return;
    [g_layers[from], g_layers[to]] = [g_layers[to], g_layers[from]];
    [this.index, that.index] = [that.index, this.index];
    [this.canvas.style.zIndex, that.canvas.style.zIndex] = [
      that.canvas.style.zIndex,
      this.canvas.style.zIndex
    ];
  }
  /**
   * レイヤーの可視性
   */
  get visible() {
    return this.#visible;
  }
  /**
   * レイヤーの可視性
   */
  set visible(visible) {
    this.finishReveal();
    this.#visible = visible;
    this.canvas.style.visibility = this.#visible ? "visible" : "hidden";
  }
  /**
   * 編集可能 = ロック解除 & 表示中
   */
  get editable() {
    return !this.locked && this.#visible;
  }
  /**
   * レイヤーの不透明度[%] 0-100
   */
  get opacity() {
    return this.#opacity;
  }
  /**
   * レイヤーの不透明度[%] 0-100
   */
  set opacity(opacity2) {
    this.finishReveal();
    this.#opacity = opacity2;
    this.canvas.style.opacity = `${opacity2}%`;
  }
  /**
   * レイヤーのUint8ClampedArray
   */
  get data() {
    return this.ctx.getImageData(0, 0, g_width, g_height).data;
  }
  /**
   * レイヤーのUint8ClampedArray
   */
  set data(data) {
    this.finishReveal();
    if (g_sel_layer === this && g_sel_floating) clearSelection();
    const imageData = this.ctx.createImageData(g_width, g_height);
    imageData.data.set(data);
    this.ctx.putImageData(imageData, 0, 0);
  }
  /**
   * 差分検出
   */
  modified() {
    const hash = calcHash(this.data);
    if (this.hash !== hash) {
      this.hash = hash;
      this.used = true;
      return true;
    }
    return false;
  }
  /**
   * レイヤーの描画履歴の保存
   */
  trace() {
    this.history.add(this.data);
  }
  /**
   * レイヤーの描画履歴を1つ戻す
   */
  undo() {
    this.finishReveal();
    if (!this.editable) return;
    const data = this.history.undo();
    if (!data) return;
    this.data = data;
  }
  /**
   * レイヤーの描画履歴を1つ進める
   */
  redo() {
    this.finishReveal();
    if (!this.editable) return;
    const data = this.history.redo();
    if (!data) return;
    this.data = data;
  }
  /**
   * 全消し
   */
  clear() {
    this.finishReveal();
    if (!this.editable) return;
    this.ctx.clearRect(0, 0, g_width, g_height);
  }
  /**
   * 塗りつぶし
   */
  fill(color2) {
    if (!this.editable) return;
    this.ctx.fillStyle = color2;
    this.ctx.fillRect(0, 0, g_width, g_height);
  }
  /**
   * 貼り付け
   *
   * 貼り付け直後は選択状態になり、そのまま移動・拡縮・削除できるんやで
   */
  paste(image) {
    if (!this.editable) return;
    clearSelection();
    const { width, height } = image;
    const ratio = Math.min(1, Math.min(g_width / width, g_height / height));
    const w = width * ratio | 0;
    const h = height * ratio | 0;
    let offsetX2 = g_width - w >> 1;
    let offsetY2 = g_height - h >> 1;
    if (g_dot_size && g_dot_size > 1) {
      offsetX2 = Math.floor(offsetX2 / g_dot_size) * g_dot_size;
      offsetY2 = Math.floor(offsetY2 / g_dot_size) * g_dot_size;
    }
    const base = this.ctx.getImageData(0, 0, g_width, g_height);
    this.ctx.save();
    if (g_dot_size && g_dot_size > 1) {
      this.ctx.imageSmoothingEnabled = false;
    }
    this.ctx.drawImage(image, offsetX2, offsetY2, w, h);
    this.ctx.restore();
    const floating = document.createElement("canvas");
    floating.width = width;
    floating.height = height;
    const ctx = floating.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(image, 0, 0, width, height);
    g_sel_layer = this;
    g_sel_rect = { x: offsetX2, y: offsetY2, w, h };
    g_sel_floating = floating;
    g_sel_base = base;
    if (g_dot_size && g_dot_size > 1) {
      g_sel_pixelated = true;
    }
    drawMarquee();
  }
  /**
   * 範囲選択
   *
   * 幅・高さが負の場合は正規化し、キャンバス外は切り詰める
   * 既存の選択範囲は解除される
   */
  select(x, y, w, h) {
    if (!this.editable) return;
    clearSelection();
    let left = x;
    let top = y;
    if (w < 0) {
      left += w;
      w = -w;
    }
    if (h < 0) {
      top += h;
      h = -h;
    }
    const x1 = Math.max(0, Math.floor(left));
    const y1 = Math.max(0, Math.floor(top));
    const x2 = Math.min(g_width, Math.ceil(left + w));
    const y2 = Math.min(g_height, Math.ceil(top + h));
    if (x2 - x1 < 1 || y2 - y1 < 1) return;
    g_sel_layer = this;
    g_sel_rect = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
    drawMarquee();
  }
  /**
   * ドット基準の範囲選択
   *
   * 始点・終点を1ドット単位のグリッド線にスナップしてから選択する
   * フラクショナルな位置で切れないので、ドット絵編集で綺麗に選択できるんやで
   */
  selectByDot(x, y, w, h) {
    if (!this.editable) return;
    const size = g_dot_size;
    const snap = (v) => Math.round(v / size) * size;
    const sx = snap(x);
    const sy = snap(y);
    const ex = snap(x + w);
    const ey = snap(y + h);
    this.select(sx, sy, ex - sx, ey - sy);
    if (g_sel_layer === this) g_sel_pixelated = true;
  }
  /**
   * 自由形状（フリーハンド）の範囲選択
   *
   * 頂点列で囲まれた領域を選択する。頂点は自動的に閉じられる（始点と終点を繋ぐ）
   * 内部的にはバウンディングボックスと同サイズのマスクを作り、以後の移動・拡縮・回転・削除・コピーは
   * すべてこのマスクの形状に沿って行われる
   *
   * @param points 選択したい領域を囲む頂点列（キャンバス座標）。3点未満は無視される
   */
  selectFreehand(points) {
    if (!this.editable) return;
    if (points.length < 3) return;
    clearSelection();
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [px, py] of points) {
      minX = Math.min(minX, px);
      minY = Math.min(minY, py);
      maxX = Math.max(maxX, px);
      maxY = Math.max(maxY, py);
    }
    const x1 = Math.max(0, Math.floor(minX));
    const y1 = Math.max(0, Math.floor(minY));
    const x2 = Math.min(g_width, Math.ceil(maxX));
    const y2 = Math.min(g_height, Math.ceil(maxY));
    if (x2 - x1 < 1 || y2 - y1 < 1) return;
    const w = x2 - x1;
    const h = y2 - y1;
    const mask = document.createElement("canvas");
    mask.width = w;
    mask.height = h;
    const mctx = mask.getContext("2d");
    if (!mctx) return;
    mctx.fillStyle = "#fff";
    mctx.beginPath();
    mctx.moveTo(points[0][0] - x1, points[0][1] - y1);
    for (const [px, py] of points.slice(1)) mctx.lineTo(px - x1, py - y1);
    mctx.closePath();
    mctx.fill();
    g_sel_layer = this;
    g_sel_rect = { x: x1, y: y1, w, h };
    g_sel_mask = mask;
    g_sel_points = points.map(([px, py]) => [px, py]);
    g_sel_origin = { x: x1, y: y1, w, h };
    drawMarquee();
  }
  /**
   * ドット基準の自由形状選択
   *
   * 各頂点を1ドット単位のグリッド線にスナップしてからselectFreehand()を呼ぶ
   * フラクショナルな位置で輪郭が切れないので、ドット絵編集で綺麗に選択できる
   * 隣接する頂点同士を単純にスナップして繋ぐと斜め45度の辺ができてしまうため、
   * 各辺の間に直角の角を挟んで階段状（水平・垂直のみ）の輪郭になるよう補正する
   * 始点と終点を結ぶ閉じる辺にも同様の補正を行う
   */
  selectFreehandByDot(points) {
    if (!this.editable) return;
    if (points.length < 3) return;
    const size = g_dot_size;
    const snap = (v) => Math.round(v / size) * size;
    const rightAngleCorner = (from, fromRaw, to, toRaw) => {
      if (from[0] === to[0] || from[1] === to[1]) return null;
      const dx = toRaw[0] - fromRaw[0];
      const dy = toRaw[1] - fromRaw[1];
      return Math.abs(dx) >= Math.abs(dy) ? [to[0], from[1]] : [from[0], to[1]];
    };
    const snappedPoints = [];
    let prevRaw = null;
    let prevSnapped = null;
    for (const [px, py] of points) {
      const snapped = [snap(px), snap(py)];
      if (prevSnapped && prevRaw) {
        const corner = rightAngleCorner(prevSnapped, prevRaw, snapped, [
          px,
          py
        ]);
        if (corner) snappedPoints.push(corner);
      }
      if (!prevSnapped || snapped[0] !== prevSnapped[0] || snapped[1] !== prevSnapped[1]) {
        snappedPoints.push(snapped);
      }
      prevRaw = [px, py];
      prevSnapped = snapped;
    }
    if (snappedPoints.length >= 2) {
      const first = snappedPoints[0];
      const last = snappedPoints[snappedPoints.length - 1];
      const corner = rightAngleCorner(
        last,
        points[points.length - 1],
        first,
        points[0]
      );
      if (corner) snappedPoints.push(corner);
    }
    this.selectFreehand(snappedPoints);
    if (g_sel_layer === this) g_sel_pixelated = true;
  }
  /**
   * このレイヤーの選択範囲
   *
   * 他のレイヤーが選択中の場合や未選択の場合はnull
   */
  get selection() {
    return g_sel_layer === this && g_sel_rect ? { ...g_sel_rect } : null;
  }
  /**
   * 選択範囲の解除
   */
  deselect() {
    if (g_sel_layer !== this) return;
    clearSelection();
  }
  /**
   * 選択範囲の画素をレイヤーから浮かせる
   *
   * 最初の移動・拡縮・回転の時に1回だけ実行される
   * 自由形状選択（g_sel_mask）の場合は、マスクの形状に沿ってのみ浮かせる・消す
   */
  #lift() {
    if (g_sel_floating || !g_sel_rect) return;
    const { x, y, w, h } = g_sel_rect;
    const floating = document.createElement("canvas");
    floating.width = w;
    floating.height = h;
    const ctx = floating.getContext("2d");
    if (!ctx) throw new Error("Failed to get 2D rendering context");
    ctx.drawImage(this.canvas, x, y, w, h, 0, 0, w, h);
    if (g_sel_mask) {
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(g_sel_mask, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    }
    if (g_sel_mask) {
      this.ctx.save();
      this.ctx.globalCompositeOperation = "destination-out";
      this.ctx.drawImage(g_sel_mask, x, y);
      this.ctx.restore();
    } else {
      this.ctx.clearRect(x, y, w, h);
    }
    g_sel_base = this.ctx.getImageData(0, 0, g_width, g_height);
    g_sel_floating = floating;
  }
  /**
   * 浮かせた画素をレイヤーに反映する
   *
   * 常にg_sel_floating（原本）から描き直すため、移動・拡縮・回転を繰り返しても画質は劣化しない
   * g_sel_pixelated中は補間を無効化し、ニアレストネイバーでドット感を保ったまま描画する
   */
  #renderFloating() {
    if (!g_sel_rect || !g_sel_base || !g_sel_floating) return;
    const { x, y, w, h } = g_sel_rect;
    this.ctx.clearRect(0, 0, g_width, g_height);
    this.ctx.putImageData(g_sel_base, 0, 0);
    const cx = x + w / 2;
    const cy = y + h / 2;
    this.ctx.save();
    this.ctx.imageSmoothingEnabled = !g_sel_pixelated;
    this.ctx.translate(cx, cy);
    this.ctx.rotate(g_sel_angle * Math.PI / 180);
    this.ctx.drawImage(g_sel_floating, -w / 2, -h / 2, w, h);
    this.ctx.restore();
  }
  /**
   * 選択範囲の移動
   *
   * @param dx x差分
   * @param dy y差分
   */
  moveSelection(dx, dy) {
    if (!this.editable || g_sel_layer !== this || !g_sel_rect) return;
    this.#lift();
    g_sel_rect.x += dx;
    g_sel_rect.y += dy;
    this.#renderFloating();
    drawMarquee();
  }
  /**
   * ドット基準で選択範囲を移動
   *
   * translateByDot()と同様に、呼び出しをまたいで移動量を累積し
   * 1ドット分のグリッド線を跨いだ時だけ実際に移動させる
   * ドラッグ開始時やresetTranslation()呼び出し時に累積はリセットされる
   * 以降このレイヤーの選択範囲はニアレストネイバーで描画され、ドット感を保つ
   *
   * @param dx x差分
   * @param dy y差分
   */
  moveSelectionByDot(dx, dy) {
    if (!this.editable || g_sel_layer !== this || !g_sel_rect) return;
    g_sel_pixelated = true;
    const size = g_dot_size;
    selMoveAccDx += dx;
    selMoveAccDy += dy;
    const newSnappedDx = Math.round(selMoveAccDx / size) * size;
    const newSnappedDy = Math.round(selMoveAccDy / size) * size;
    const deltaDx = newSnappedDx - selMoveSnappedDx;
    const deltaDy = newSnappedDy - selMoveSnappedDy;
    if (deltaDx === 0 && deltaDy === 0) return;
    this.moveSelection(deltaDx, deltaDy);
    selMoveSnappedDx = newSnappedDx;
    selMoveSnappedDy = newSnappedDy;
  }
  /**
   * 選択範囲の拡縮
   *
   * 左上を基準に選択範囲を指定サイズに変形する
   * 拡縮は常に最初に浮かせた画像から行われるため、繰り返しても画質は劣化しない
   */
  resizeSelection(w, h) {
    if (!this.editable || g_sel_layer !== this || !g_sel_rect) return;
    if (w < 1 || h < 1) return;
    this.#lift();
    g_sel_rect.w = Math.floor(w);
    g_sel_rect.h = Math.floor(h);
    this.#renderFloating();
    drawMarquee();
  }
  /**
   * ドット基準で選択範囲を拡縮
   *
   * 幅・高さを1ドット単位にスナップしてからresizeSelection()を呼ぶ
   * 最低でも1ドット分のサイズは確保される
   * 以降このレイヤーの選択範囲はニアレストネイバーで描画され、ドット感を保つ
   */
  resizeSelectionByDot(w, h) {
    if (!this.editable || g_sel_layer !== this || !g_sel_rect) return;
    g_sel_pixelated = true;
    const size = g_dot_size;
    const sw = Math.max(size, Math.round(w / size) * size);
    const sh = Math.max(size, Math.round(h / size) * size);
    this.resizeSelection(sw, sh);
  }
  /**
   * 選択範囲の回転
   *
   * 選択範囲の中心を軸に、常に最初に浮かせた画像（原本）を基準として回転する
   * 拡縮と同様に繰り返し呼んでも画質は劣化しない
   * 選択範囲のw,h（バウンディングボックス）自体は変化しない
   *
   * @param deltaAngle 加算する回転角度[度]
   */
  rotateSelection(deltaAngle) {
    if (!this.editable || g_sel_layer !== this || !g_sel_rect) return;
    this.#lift();
    g_sel_angle = (g_sel_angle + deltaAngle) % 360;
    this.#renderFloating();
    drawMarquee();
  }
  /**
   * ドット基準で選択範囲を回転
   *
   * moveSelectionByDot()と同様に回転量を累積し、90度のグリッド線を跨いだ時だけ実際に回転させる
   * 90度刻み固定（0/90/180/270度）。中途半端な角度で回転するとドットがグリッドからずれてしまうため
   * 描画はニアレストネイバー（補間なし）になり、90度刻みなら画素がずれずクッキリ保たれる
   * #renderFloating()は常にg_sel_floating（原本）から再計算するため、繰り返し回転しても劣化しない
   * ドラッグ開始時やresetTranslation()呼び出し時に累積はリセットされる
   *
   * @param deltaAngle 加算する回転角度[度]
   */
  rotateSelectionByDot(deltaAngle) {
    if (!this.editable || g_sel_layer !== this || !g_sel_rect) return;
    const step = 90;
    g_sel_pixelated = true;
    selRotateAcc += deltaAngle;
    const newSnapped = Math.round(selRotateAcc / step) * step;
    const delta = newSnapped - selRotateSnapped;
    if (delta === 0) return;
    this.rotateSelection(delta);
    selRotateSnapped = newSnapped;
  }
  /**
   * 選択範囲の削除
   *
   * 選択範囲内の画素を消す。選択枠自体は残る
   * 自由形状選択の場合は、マスクの形状に沿った部分だけが消える
   */
  deleteSelection() {
    if (!this.editable || g_sel_layer !== this || !g_sel_rect) return;
    if (g_sel_floating && g_sel_base) {
      this.ctx.clearRect(0, 0, g_width, g_height);
      this.ctx.putImageData(g_sel_base, 0, 0);
      g_sel_floating = null;
      g_sel_base = null;
    } else {
      const { x, y, w, h } = g_sel_rect;
      if (g_sel_mask) {
        this.ctx.save();
        this.ctx.globalCompositeOperation = "destination-out";
        this.ctx.drawImage(g_sel_mask, x, y);
        this.ctx.restore();
      } else {
        this.ctx.clearRect(x, y, w, h);
      }
    }
  }
  /**
   * 選択範囲の複製
   *
   * paste()にそのまま渡せるcanvasを返す。レイヤーは変更されない
   * 自由形状選択の場合は、マスクの形状に沿った部分だけが複製される（マスク外は透明）
   */
  copySelection() {
    if (g_sel_layer !== this || !g_sel_rect) return null;
    const { x, y, w, h } = g_sel_rect;
    const copy = document.createElement("canvas");
    copy.width = w;
    copy.height = h;
    const ctx = copy.getContext("2d");
    if (!ctx) return null;
    if (g_sel_floating) {
      ctx.imageSmoothingEnabled = !g_sel_pixelated;
      if (g_sel_angle !== 0) {
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(g_sel_angle * Math.PI / 180);
        ctx.drawImage(g_sel_floating, -w / 2, -h / 2, w, h);
        ctx.restore();
      } else {
        ctx.drawImage(g_sel_floating, 0, 0, w, h);
      }
    } else {
      ctx.drawImage(this.canvas, x, y, w, h, 0, 0, w, h);
      if (g_sel_mask) {
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(g_sel_mask, 0, 0);
        ctx.globalCompositeOperation = "source-over";
      }
    }
    return copy;
  }
  /**
   * ドット基準で平行移動
   *
   * @param dx x差分
   * @param dy y差分
   */
  translateByDot(dx, dy) {
    if (!this.editable) return;
    const size = g_dot_size;
    accDx += dx;
    accDy += dy;
    const newSnappedX = Math.round(accDx / size) * size;
    const newSnappedY = Math.round(accDy / size) * size;
    if (newSnappedX !== snappedX || newSnappedY !== snappedY) {
      if (!translating)
        translating = this.ctx.getImageData(0, 0, g_width, g_height);
      this.clear();
      this.ctx.putImageData(translating, newSnappedX, newSnappedY);
      snappedX = newSnappedX;
      snappedY = newSnappedY;
    }
  }
  /**
   * 平行移動
   *
   * @param dx x差分
   * @param dy y差分
   */
  translate(dx, dy) {
    if (!this.editable) return;
    if (!translating)
      translating = this.ctx.getImageData(0, 0, g_width, g_height);
    offsetX += dx;
    offsetY += dy;
    this.clear();
    this.ctx.putImageData(
      translating,
      Math.floor(offsetX),
      Math.floor(offsetY)
    );
  }
  /**
   * ドット基準の消しゴム
   */
  eraseByDot(x, y) {
    if (!this.editable) return;
    const size = g_dot_size;
    const _x = Math.floor(x / size) * size;
    const _y = Math.floor(y / size) * size;
    const stroke = this.#stroke;
    if (stroke?.mode === "erase") {
      stroke.ctx.fillStyle = "#ffffff";
      stroke.ctx.fillRect(_x, _y, size, size);
      this.#scheduleStrokePaint(_x, _y, _x + size, _y + size);
      return;
    }
    stroke?.base.getContext("2d")?.clearRect(_x, _y, size, size);
    this.ctx.clearRect(_x, _y, size, size);
  }
  /**
   * ドット基準のペン
   */
  drawByDot(x, y) {
    if (!this.editable) return;
    const ctx = this.#brushCtx;
    ctx.save();
    this.#applyDirectMode(ctx, false);
    ctx.fillStyle = color.value;
    const size = g_dot_size;
    const _x = Math.floor(x / size) * size;
    const _y = Math.floor(y / size) * size;
    ctx.fillRect(_x, _y, size, size);
    ctx.restore();
    this.#scheduleStrokePaint(_x, _y, _x + size, _y + size);
  }
  /**
   * ひと筆の開始
   *
   * 呼ばなくても描けるが、呼んだ場合だけ
   * 「不透明度はストローク全体に1回だけ掛かる」「柔らかいブラシの重なりが濃くならない」
   * という塗りらしい挙動になる。pointerdownで呼ぶこと
   */
  beginStroke(mode = "draw") {
    this.finishReveal();
    if (!this.editable) return;
    if (this.#stroke) this.endStroke();
    const canvas = document.createElement("canvas");
    canvas.width = this.canvas.width;
    canvas.height = this.canvas.height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const base = document.createElement("canvas");
    base.width = this.canvas.width;
    base.height = this.canvas.height;
    const baseCtx = base.getContext("2d");
    if (!baseCtx) return;
    baseCtx.drawImage(this.canvas, 0, 0);
    this.#stroke = { canvas, ctx, mode, base, dirty: null, raf: null };
  }
  /**
   * ひと筆の終了。溜めた内容を不透明度と透明ロックを効かせて1回だけ合成する
   *
   * pointerupで呼ぶこと。trace()より前に呼ぶ
   */
  endStroke() {
    const stroke = this.#stroke;
    this.#stroke = null;
    if (!stroke) return;
    if (stroke.raf !== null) cancelAnimationFrame(stroke.raf);
    this.#composeStroke(stroke);
  }
  /**
   * ひと筆を始めた時点のレイヤーへ戻してから、溜めた筆を重ねる
   *
   * 不透明度と透明ロックはここで1回だけ効く。矩形を渡すとその範囲だけやり直す
   * （範囲外は溜めた筆が変わっていないので、合成し直しても同じ絵になる）
   */
  #composeStroke(stroke, rect) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const x = rect ? Math.max(0, Math.floor(rect.minX)) : 0;
    const y = rect ? Math.max(0, Math.floor(rect.minY)) : 0;
    const right = rect ? Math.min(w, Math.ceil(rect.maxX)) : w;
    const bottom = rect ? Math.min(h, Math.ceil(rect.maxY)) : h;
    const rw = right - x;
    const rh = bottom - y;
    if (rw <= 0 || rh <= 0) return;
    this.ctx.save();
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = "source-over";
    this.ctx.clearRect(x, y, rw, rh);
    this.ctx.drawImage(stroke.base, x, y, rw, rh, x, y, rw, rh);
    this.ctx.restore();
    const alpha = Math.min(100, Math.max(0, opacity.value)) / 100;
    if (alpha === 0) return;
    this.ctx.save();
    this.ctx.globalAlpha = alpha;
    this.ctx.globalCompositeOperation = stroke.mode === "erase" ? "destination-out" : this.alphaLocked ? "source-atop" : "source-over";
    this.ctx.drawImage(stroke.canvas, x, y, rw, rh, x, y, rw, rh);
    this.ctx.restore();
  }
  /**
   * 描いている途中の見た目を更新する
   *
   * ひと筆は一時キャンバスへ溜めるので、こうして下書きを映さないと
   * 指を離すまで画面に何も出てこない
   */
  #paintStroke() {
    const stroke = this.#stroke;
    if (!stroke) return;
    if (stroke.raf !== null) {
      cancelAnimationFrame(stroke.raf);
      stroke.raf = null;
    }
    const dirty = stroke.dirty;
    stroke.dirty = null;
    if (!dirty) return;
    this.#composeStroke(stroke, dirty);
  }
  /**
   * 筆が落ちた範囲を覚えて、見た目の更新を次のフレームまで待つ
   *
   * 筆はpointermove1回につき何十回も落ちるので、都度貼り直すと重い
   */
  #scheduleStrokePaint(minX, minY, maxX, maxY) {
    const stroke = this.#stroke;
    if (!stroke) return;
    const dirty = stroke.dirty;
    stroke.dirty = dirty ? {
      minX: Math.min(dirty.minX, minX),
      minY: Math.min(dirty.minY, minY),
      maxX: Math.max(dirty.maxX, maxX),
      maxY: Math.max(dirty.maxY, maxY)
    } : { minX, minY, maxX, maxY };
    if (stroke.raf !== null) return;
    stroke.raf = requestAnimationFrame(() => {
      stroke.raf = null;
      if (this.#stroke === stroke) this.#paintStroke();
    });
  }
  /**
   * バケツの塗りを、塗り始めの点から波のように広げて見せる
   *
   * 見た目だけの演出。呼ぶ前にレイヤーへ塗り終えた絵を入れて`trace()`しておくこと
   * （履歴には塗り終えた絵が1回だけ残る）。演出中もレイヤー本体と`data`・`render()`は
   * 塗り終えた絵なので、保存や書き出しが途中の絵を拾うことはない。
   * 線の隙間から外へ漏れたとき、どこから漏れたかを目で追えるようにするためのもの
   *
   * @param before 塗る前のレイヤー内容
   * @param mask `floodFillMask`が返した範囲
   */
  revealFill(before, mask, startX, startY, options = {}) {
    this.finishReveal();
    if (!this.#visible) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    const { order, levels } = fillRevealOrder(
      mask,
      w,
      h,
      startX,
      startY,
      options.core
    );
    const steps = levels.length - 1;
    const speed = Math.max(0.01, options.speed ?? 1);
    const duration = Math.min(options.maxDuration ?? 700, steps / speed);
    if (order.length === 0 || duration < 34) return;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const image = ctx.createImageData(w, h);
    image.data.set(before);
    ctx.putImageData(image, 0, 0);
    canvas.style.cssText = this.canvas.style.cssText;
    canvas.style.pointerEvents = "none";
    canvas.style.visibility = "visible";
    this.canvas.after(canvas);
    this.canvas.style.visibility = "hidden";
    const reveal = {
      canvas,
      ctx,
      image,
      after: this.data,
      order,
      levels,
      shown: 0,
      start: performance.now(),
      duration,
      raf: null,
      timer: null
    };
    this.#reveal = reveal;
    const tick = () => {
      if (this.#reveal !== reveal) return;
      const t = (performance.now() - reveal.start) / reveal.duration;
      if (t >= 1) {
        this.finishReveal();
        return;
      }
      this.#showReveal(reveal, reveal.levels[Math.floor(t * steps)]);
      reveal.raf = requestAnimationFrame(tick);
    };
    reveal.raf = requestAnimationFrame(tick);
    reveal.timer = setTimeout(() => this.finishReveal(), duration + 300);
  }
  /**
   * `order`の`until`番目の手前までを、塗った後の色に変える
   */
  #showReveal(reveal, until) {
    const { order, after, image } = reveal;
    const w = image.width;
    const data = image.data;
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = -1;
    let maxY = -1;
    for (let k = reveal.shown; k < until; k++) {
      const i = order[k];
      const j = i * 4;
      data[j] = after[j];
      data[j + 1] = after[j + 1];
      data[j + 2] = after[j + 2];
      data[j + 3] = after[j + 3];
      const x = i % w;
      const y = (i - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    reveal.shown = Math.max(reveal.shown, until);
    if (maxX < 0) return;
    reveal.ctx.putImageData(
      image,
      0,
      0,
      minX,
      minY,
      maxX - minX + 1,
      maxY - minY + 1
    );
  }
  /**
   * 広げている最中の塗りを、その場で塗り終えた見た目にする
   *
   * 次の操作に入る前に呼ぶ。レイヤーの操作（描く・戻す・表示切替など）は自分で呼ぶので、
   * 外から呼ぶ必要があるのは、レイヤーを経由せずに`canvas`/`ctx`を直接触る時だけ
   */
  finishReveal() {
    const reveal = this.#reveal;
    if (!reveal) return;
    this.#reveal = null;
    if (reveal.raf !== null) cancelAnimationFrame(reveal.raf);
    if (reveal.timer !== null) clearTimeout(reveal.timer);
    reveal.canvas.remove();
    this.canvas.style.visibility = this.#visible ? "visible" : "hidden";
  }
  /**
   * バケツの塗りを広げて見せている最中かどうか
   */
  get revealing() {
    return this.#reveal !== null;
  }
  /**
   * ストローク中かどうか
   */
  get stroking() {
    return this.#stroke !== null;
  }
  /**
   * 実際に筆が落ちる先。ストローク中なら一時キャンバス
   */
  get #brushCtx() {
    return this.#stroke ? this.#stroke.ctx : this.ctx;
  }
  /**
   * ストロークを使っていない時に、その場で不透明度と透明ロックを効かせる
   */
  #applyDirectMode(ctx, erase) {
    if (this.#stroke) return;
    ctx.globalAlpha = Math.min(100, Math.max(0, opacity.value)) / 100;
    ctx.globalCompositeOperation = erase ? "destination-out" : this.alphaLocked ? "source-atop" : "source-over";
  }
  /**
   * ブラシの円を1つ押す（スタンプ）
   */
  #stamp(ctx, x, y, radius, fill) {
    const soft = Math.min(100, Math.max(0, softness.value)) / 100;
    if (soft <= 0) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const inner = radius * (1 - soft);
    const gradient = ctx.createRadialGradient(x, y, inner, x, y, radius);
    gradient.addColorStop(0, fill);
    gradient.addColorStop(1, toTransparent(fill));
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  /**
   * 消しゴム
   */
  erase(x, y) {
    if (!this.editable) return;
    const ctx = this.#brushCtx;
    const radius = eraserSize.value / 2;
    ctx.save();
    if (this.#stroke) {
      this.#stamp(ctx, x, y, radius, "#ffffff");
    } else {
      this.#applyDirectMode(ctx, true);
      this.#stamp(ctx, x, y, radius, "#ffffff");
    }
    ctx.restore();
    this.#scheduleStrokePaint(
      x - radius - 1,
      y - radius - 1,
      x + radius + 1,
      y + radius + 1
    );
  }
  /**
   * ペン
   */
  draw(x, y) {
    if (!this.editable) return;
    const ctx = this.#brushCtx;
    ctx.save();
    this.#applyDirectMode(ctx, false);
    ctx.fillStyle = color.value;
    const size = penSize.value;
    const radius = size >> 1;
    ctx.fillRect(x - radius, y - radius, size, size);
    ctx.restore();
    this.#scheduleStrokePaint(
      x - radius,
      y - radius,
      x - radius + size,
      y - radius + size
    );
  }
  /**
   * ブラシ
   *
   * softnessが0なら従来どおり1本の実線を引く。
   * 0より大きいときは線分に沿って柔らかい円を並べる
   */
  drawLine(fromX, fromY, toX, toY) {
    if (!this.editable) return;
    const ctx = this.#brushCtx;
    const margin = Math.max(0.5, brushSize.value / 2) + 1;
    const bounds = {
      minX: Math.min(fromX, toX) - margin,
      minY: Math.min(fromY, toY) - margin,
      maxX: Math.max(fromX, toX) + margin,
      maxY: Math.max(fromY, toY) + margin
    };
    ctx.save();
    this.#applyDirectMode(ctx, false);
    const soft = Math.min(100, Math.max(0, softness.value)) / 100;
    if (soft <= 0) {
      ctx.strokeStyle = color.value;
      ctx.lineWidth = brushSize.value;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(fromX, fromY);
      ctx.lineTo(toX, toY);
      ctx.stroke();
      ctx.restore();
      this.#scheduleStrokePaint(
        bounds.minX,
        bounds.minY,
        bounds.maxX,
        bounds.maxY
      );
      return;
    }
    const radius = Math.max(0.5, brushSize.value / 2);
    const dx = toX - fromX;
    const dy = toY - fromY;
    const distance = Math.hypot(dx, dy);
    const step = Math.max(0.5, radius * 0.25);
    const count = Math.max(1, Math.ceil(distance / step));
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      this.#stamp(ctx, fromX + dx * t, fromY + dy * t, radius, color.value);
    }
    ctx.restore();
    this.#scheduleStrokePaint(
      bounds.minX,
      bounds.minY,
      bounds.maxX,
      bounds.maxY
    );
  }
};
var render = () => {
  const canvas = document.createElement("canvas");
  canvas.width = g_width;
  canvas.height = g_height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Failed to get 2D rendering context");
  for (const layer of g_layers) {
    if (!layer || !layer.visible) continue;
    ctx.globalAlpha = layer.opacity / 100;
    ctx.drawImage(layer.canvas, 0, 0);
  }
  return canvas;
};
var dropper = (x, y) => {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (!(px >= 0 && py >= 0 && px < g_width && py < g_height)) return null;
  const ctx = render().getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  const [r, g, b, a] = ctx.getImageData(px, py, 1, 1).data;
  return [r, g, b, a];
};
var refresh = () => {
  g_serial_number = 2;
  const layers = getLayers();
  for (const [i, layer] of layers.entries()) {
    layer.index = i;
    layer.canvas.style.zIndex = String(++g_serial_number);
  }
  g_layers = layers;
};
var calcHash = (data) => {
  let hash = 2166136261;
  for (let i = 0; i < data.length; i++) {
    hash ^= data[i];
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
};

// src/lerp.ts
var lerp = (x, y, _x, _y) => {
  const a = _x - x;
  const b = _y - y;
  const len = Math.ceil(Math.max(...[a, b].map(Math.abs))) || 1;
  const _a = a / len;
  const _b = b / len;
  return [...new Array(len).keys()].map(
    (i) => [i * _a + x, i * _b + y].map(Math.round)
  );
};
export {
  Config,
  LayeredCanvas,
  LinkedList,
  brushSize,
  clearSelection,
  color,
  dropper,
  eraserSize,
  fillRevealOrder,
  flipped,
  floodFill,
  floodFillMask,
  getDotSize,
  getLayers,
  getXY,
  growMask,
  init,
  lerp,
  lowerLayer,
  onClick,
  onDraw,
  onDrawn,
  opacity,
  paintMask,
  penSize,
  refresh,
  render,
  setDotSize,
  setLayers,
  softness,
  upperLayer
};

// ═══════════════════════════════════════
// STATE
// ═══════════════════════════════════════
const state = {
  certFiles: [],
  certType: null, // 'pdf' or 'image'
  sigFile: null,
  sigImage: null,
  sigWidth: 200,
  sigHeight: 80,
  sigX: 50,
  sigY: 50,
  opacity: 1.0,
  removeBg: false,
  guideIdx: 0,
  guideCanvas: null, // rendered guide page image
  guideW: 0,
  guideH: 0,
  scaleX: 1,
  scaleY: 1,
  pdfGuide: null,
  currentStep: 1,
  results: [],
  isDragging: false,
  isResizing: false,
  dragStart: null,
  pageApply: "all",
  pdfRenderScale: 1.5,
};

// ═══════════════════════════════════════
// STEP NAVIGATION
// ═══════════════════════════════════════
function goToStep(n) {
  if (n === 2 && state.certFiles.length === 0) {
    toast("Upload sertifikat dulu!", "warn");
    return;
  }
  if (n === 3 && !state.sigImage) {
    toast("Upload tanda tangan dulu!", "warn");
    return;
  }

  for (let i = 1; i <= 4; i++) {
    document.getElementById(`panel-${i}`).classList.remove("active");
    const s = document.getElementById(`step-${i}`);
    s.classList.remove("active", "done");
    if (i < n) s.classList.add("done");
  }
  document.getElementById(`panel-${n}`).classList.add("active");
  document.getElementById(`step-${n}`).classList.add("active");
  state.currentStep = n;

  if (n === 3) initPositionPanel();
  if (n === 4) initProcessPanel();
}

// ═══════════════════════════════════════
// FILE HANDLING — CERTIFICATES
// ═══════════════════════════════════════
function handleDragOver(e, el) {
  e.preventDefault();
  el.classList.add("dragover");
}
function handleDragLeave(e, el) {
  el.classList.remove("dragover");
}

function handleDrop(e, target) {
  e.preventDefault();
  const el = e.currentTarget;
  el.classList.remove("dragover");
  const files = e.dataTransfer.files;
  if (target === "cert") handleCertFiles(files);
  else if (target === "sig") handleSigFile(files[0]);
}

function handleCertFiles(files) {
  const arr = Array.from(files);
  if (arr.length === 0) return;

  const isPDF = (f) =>
    f.name.toLowerCase().endsWith(".pdf") || f.type === "application/pdf";
  const isImg = (f) =>
    /\.(png|jpg|jpeg)$/i.test(f.name) || f.type.startsWith("image/");

  const allPDF = arr.every(isPDF);
  const allImg = arr.every(isImg);

  if (!allPDF && !allImg) {
    toast("Campuran PDF dan gambar tidak diizinkan!", "error");
    return;
  }
  if (!allPDF && !allImg) return;

  const newType = allPDF ? "pdf" : "image";

  // Mix check with existing
  if (state.certFiles.length > 0 && state.certType !== newType) {
    toast("Semua file harus bertipe sama!", "error");
    document.getElementById("cert-type-warn").style.display = "flex";
    return;
  }

  arr.forEach((f) => {
    if (!state.certFiles.find((x) => x.name === f.name && x.size === f.size)) {
      state.certFiles.push(f);
    }
  });
  state.certType = newType;
  renderCertList();
  document.getElementById("btn-step1-next").disabled = false;
  document.getElementById("cert-type-warn").style.display = "none";
}

function renderCertList() {
  const el = document.getElementById("cert-file-list");
  if (state.certFiles.length === 0) {
    el.innerHTML = "";
    return;
  }
  el.innerHTML = state.certFiles
    .map(
      (f, i) => `
<div class="file-item ${i === 0 ? "guide-file" : ""}">
<span class="file-icon">${state.certType === "pdf" ? "📄" : "🖼️"}</span>
<span class="file-name">${f.name}</span>
<span class="file-size">${formatSize(f.size)}</span>
${i === 0 ? '<span class="file-tag guide">PANDUAN</span>' : '<span class="file-tag ready">ANTRE</span>'}
<button class="file-remove" onclick="removeCert(${i})">
<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
</button>
</div>
`,
    )
    .join("");
}

function removeCert(i) {
  state.certFiles.splice(i, 1);
  if (state.certFiles.length === 0) {
    state.certType = null;
    document.getElementById("btn-step1-next").disabled = true;
  }
  renderCertList();
}

function clearCerts() {
  state.certFiles = [];
  state.certType = null;
  document.getElementById("btn-step1-next").disabled = true;
  renderCertList();
}

function formatSize(b) {
  if (b < 1024) return b + " B";
  if (b < 1048576) return (b / 1024).toFixed(1) + " KB";
  return (b / 1048576).toFixed(1) + " MB";
}

// ═══════════════════════════════════════
// FILE HANDLING — SIGNATURE
// ═══════════════════════════════════════
function handleSigFile(file) {
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    toast("File harus berupa gambar!", "error");
    return;
  }
  state.sigFile = file;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    state.sigImage = img;
    state.sigHeight = Math.round(
      state.sigWidth * (img.naturalHeight / img.naturalWidth),
    );
    document.getElementById("sig-preview-box").style.display = "block";
    document.getElementById("sig-img-preview").src = url;
    document.getElementById("sig-drop").style.display = "none";
    document.getElementById("btn-step2-next").disabled = false;
    toast("Tanda tangan berhasil dimuat!", "success");
  };
  img.src = url;
}

function removeSig() {
  state.sigFile = null;
  state.sigImage = null;
  document.getElementById("sig-preview-box").style.display = "none";
  document.getElementById("sig-drop").style.display = "block";
  document.getElementById("sig-input").value = "";
  document.getElementById("btn-step2-next").disabled = true;
}

// Draw pad
let drawCtx,
  isDrawing = false;
window.addEventListener("DOMContentLoaded", () => {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";

  const pad = document.getElementById("draw-pad");
  drawCtx = pad.getContext("2d");
  drawCtx.strokeStyle = "#000";
  drawCtx.lineWidth = 3;
  drawCtx.lineCap = "round";
  clearDrawPad();

  pad.addEventListener("mousedown", (e) => {
    isDrawing = true;
    drawCtx.beginPath();
    drawCtx.moveTo(...relPos(e, pad));
  });
  pad.addEventListener("mousemove", (e) => {
    if (!isDrawing) return;
    drawCtx.lineTo(...relPos(e, pad));
    drawCtx.stroke();
  });
  pad.addEventListener("mouseup", () => (isDrawing = false));
  pad.addEventListener("mouseleave", () => (isDrawing = false));

  pad.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      isDrawing = true;
      drawCtx.beginPath();
      drawCtx.moveTo(...relPos(e.touches[0], pad));
    },
    { passive: false },
  );
  pad.addEventListener(
    "touchmove",
    (e) => {
      e.preventDefault();
      if (!isDrawing) return;
      drawCtx.lineTo(...relPos(e.touches[0], pad));
      drawCtx.stroke();
    },
    { passive: false },
  );
  pad.addEventListener("touchend", () => (isDrawing = false));

  initCanvasEvents();
  document.getElementById("page-apply").addEventListener("change", (e) => {
    state.pageApply = e.target.value;
    document.getElementById("custom-page-wrap").style.display =
      e.target.value === "custom" ? "block" : "none";
  });
});

function relPos(e, el) {
  const r = el.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}

function clearDrawPad() {
  const pad = document.getElementById("draw-pad");
  drawCtx.fillStyle = "#fff";
  drawCtx.fillRect(0, 0, pad.width, pad.height);
}

function captureDrawing() {
  const pad = document.getElementById("draw-pad");
  const url = pad.toDataURL("image/png");
  const img = new Image();
  img.onload = () => {
    state.sigImage = img;
    state.sigHeight = Math.round(
      state.sigWidth * (img.naturalHeight / img.naturalWidth),
    );
    document.getElementById("sig-preview-box").style.display = "block";
    document.getElementById("sig-img-preview").src = url;
    document.getElementById("sig-drop").style.display = "none";
    document.getElementById("btn-step2-next").disabled = false;
    toast("Tanda tangan digambar berhasil!", "success");
  };
  img.src = url;
}

function switchTab(id, btn) {
  document
    .querySelectorAll(".tab-pane")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".tab-btn")
    .forEach((b) => b.classList.remove("active"));
  document.getElementById(id).classList.add("active");
  btn.classList.add("active");
}

// ═══════════════════════════════════════
// PANEL 3 — POSITION
// ═══════════════════════════════════════
async function initPositionPanel() {
  const file = state.certFiles[0];
  document.getElementById("guide-file-name").textContent = file.name;
  document.getElementById("sig-opacity-render").value =
    document.getElementById("sig-opacity").value;
  state.opacity = parseInt(document.getElementById("sig-opacity").value) / 100;

  if (state.certType === "pdf") {
    await renderPDFPage(file, 1);
  } else {
    await renderImageGuide(file);
  }

  document.getElementById("btn-step3-next").disabled = false;
}

async function renderPDFPage(file, pageNum) {
  const ab = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: ab }).promise;
  state.pdfGuide = pdf;
  const page = await pdf.getPage(pageNum);

  // Use the actual CSS pixel width of the canvas container so the canvas
  // never overflows on narrow screens (iPad, tablet, mobile).
  // IMPORTANT: render in CSS-px units (NOT multiplied by devicePixelRatio)
  // so that state.sigX/Y stay in CSS-pixel space, matching getBoundingClientRect.
  const vpBase = page.getViewport({ scale: 1 });
  const container = document.getElementById("sig-canvas-wrap").parentElement;
  const containerCSSpx = container.clientWidth || 800;
  const maxCSSpx = Math.min(containerCSSpx - 4, 900); // 4px breathing room

  const RENDER_SCALE = Math.min(maxCSSpx / vpBase.width, 2.0);
  state.pdfRenderScale = RENDER_SCALE; // saved — used by processPDF to match coordinates

  const vp = page.getViewport({ scale: RENDER_SCALE });
  const canvas = document.getElementById("preview-canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = vp.width;
  canvas.height = vp.height;
  await page.render({ canvasContext: ctx, viewport: vp }).promise;

  state.guideW = vp.width; // canvas px = PDF-pt × RENDER_SCALE
  state.guideH = vp.height;
  state.guideCanvas = canvas;
  resizeOverlays();
  document.getElementById("canvas-size-label").textContent =
    `${Math.round(vpBase.width)}pt × ${Math.round(vpBase.height)}pt (×${RENDER_SCALE.toFixed(2)})`;
}

async function renderImageGuide(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      // Clamp to actual container CSS-px width so canvas never overflows on tablet/mobile
      const container = document.getElementById("sig-canvas-wrap").parentElement;
      const containerCSSpx = container.clientWidth || 800;
      const maxCSSpx = Math.min(containerCSSpx - 4, 900);
      const scale = Math.min(maxCSSpx / img.naturalWidth, 1.0); // never upscale
      const canvas = document.getElementById("preview-canvas");
      const ctx = canvas.getContext("2d");
      canvas.width  = Math.round(img.naturalWidth  * scale);
      canvas.height = Math.round(img.naturalHeight * scale);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      state.guideW = canvas.width;
      state.guideH = canvas.height;
      state.guideCanvas = canvas;
      // scaleX/Y: ratio canvas-px → original image px (used in processImage)
      state.scaleX = img.naturalWidth  / canvas.width;
      state.scaleY = img.naturalHeight / canvas.height;
      resizeOverlays();
      document.getElementById("canvas-size-label").textContent =
        `${canvas.width} × ${canvas.height}`;
      URL.revokeObjectURL(url);
      resolve();
    };
    img.src = url;
  });
}

function resizeOverlays() {
  const ov = document.getElementById("overlay-canvas");
  const dg = document.getElementById("drag-canvas");
  ov.width = state.guideW;
  ov.height = state.guideH;
  dg.width = state.guideW;
  dg.height = state.guideH;
  renderOverlay();
}

function renderOverlay() {
  const ov = document.getElementById("overlay-canvas");
  const ctx = ov.getContext("2d");
  ctx.clearRect(0, 0, ov.width, ov.height);

  if (!state.sigImage) return;

  const op =
    parseInt(document.getElementById("sig-opacity-render").value) / 100;

  // Remove bg if checked
  if (document.getElementById("remove-bg-check").checked) {
    const offC = document.createElement("canvas");
    offC.width = state.sigImage.naturalWidth;
    offC.height = state.sigImage.naturalHeight;
    const offCtx = offC.getContext("2d");
    offCtx.drawImage(state.sigImage, 0, 0);
    const d = offCtx.getImageData(0, 0, offC.width, offC.height);
    for (let i = 0; i < d.data.length; i += 4) {
      const r = d.data[i],
        g = d.data[i + 1],
        b = d.data[i + 2];
      if (r > 200 && g > 200 && b > 200) d.data[i + 3] = 0;
    }
    offCtx.putImageData(d, 0, 0);
    ctx.globalAlpha = op;
    ctx.drawImage(
      offC,
      state.sigX,
      state.sigY,
      state.sigWidth,
      state.sigHeight,
    );
  } else {
    ctx.globalAlpha = op;
    ctx.drawImage(
      state.sigImage,
      state.sigX,
      state.sigY,
      state.sigWidth,
      state.sigHeight,
    );
  }

  ctx.globalAlpha = 1;

  // Draw handles
  ctx.strokeStyle = "#c8f53b";
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(state.sigX, state.sigY, state.sigWidth, state.sigHeight);
  ctx.setLineDash([]);

  // Corner handles
  const hw = 8;
  const corners = [
    [state.sigX, state.sigY],
    [state.sigX + state.sigWidth, state.sigY],
    [state.sigX, state.sigY + state.sigHeight],
    [state.sigX + state.sigWidth, state.sigY + state.sigHeight],
  ];
  corners.forEach(([cx, cy]) => {
    ctx.fillStyle = "#c8f53b";
    ctx.fillRect(cx - hw / 2, cy - hw / 2, hw, hw);
    ctx.strokeStyle = "#0d0e0f";
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - hw / 2, cy - hw / 2, hw, hw);
  });

  updatePositionDisplay();
}

function updatePositionDisplay() {
  document.getElementById("pos-x").textContent = Math.round(state.sigX);
  document.getElementById("pos-y").textContent = Math.round(state.sigY);
  document.getElementById("pos-w").textContent = Math.round(state.sigWidth);
  document.getElementById("pos-h").textContent = Math.round(state.sigHeight);
  document.getElementById("input-x").value = Math.round(state.sigX);
  document.getElementById("input-y").value = Math.round(state.sigY);
  document.getElementById("sig-w-val").textContent =
    Math.round(state.sigWidth) + "px";
  document.getElementById("sig-h-val").textContent =
    Math.round(state.sigHeight) + "px";
  document.getElementById("sig-width-range").value = Math.round(state.sigWidth);
}

function updateSigFromInputs() {
  state.sigX = parseInt(document.getElementById("input-x").value) || 0;
  state.sigY = parseInt(document.getElementById("input-y").value) || 0;
  renderOverlay();
}

function updateSigWidthFromRange(val) {
  const oldW = state.sigWidth;
  state.sigWidth = parseInt(val);
  if (document.getElementById("lock-ratio").checked && state.sigImage) {
    state.sigHeight = Math.round(
      state.sigWidth *
        (state.sigImage.naturalHeight / state.sigImage.naturalWidth),
    );
  }
  renderOverlay();
}

function quickPos(pos) {
  const pad = 20;
  const w = state.sigWidth,
    h = state.sigHeight;
  const cw = state.guideW,
    ch = state.guideH;
  const posMap = {
    tl: [pad, pad],
    tc: [(cw - w) / 2, pad],
    tr: [cw - w - pad, pad],
    ml: [pad, (ch - h) / 2],
    mc: [(cw - w) / 2, (ch - h) / 2],
    mr: [cw - w - pad, (ch - h) / 2],
    bl: [pad, ch - h - pad],
    bc: [(cw - w) / 2, ch - h - pad],
    br: [cw - w - pad, ch - h - pad],
  };
  [state.sigX, state.sigY] = posMap[pos];
  renderOverlay();
}

// ─── Canvas drag/resize events ───
let resizeCorner = null;
const HW = 8;

function initCanvasEvents() {
  const dg = document.getElementById("drag-canvas");

  dg.addEventListener("mousedown", onCanvasDown);
  dg.addEventListener("mousemove", onCanvasMove);
  dg.addEventListener("mouseup", onCanvasUp);
  dg.addEventListener("mouseleave", onCanvasUp);

  dg.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      onCanvasDown(e.touches[0]);
    },
    { passive: false },
  );
  dg.addEventListener(
    "touchmove",
    (e) => {
      e.preventDefault();
      onCanvasMove(e.touches[0]);
    },
    { passive: false },
  );
  dg.addEventListener("touchend", () => onCanvasUp());
}

function getCanvasPos(e) {
  const dg = document.getElementById("drag-canvas");
  const r = dg.getBoundingClientRect();
  const scaleX = dg.width  / r.width;
  const scaleY = dg.height / r.height;
  return [(e.clientX - r.left) * scaleX, (e.clientY - r.top) * scaleY];
}

function hitCorner(mx, my) {
  const corners = [
    { name: "tl", x: state.sigX, y: state.sigY },
    { name: "tr", x: state.sigX + state.sigWidth, y: state.sigY },
    { name: "bl", x: state.sigX, y: state.sigY + state.sigHeight },
    {
      name: "br",
      x: state.sigX + state.sigWidth,
      y: state.sigY + state.sigHeight,
    },
  ];
  for (const c of corners) {
    if (Math.abs(mx - c.x) < 12 && Math.abs(my - c.y) < 12) return c.name;
  }
  return null;
}

function hitSig(mx, my) {
  return (
    mx >= state.sigX &&
    mx <= state.sigX + state.sigWidth &&
    my >= state.sigY &&
    my <= state.sigY + state.sigHeight
  );
}

function onCanvasDown(e) {
  const [mx, my] = getCanvasPos(e);
  resizeCorner = hitCorner(mx, my);
  if (resizeCorner) {
    state.isResizing = true;
    state.dragStart = {
      mx,
      my,
      x: state.sigX,
      y: state.sigY,
      w: state.sigWidth,
      h: state.sigHeight,
    };
  } else if (hitSig(mx, my)) {
    state.isDragging = true;
    state.dragStart = { mx, my, x: state.sigX, y: state.sigY };
  } else {
    // Place TTD at click point (centered)
    state.sigX = mx - state.sigWidth / 2;
    state.sigY = my - state.sigHeight / 2;
    renderOverlay();
  }
}

function onCanvasMove(e) {
  const [mx, my] = getCanvasPos(e);
  const dg = document.getElementById("drag-canvas");

  if (state.isResizing && state.dragStart) {
    const dx = mx - state.dragStart.mx;
    const dy = my - state.dragStart.my;
    const ratio = state.sigImage
      ? state.sigImage.naturalHeight / state.sigImage.naturalWidth
      : 1;
    const lockR = document.getElementById("lock-ratio").checked;

    if (resizeCorner === "br") {
      state.sigWidth = Math.max(20, state.dragStart.w + dx);
      state.sigHeight = lockR
        ? state.sigWidth * ratio
        : Math.max(10, state.dragStart.h + dy);
    } else if (resizeCorner === "bl") {
      const newW = Math.max(20, state.dragStart.w - dx);
      state.sigX = state.dragStart.x + (state.dragStart.w - newW);
      state.sigWidth = newW;
      state.sigHeight = lockR
        ? state.sigWidth * ratio
        : Math.max(10, state.dragStart.h + dy);
    } else if (resizeCorner === "tr") {
      state.sigWidth = Math.max(20, state.dragStart.w + dx);
      const newH = lockR
        ? state.sigWidth * ratio
        : Math.max(10, state.dragStart.h - dy);
      state.sigY = state.dragStart.y + (state.dragStart.h - newH);
      state.sigHeight = newH;
    } else if (resizeCorner === "tl") {
      const newW = Math.max(20, state.dragStart.w - dx);
      state.sigX = state.dragStart.x + (state.dragStart.w - newW);
      state.sigWidth = newW;
      const newH = lockR
        ? state.sigWidth * ratio
        : Math.max(10, state.dragStart.h - dy);
      state.sigY = state.dragStart.y + (state.dragStart.h - newH);
      state.sigHeight = newH;
    }
    renderOverlay();
  } else if (state.isDragging && state.dragStart) {
    state.sigX = state.dragStart.x + (mx - state.dragStart.mx);
    state.sigY = state.dragStart.y + (my - state.dragStart.my);
    renderOverlay();
  }

  // Cursor
  const c = hitCorner(mx, my);
  if (c) {
    const cursors = {
      tl: "nwse-resize",
      tr: "nesw-resize",
      bl: "nesw-resize",
      br: "nwse-resize",
    };
    dg.style.cursor = cursors[c];
  } else if (hitSig(mx, my)) {
    dg.style.cursor = "move";
  } else {
    dg.style.cursor = "crosshair";
  }
}

function onCanvasUp() {
  state.isDragging = false;
  state.isResizing = false;
  state.dragStart = null;
  resizeCorner = null;
}

function changeGuideFile() {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = state.certType === "pdf" ? ".pdf" : ".png,.jpg,.jpeg";
  input.onchange = (e) => {
    const f = e.target.files[0];
    if (!f) return;
    if (state.certType === "pdf") renderPDFPage(f, 1);
    else renderImageGuide(f);
  };
  input.click();
}

// ═══════════════════════════════════════
// PANEL 4 — PROCESSING
// ═══════════════════════════════════════
function initProcessPanel() {
  document.getElementById("stat-total").textContent = state.certFiles.length;
  document.getElementById("stat-done").textContent = "0";
  document.getElementById("stat-fail").textContent = "0";
  document.getElementById("progress-text").textContent = "Siap diproses...";
  document.getElementById("progress-pct").textContent = "0%";
  document.getElementById("progress-fill").style.width = "0%";
  document.getElementById("result-grid").innerHTML =
    `<div class="empty-state"><div class="empty-state-icon">🖨️</div><h3>Belum diproses</h3><p>Tekan "Mulai Proses" untuk memulai</p></div>`;
  state.results = [];
}

async function startProcessing() {
  const btn = document.getElementById("btn-start-process");
  btn.disabled = true;
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="animation:spin 1s linear infinite;width:16px;height:16px;"><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"/><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"/><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"/></svg> Memproses...';

  const style = document.createElement("style");
  style.textContent = "@keyframes spin { to { transform: rotate(360deg); } }";
  document.head.appendChild(style);

  document.getElementById("result-grid").innerHTML = "";
  state.results = [];
  let done = 0,
    fail = 0;

  for (let i = 0; i < state.certFiles.length; i++) {
    const f = state.certFiles[i];
    updateProgress(i, state.certFiles.length, `Memproses: ${f.name}`);

    try {
      let blob;
      if (state.certType === "pdf") {
        blob = await processPDF(f);
      } else {
        blob = await processImage(f);
      }
      state.results.push({ name: f.name, blob, ok: true });
      done++;
    } catch (err) {
      console.error(err);
      state.results.push({
        name: f.name,
        blob: null,
        ok: false,
        err: err.message,
      });
      fail++;
    }

    document.getElementById("stat-done").textContent = done;
    document.getElementById("stat-fail").textContent = fail;
    renderResultItem(
      state.results[state.results.length - 1],
      state.results.length - 1,
    );
  }

  updateProgress(state.certFiles.length, state.certFiles.length, "Selesai!");
  btn.disabled = false;
  btn.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:16px;height:16px;"><polygon points="5 3 19 12 5 21 5 3"/></svg> Proses Ulang';
  document.getElementById("btn-download-all").disabled = done === 0;
  toast(`✅ ${done} berhasil, ${fail} gagal`, done > 0 ? "success" : "error");
}

function updateProgress(done, total, text) {
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);
  document.getElementById("progress-fill").style.width = pct + "%";
  document.getElementById("progress-pct").textContent = pct + "%";
  document.getElementById("progress-text").textContent = text;
  document.getElementById("progress-detail").textContent =
    `${done} / ${total} file`;
}

function renderResultItem(r, i) {
  const grid = document.getElementById("result-grid");
  const div = document.createElement("div");
  div.className = `result-item ${r.ok ? "success-item" : "error-item"}`;

  if (r.ok && r.blob) {
    const url = URL.createObjectURL(r.blob);
    const thumbUrl = url;
    div.innerHTML = `
<div style="width:100%;aspect-ratio:1.41;background:var(--surface3);border-radius:6px;overflow:hidden;display:flex;align-items:center;justify-content:center;">
${
  state.certType === "pdf"
    ? `<span style="font-size:36px;">📄</span>`
    : `<img src="${thumbUrl}" style="max-width:100%;max-height:100%;object-fit:contain;" />`
}
</div>
<div class="result-name">${r.name}</div>
<div class="result-status ok">✓ Berhasil</div>
<button class="btn btn-primary" style="font-size:11px;padding:6px 12px;width:100%;" onclick="downloadSingle(${i})">
Unduh
</button>
`;
  } else {
    div.innerHTML = `
<div style="width:100%;aspect-ratio:1.41;background:var(--surface3);border-radius:6px;display:flex;align-items:center;justify-content:center;font-size:36px;">❌</div>
<div class="result-name">${r.name}</div>
<div class="result-status err">✗ Gagal</div>
<div style="font-size:10px;color:var(--text3);font-family:var(--font-mono);text-align:center;">${r.err || ""}</div>
`;
  }
  grid.appendChild(div);
}

// ─── PDF PROCESSING ───
async function processPDF(file) {
  const ab = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: ab }).promise;
  const { jsPDF } = window.jspdf;
  const targetPages = getTargetPages(pdf.numPages);

  // ── Key insight ──────────────────────────────────────────────────────────
  // state.sigX/Y/Width/Height are in PREVIEW CANVAS pixels.
  // Preview was rendered at pdfRenderScale (stored in state.pdfRenderScale).
  // So:  canvas_px = pdf_pt × pdfRenderScale
  //      pdf_pt    = canvas_px / pdfRenderScale
  //
  // We render the output at HIGH_SCALE for quality, then flatten to PDF at
  // the page's natural pt size.  The sig position on the high-res canvas is:
  //      high_canvas_px = pdf_pt × HIGH_SCALE
  //                     = (canvas_px / pdfRenderScale) × HIGH_SCALE
  // ─────────────────────────────────────────────────────────────────────────
  const HIGH_SCALE = 2.5; // output render quality
  const previewScale = state.pdfRenderScale || 1.5;

  // Pre-build sig image (with optional bg removal) once
  const sigCanvas = document.createElement("canvas");
  sigCanvas.width = state.sigImage.naturalWidth;
  sigCanvas.height = state.sigImage.naturalHeight;
  const sigCtx = sigCanvas.getContext("2d");
  sigCtx.drawImage(state.sigImage, 0, 0);
  if (document.getElementById("remove-bg-check").checked) {
    const d = sigCtx.getImageData(0, 0, sigCanvas.width, sigCanvas.height);
    for (let i = 0; i < d.data.length; i += 4) {
      if (d.data[i] > 200 && d.data[i + 1] > 200 && d.data[i + 2] > 200)
        d.data[i + 3] = 0;
    }
    sigCtx.putImageData(d, 0, 0);
  }

  const op =
    parseInt(document.getElementById("sig-opacity-render").value) / 100;

  // Build output PDF page by page
  let outDoc = null;

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const vpNative = page.getViewport({ scale: 1 }); // pt size
    const vpHigh = page.getViewport({ scale: HIGH_SCALE });

    // Render full page at high quality
    const c = document.createElement("canvas");
    c.width = vpHigh.width;
    c.height = vpHigh.height;
    const ctx = c.getContext("2d");
    await page.render({ canvasContext: ctx, viewport: vpHigh }).promise;

    // Stamp signature on targeted pages
    if (targetPages.includes(p)) {
      // Convert preview-canvas coords → pdf pt → high-res canvas px
      const ptX = state.sigX / previewScale;
      const ptY = state.sigY / previewScale;
      const ptW = state.sigWidth / previewScale;
      const ptH = state.sigHeight / previewScale;

      const hx = ptX * HIGH_SCALE;
      const hy = ptY * HIGH_SCALE;
      const hw = ptW * HIGH_SCALE;
      const hh = ptH * HIGH_SCALE;

      ctx.save();
      ctx.globalAlpha = op;
      ctx.drawImage(sigCanvas, hx, hy, hw, hh);
      ctx.restore();
    }

    // Encode and add to jsPDF (page dimensions in pt = native viewport)
    const imgData = c.toDataURL("image/jpeg", 0.93);
    const pw = vpNative.width; // pt
    const ph = vpNative.height; // pt

    if (!outDoc) {
      outDoc = new jsPDF({
        orientation: pw > ph ? "landscape" : "portrait",
        unit: "pt",
        format: [pw, ph],
      });
    } else {
      outDoc.addPage([pw, ph], pw > ph ? "landscape" : "portrait");
    }
    outDoc.addImage(imgData, "JPEG", 0, 0, pw, ph);
  }

  const out = outDoc.output("arraybuffer");
  return new Blob([out], { type: "application/pdf" });
}

// ─── IMAGE PROCESSING ───
async function processImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0);

      // Scale sig position to actual image size
      const scaleX = img.naturalWidth / state.guideW;
      const scaleY = img.naturalHeight / state.guideH;
      const sx = state.sigX * scaleX;
      const sy = state.sigY * scaleY;
      const sw = state.sigWidth * scaleX;
      const sh = state.sigHeight * scaleY;
      const op =
        parseInt(document.getElementById("sig-opacity-render").value) / 100;

      ctx.save();
      ctx.globalAlpha = op;

      if (document.getElementById("remove-bg-check").checked) {
        const off = document.createElement("canvas");
        off.width = state.sigImage.naturalWidth;
        off.height = state.sigImage.naturalHeight;
        const octx = off.getContext("2d");
        octx.drawImage(state.sigImage, 0, 0);
        const d = octx.getImageData(0, 0, off.width, off.height);
        for (let i = 0; i < d.data.length; i += 4) {
          if (d.data[i] > 200 && d.data[i + 1] > 200 && d.data[i + 2] > 200)
            d.data[i + 3] = 0;
        }
        octx.putImageData(d, 0, 0);
        ctx.drawImage(off, sx, sy, sw, sh);
      } else {
        ctx.drawImage(state.sigImage, sx, sy, sw, sh);
      }
      ctx.restore();

      const isPNG = /\.png$/i.test(file.name);
      c.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          resolve(blob);
        },
        isPNG ? "image/png" : "image/jpeg",
        0.95,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Gagal memuat gambar"));
    };
    img.src = url;
  });
}

function getTargetPages(total) {
  const mode = document.getElementById("page-apply").value;
  if (mode === "all") return Array.from({ length: total }, (_, i) => i + 1);
  if (mode === "first") return [1];
  if (mode === "last") return [total];
  if (mode === "custom") {
    const raw = document.getElementById("custom-pages").value;
    const pages = new Set();
    raw.split(",").forEach((part) => {
      part = part.trim();
      if (part.includes("-")) {
        const [a, b] = part.split("-").map(Number);
        for (let i = a; i <= b && i <= total; i++) pages.add(i);
      } else {
        const n = parseInt(part);
        if (n >= 1 && n <= total) pages.add(n);
      }
    });
    return [...pages];
  }
  return Array.from({ length: total }, (_, i) => i + 1);
}

// ─── DOWNLOAD ───
function downloadSingle(i) {
  const r = state.results[i];
  if (!r || !r.blob) return;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(r.blob);
  //   a.download = "signed_" + r.name;
  a.download = r.name;
  a.click();
}

async function downloadAll() {
  const successful = state.results.filter((r) => r.ok && r.blob);
  if (successful.length === 0) {
    toast("Tidak ada file untuk diunduh", "warn");
    return;
  }

  const btn = document.getElementById("btn-download-all");
  btn.disabled = true;
  btn.textContent = "Mengemas ZIP...";

  const zip = new JSZip();
  successful.forEach((r) => zip.file(r.name, r.blob));
  // successful.forEach((r) => zip.file("signed_" + r.name, r.blob));

  const zipBlob = await zip.generateAsync({ type: "blob" });
  saveAs(zipBlob, "SignForge_hasil.zip");

  btn.disabled = false;
  btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:16px;height:16px;"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/></svg> Unduh Semua (ZIP)`;
  toast(`ZIP dengan ${successful.length} file diunduh!`, "success");
}

// ═══════════════════════════════════════
// TOAST
// ═══════════════════════════════════════
function toast(msg, type = "success") {
  const icons = { success: "✅", error: "❌", warn: "⚠️" };
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.innerHTML = `<span>${icons[type]}</span><span>${msg}</span>`;
  document.getElementById("toast-container").appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ═══════════════════════════════════════
// HELP MODAL
// ═══════════════════════════════════════
function showHelp() {
  document.getElementById("help-modal").classList.add("open");
}
function closeHelp() {
  document.getElementById("help-modal").classList.remove("open");
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeHelp();
});

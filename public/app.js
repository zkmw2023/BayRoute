const form = document.querySelector("#routeForm");
const result = document.querySelector("#result");
const statusBox = document.querySelector("#status");
const submitButton = document.querySelector("#submitButton");
const shareModal = document.querySelector("#shareModal");
const shareCanvas = document.querySelector("#shareCanvas");
const downloadJpgButton = document.querySelector("#downloadJpgButton");
let currentRoute = null;

function getFormData() {
  const data = new FormData(form);
  return {
    region: data.get("region"),
    duration: data.get("duration"),
    weather: data.get("weather"),
    start: data.get("start"),
    style: data.get("style"),
    needs: data.get("needs"),
    interests: data.getAll("interests")
  };
}

function escapeHtml(value = "") {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderRoute(route) {
  currentRoute = route;
  const tags = (route.tags || []).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("");
  const stops = (route.timeline || [])
    .map(
      (stop) => `
        <article class="stop">
          <div class="stop-time">${escapeHtml(stop.time)}</div>
          <div>
            <h4>${escapeHtml(stop.place)}</h4>
            <p><strong>推荐理由：</strong>${escapeHtml(stop.reason)}</p>
            <p><strong>交通建议：</strong>${escapeHtml(stop.transport)}</p>
            <p><strong>知识点：</strong>${escapeHtml(stop.culture)}</p>
          </div>
        </article>
      `
    )
    .join("");

  const miniTimeline = (route.timeline || [])
    .map((stop) => `<div>${escapeHtml(stop.time)} · ${escapeHtml(stop.place)}</div>`)
    .join("");

  result.innerHTML = `
    <article class="route-card">
      <div class="route-header">
        <h3>${escapeHtml(route.title)}</h3>
        <p>${escapeHtml(route.summary)}</p>
        <div class="tags">${tags}</div>
      </div>
    </article>
    <div class="weather"><strong>天气提示：</strong>${escapeHtml(route.weather)}</div>
    <div class="timeline">${stops}</div>
    <article class="share-card" id="shareCard">
      <div>
        <span class="share-label">可分享路线卡片</span>
        <h3>${escapeHtml(route.title)}</h3>
        <p>${escapeHtml(route.cardNote || route.summary)}</p>
        <div class="mini-timeline">${miniTimeline}</div>
      </div>
      <button type="button" class="share-button" id="openShareButton">生成分享卡片</button>
    </article>
  `;
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 3) {
  const chars = Array.from(String(text || ""));
  const lines = [];
  let line = "";

  chars.forEach((char) => {
    const test = line + char;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = char;
    } else {
      line = test;
    }
  });
  if (line) lines.push(line);

  if (lines.length > maxLines) {
    const visible = lines.slice(0, maxLines);
    let last = visible[visible.length - 1];
    while (ctx.measureText(`${last}...`).width > maxWidth && last.length > 0) {
      last = last.slice(0, -1);
    }
    visible[visible.length - 1] = `${last}...`;
    return visible;
  }
  return lines;
}

function roundRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawTextLines(ctx, lines, x, y, lineHeight) {
  lines.forEach((line, index) => {
    ctx.fillText(line, x, y + index * lineHeight);
  });
  return y + lines.length * lineHeight;
}

function drawShareCard(route) {
  const canvas = shareCanvas;
  const ctx = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#1d4ed8");
  bg.addColorStop(0.52, "#0f766e");
  bg.addColorStop(1, "#132238");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.globalAlpha = 0.16;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(780, 120, 190, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(110, 1030, 230, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = "rgba(255,255,255,0.93)";
  roundRect(ctx, 56, 58, width - 112, height - 116, 34);
  ctx.fill();

  ctx.fillStyle = "#047857";
  ctx.font = '700 26px Arial, "PingFang SC", sans-serif';
  ctx.fillText("BayRoute 湾行", 98, 126);

  ctx.fillStyle = "#132238";
  ctx.font = '800 48px Arial, "PingFang SC", sans-serif';
  const titleLines = wrapCanvasText(ctx, route.title, 704, 1);
  let y = drawTextLines(ctx, titleLines, 98, 196, 58);

  ctx.fillStyle = "#5b677a";
  ctx.font = '400 23px Arial, "PingFang SC", sans-serif';
  y = drawTextLines(ctx, wrapCanvasText(ctx, route.summary, 704, 2), 98, y + 18, 34);

  const tags = (route.tags || []).slice(0, 5);
  let tagX = 98;
  let tagY = y + 30;
  ctx.font = '700 20px Arial, "PingFang SC", sans-serif';
  tags.forEach((tag) => {
    const tagWidth = ctx.measureText(tag).width + 34;
    if (tagX + tagWidth > 802) {
      tagX = 98;
      tagY += 48;
    }
    ctx.fillStyle = "#e9f1ff";
    roundRect(ctx, tagX, tagY - 26, tagWidth, 38, 19);
    ctx.fill();
    ctx.fillStyle = "#1d4ed8";
    ctx.fillText(tag, tagX + 17, tagY);
    tagX += tagWidth + 12;
  });

  const weatherY = tagY + 48;
  ctx.fillStyle = "#fff7df";
  roundRect(ctx, 98, weatherY - 28, 704, 82, 18);
  ctx.fill();
  ctx.fillStyle = "#7a5200";
  ctx.font = '700 22px Arial, "PingFang SC", sans-serif';
  ctx.fillText("天气提示", 122, weatherY + 2);
  ctx.font = '400 20px Arial, "PingFang SC", sans-serif';
  drawTextLines(ctx, wrapCanvasText(ctx, route.weather, 520, 2), 240, weatherY + 2, 28);

  let stopY = weatherY + 94;
  const stops = (route.timeline || []).slice(0, 4);
  stops.forEach((stop) => {
    ctx.fillStyle = "#ffffff";
    roundRect(ctx, 98, stopY, 704, 104, 20);
    ctx.fill();
    ctx.strokeStyle = "#dbe4ef";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#e9f8f1";
    roundRect(ctx, 122, stopY + 23, 88, 58, 16);
    ctx.fill();
    ctx.fillStyle = "#047857";
    ctx.font = '800 23px Arial, "PingFang SC", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(stop.time, 166, stopY + 59);
    ctx.textAlign = "left";

    ctx.fillStyle = "#132238";
    ctx.font = '800 25px Arial, "PingFang SC", sans-serif';
    const place = wrapCanvasText(ctx, stop.place, 520, 1)[0] || "";
    ctx.fillText(place, 236, stopY + 38);
    ctx.fillStyle = "#62718a";
    ctx.font = '400 20px Arial, "PingFang SC", sans-serif';
    drawTextLines(ctx, wrapCanvasText(ctx, stop.reason, 520, 2), 236, stopY + 68, 27);

    stopY += 120;
  });

  ctx.fillStyle = "rgba(233, 241, 255, 0.82)";
  roundRect(ctx, 98, 1054, 704, 78, 20);
  ctx.fill();
  ctx.fillStyle = "#132238";
  ctx.font = '700 21px Arial, "PingFang SC", sans-serif';
  ctx.fillText("AI-generated route card · BayRoute", 122, 1088);
  ctx.fillStyle = "#62718a";
  ctx.font = '400 18px Arial, "PingFang SC", sans-serif';
  drawTextLines(ctx, wrapCanvasText(ctx, route.cardNote || "根据兴趣、时间与天气生成路线。", 650, 1), 122, 1118, 24);
}

function openShareModal() {
  if (!currentRoute) return;
  drawShareCard(currentRoute);
  shareModal.classList.add("is-open");
  shareModal.setAttribute("aria-hidden", "false");
}

function closeShareModal() {
  shareModal.classList.remove("is-open");
  shareModal.setAttribute("aria-hidden", "true");
}

function downloadShareCard() {
  if (!currentRoute) return;
  drawShareCard(currentRoute);
  const link = document.createElement("a");
  const safeTitle = (currentRoute.title || "bayroute-card").replace(/[\\/:*?"<>|]/g, "-");
  link.download = `${safeTitle}.jpg`;
  link.href = shareCanvas.toDataURL("image/jpeg", 0.94);
  link.click();
}

async function generateRoute(event) {
  event.preventDefault();
  submitButton.disabled = true;
  submitButton.textContent = "生成中...";
  statusBox.textContent = "正在分析兴趣、天气和地点知识库，生成路线卡片。";

  try {
    const response = await fetch("/api/generate-route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(getFormData())
    });

    if (!response.ok) throw new Error("API request failed");
    const route = await response.json();
    renderRoute(route);
    statusBox.textContent = route.fallback
      ? "当前展示内置示例路线。配置 DEEPSEEK_API_KEY 后可实时生成。"
      : "路线已生成，可用于演示 BayRoute 的 AI 个性化规划流程。";
  } catch (error) {
    statusBox.textContent = "生成失败，请稍后重试；也可以先使用内置示例进行演示。";
    console.error(error);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "生成路线";
  }
}

form.addEventListener("submit", generateRoute);
result.addEventListener("click", (event) => {
  if (event.target.closest("#openShareButton")) openShareModal();
});
document.addEventListener("click", (event) => {
  if (event.target.matches("[data-close-share]")) closeShareModal();
});
downloadJpgButton.addEventListener("click", downloadShareCard);
form.dispatchEvent(new Event("submit"));

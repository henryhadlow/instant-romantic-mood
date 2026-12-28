// Draws the fire in the hearth, the light it throws on the room, and rain at the window.
// Everything is measured in the photo's own coordinates, 1344 × 896.

const photo = { width: 1344, height: 896 };
const hearth = [[560, 473], [802, 473], [792, 640], [560, 643]];
const panes = [[157, 230, 105, 260], [275, 231, 101, 260]];
const logs = { x: 668, y: 622, width: 185 };
const scale = logs.width / 520; // the fire was first drawn 520 wide

const random = (min, max) => min + Math.random() * (max - min);

function glow(size, colour) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, `rgb(${colour} / 100%)`);
  gradient.addColorStop(0.4, `rgb(${colour} / 35%)`);
  gradient.addColorStop(1, `rgb(${colour} / 0%)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, size, size);
  return canvas;
}

export function drawScene(canvas, firelight, getLevels) {
  const context = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const sprites = ["255 190 90", "255 120 30", "190 45 10"].map((colour) => glow(128, colour));
  const drops = Array.from({ length: 40 }, () => ({ x: Math.random(), y: Math.random(), speed: random(0.7, 1.2) }));
  const now = { fire: 0, rain: 0 };
  let flames = [];
  let sparks = [];
  let clock = 0;
  let last = performance.now();

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
  }

  function drawGlow(sprite, x, y, w, h, alpha) {
    context.globalAlpha = Math.max(0, Math.min(1, alpha));
    context.drawImage(sprite, x - w / 2, y - h / 2, w, h);
  }

  function move(step) {
    clock += step;
    const target = getLevels();
    for (const name of ["fire", "rain"]) now[name] += (target[name] - now[name]) * Math.min(1, step * 1.2);

    for (const drop of drops) {
      drop.y += drop.speed * step * 1.3;
      if (drop.y > 1) Object.assign(drop, { x: Math.random(), y: -0.1 });
    }

    for (let i = Math.floor(now.fire * step * 260 + Math.random()); i > 0; i--) {
      const offset = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
      flames.push({ x: offset * 260, age: 0, life: random(0.6, 1.4) * (1.15 - Math.abs(offset)), size: random(45, 100), sway: random(0, 6) });
    }
    if (Math.random() < step * 1.5 * now.fire) {
      sparks.push({ x: random(-150, 150), y: -40, vx: random(-20, 20), vy: random(-190, -90), age: 0, life: random(1, 2.5) });
    }
    flames = flames.filter((flame) => (flame.age += step) < flame.life);
    sparks = sparks.filter((spark) => (spark.age += step) < spark.life);
    for (const spark of sparks) {
      spark.x += (spark.vx + Math.sin(clock * 5.5 + spark.vy) * 25) * step;
      spark.y += spark.vy * step;
    }
  }

  function draw() {
    const zoom = canvas.width / photo.width;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.scale(zoom, zoom);
    context.globalCompositeOperation = "lighter";

    // A brighter copy of the photo, showing only near the fire, fades up and down
    const flicker = 0.84 + 0.09 * Math.sin(clock * 7.7) * Math.sin(clock * 3.2) + 0.07 * Math.sin(clock * 12.1 + Math.sin(clock * 2.3) * 2);
    firelight.style.opacity = Math.min(1, now.fire * 1.2) * flicker;

    context.save();
    context.beginPath();
    for (const pane of panes) context.rect(...pane);
    context.clip();
    context.strokeStyle = "#a9bfe4";
    context.lineWidth = 0.8;
    context.globalAlpha = 0.4 * now.rain;
    context.beginPath();
    for (const drop of drops) {
      const x = 157 + drop.x * 222;
      const y = 230 + drop.y * 260;
      context.moveTo(x, y);
      context.lineTo(x - 1.5, y + 15 * drop.speed);
    }
    context.stroke();
    context.restore();

    context.save();
    context.beginPath();
    for (const point of hearth) context.lineTo(...point);
    context.clip();
    context.translate(logs.x, logs.y);
    context.scale(scale, scale);
    drawGlow(sprites[2], 0, -60, 900, 700, now.fire * 0.9 * flicker);
    const reach = 330 * (0.5 + now.fire * 0.7);
    for (const flame of flames) {
      const t = flame.age / flame.life;
      const x = flame.x * (1 - t * 0.5) + Math.sin(clock * 4.5 + flame.sway) * 12 * t;
      const size = flame.size * (1 - t * 0.7);
      const sprite = sprites[t < 0.3 ? 0 : t < 0.65 ? 1 : 2];
      drawGlow(sprite, x, 5 - t * reach, size * 0.8, size * 2.1, Math.sin(Math.PI * Math.min(1, t + 0.12)) * 0.3);
    }
    for (const spark of sparks) drawGlow(sprites[0], spark.x, spark.y, 11, 11, 1 - spark.age / spark.life);
    context.restore();
  }

  function frame(time) {
    requestAnimationFrame(frame);
    const step = Math.min((time - last) / 1000, 0.05);
    last = time;
    // With reduced motion on, show a still fire that only changes with the sliders
    if (!calm.matches) move(step);
    else if (Math.abs(getLevels().fire - now.fire) + Math.abs(getLevels().rain - now.rain) > 0.01) {
      for (let i = 0; i < 200; i++) move(0.03);
    }
    draw();
  }

  addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
}

// Draws the fire along the bottom of the page, with rain and faint lightning behind it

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

export function drawScene(canvas, getLevels) {
  const context = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const sprites = ["255 190 90", "255 120 30", "190 45 10"].map((colour) => glow(128, colour));
  let width, height;
  let flames = [];
  let sparks = [];
  const drops = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), speed: random(0.7, 1.2) }));
  const now = { fire: 0, rain: 0 };
  let lightning = 0;
  let nextLightning = 12;
  let last = performance.now();

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    width = innerWidth;
    height = innerHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }

  function drawGlow(sprite, x, y, w, h, alpha) {
    context.globalAlpha = Math.max(0, Math.min(1, alpha));
    context.drawImage(sprite, x - w / 2, y - h / 2, w, h);
  }

  function frame(time) {
    requestAnimationFrame(frame);
    const step = Math.min((time - last) / 1000, 0.05);
    last = time;
    const target = getLevels();
    for (const name of ["fire", "rain"]) now[name] += (target[name] - now[name]) * Math.min(1, step * 1.2);

    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
    context.clearRect(0, 0, width, height);
    if (now.fire < 0.005 && now.rain < 0.005) {
      flames = [];
      sparks = [];
      return;
    }
    context.globalCompositeOperation = "lighter";

    const hearth = Math.min(width * 0.8, 520);
    const flicker = calm.matches ? 1 : 0.92 + 0.08 * Math.sin(time / 130) * Math.sin(time / 310);
    drawGlow(sprites[2], width / 2, height, hearth * 2.6, height * 1.1, now.fire * 0.7 * flicker);

    // With reduced motion on, show only the still glow
    if (calm.matches) return;

    nextLightning -= step;
    if (nextLightning < 0) {
      lightning = 1;
      nextLightning = random(20, 45);
    }
    lightning *= Math.exp(-step * 1.6);
    context.globalAlpha = lightning * 0.1 * Math.min(1, now.rain * 2);
    context.fillStyle = "#8fa8d8";
    context.fillRect(0, 0, width, height);

    context.strokeStyle = "#8fa8d8";
    context.lineWidth = 1;
    context.globalAlpha = 0.35 * now.rain;
    context.beginPath();
    for (const drop of drops) {
      drop.y += drop.speed * step * 1.3;
      if (drop.y > 1) Object.assign(drop, { x: Math.random(), y: -0.05 });
      context.moveTo(drop.x * width, drop.y * height);
      context.lineTo(drop.x * width - 2, drop.y * height + 18 * drop.speed);
    }
    context.stroke();

    const wanted = now.fire * step * 260;
    for (let i = Math.floor(wanted + Math.random()); i > 0; i--) {
      const offset = (Math.random() + Math.random() + Math.random()) / 1.5 - 1;
      flames.push({ x: width / 2 + offset * hearth * 0.5, age: 0, life: random(0.6, 1.4) * (1.15 - Math.abs(offset)), size: random(45, 100), sway: random(0, 6) });
    }
    if (Math.random() < step * 2.5 * now.fire) {
      sparks.push({ x: width / 2 + random(-0.3, 0.3) * hearth, y: height - 40, vx: random(-20, 20), vy: random(-190, -90), age: 0, life: random(1, 2.5) });
    }

    const reach = Math.min(height * 0.38, 300) * (0.5 + now.fire * 0.7);
    flames = flames.filter((flame) => (flame.age += step) < flame.life);
    for (const flame of flames) {
      const t = flame.age / flame.life;
      const x = flame.x + (width / 2 - flame.x) * t * 0.5 + Math.sin(time / 220 + flame.sway) * 12 * t;
      const size = flame.size * (1 - t * 0.7);
      const sprite = sprites[t < 0.3 ? 0 : t < 0.65 ? 1 : 2];
      drawGlow(sprite, x, height + 5 - t * reach, size * 0.8, size * 2.1, Math.sin(Math.PI * Math.min(1, t + 0.12)) * 0.3);
    }

    sparks = sparks.filter((spark) => (spark.age += step) < spark.life);
    for (const spark of sparks) {
      spark.x += (spark.vx + Math.sin(time / 180 + spark.vy) * 25) * step;
      spark.y += spark.vy * step;
      drawGlow(sprites[0], spark.x, spark.y, 7, 7, 1 - spark.age / spark.life);
    }
  }

  addEventListener("resize", resize);
  resize();
  requestAnimationFrame(frame);
}

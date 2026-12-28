import { drawScene } from "./scene.js";

const tracks = ["quiet.mp3", "ill-never-get-over-you.mp3"];

// The jazz is recorded much louder than the fire and rain
const loudness = { jazz: 0.6, fire: 1, rain: 1 };

// The loop files repeat for half a second beyond each end, so looping inside
// that margin hides any silence the browser's decoder adds.
const loops = { fire: 54, rain: 180 };
const loopMargin = 0.25;

const $ = (id) => document.getElementById(id);
const levels = { jazz: $("jazz"), fire: $("fire"), rain: $("rain") };
const level = (name) => levels[name].value / 100;
const volume = (name) => level(name) ** 2 * loudness[name];
const file = (name) => `audio/${name}`;

let lit = false;

drawScene($("fireplace"), $("firelight"), () => ({
  fire: lit ? Math.sqrt(level("fire")) : 0, // so it still burns nicely when turned down low
  rain: level("rain"),
}));

const context = new AudioContext();
const master = context.createGain();
master.gain.value = 0;
master.connect(context.destination);

const gains = {};
for (const name of Object.keys(levels)) {
  gains[name] = context.createGain();
  gains[name].gain.value = volume(name);
  gains[name].connect(master);
  levels[name].addEventListener("input", () => {
    gains[name].gain.setTargetAtTime(volume(name), context.currentTime, 0.05);
  });
}

const jazz = new Audio(file(tracks[0]));
let track = 0;
jazz.addEventListener("ended", () => {
  track = (track + 1) % tracks.length;
  jazz.src = file(tracks[track]);
  jazz.play().catch(problem);
});
context.createMediaElementSource(jazz).connect(gains.jazz);

const ready = Object.entries(loops).map(async ([name, length]) => {
  const response = await fetch(file(`${name}.m4a`));
  if (!response.ok) throw new Error(`${name}: ${response.status}`);
  const source = context.createBufferSource();
  source.buffer = await context.decodeAudioData(await response.arrayBuffer());
  source.loop = true;
  source.loopStart = loopMargin;
  source.loopEnd = loopMargin + length;
  source.connect(gains[name]);
  source.start(0, loopMargin);
});
Promise.all(ready).catch(problem);

function problem(error) {
  console.error(error);
  $("status").textContent = "Some of the sound wouldn’t play. Try reloading the page.";
}

// Browsers can block sound until you click or tap something. So try to start
// straight away, and only offer the button if that's blocked.
function setLit(value) {
  lit = value;
  document.body.classList.toggle("lit", lit);
  document.body.classList.toggle("unlit", !lit);
  master.gain.setTargetAtTime(lit ? 1 : 0, context.currentTime, lit ? 0.75 : 0.05);
}

async function start() {
  const allowed = Promise.race([
    context.resume().then(() => true),
    new Promise((resolve) => setTimeout(resolve, 1000, false)),
  ]);
  try {
    await jazz.play();
    if (await allowed) setLit(true);
    else jazz.pause();
  } catch (error) {
    if (error.name === "NotAllowedError") setLit(false);
    else if (error.name !== "AbortError") problem(error);
  }
}

// A keyboard's or headphones' play and pause buttons control the jazz, so make
// everything else follow
jazz.addEventListener("pause", () => {
  if (jazz.ended) return;
  setLit(false);
  context.suspend();
});
jazz.addEventListener("play", () => {
  if (!lit) start();
});

$("light").addEventListener("click", start);
start();

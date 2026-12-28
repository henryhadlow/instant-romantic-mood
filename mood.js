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

drawScene($("fireplace"), $("firelight"), () => ({
  fire: Math.sqrt(level("fire")), // so it still burns nicely when turned down low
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

// Browsers can block sound until you touch the page. So try straight away, and
// if that's blocked, start at the first tap, click or key press anywhere.
const gestures = ["pointerdown", "pointerup", "click", "keydown"];
let hint;

function waitForTouch() {
  clearTimeout(hint);
  hint = setTimeout(() => {
    $("status").textContent = matchMedia("(pointer: coarse)").matches ? "Tap anywhere for sound" : "Click anywhere for sound";
  }, 800);
  for (const gesture of gestures) addEventListener(gesture, start);
}

function start() {
  context.resume();
  jazz.play().catch((error) => {
    if (error.name !== "NotAllowedError" && error.name !== "AbortError") problem(error);
  });
}

jazz.addEventListener("playing", () => {
  clearTimeout(hint);
  $("status").textContent = "";
  for (const gesture of gestures) removeEventListener(gesture, start);
  context.resume();
  master.gain.setTargetAtTime(1, context.currentTime, 0.75);
});

// A keyboard's or headphones' pause button stops the jazz, so stop the rest too
jazz.addEventListener("pause", () => {
  if (jazz.ended) return;
  context.suspend();
  waitForTouch();
});

waitForTouch();
start();

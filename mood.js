const tracks = ["quiet.mp3", "ill-never-get-over-you.mp3"];

// The jazz is recorded much louder than the fire and rain
const loudness = { jazz: 0.6, fire: 1, rain: 1 };

// The loop files repeat for half a second beyond each end, so looping inside
// that margin hides any silence the browser's decoder adds.
const loops = { fire: 54, rain: 180 };
const loopMargin = 0.25;

const $ = (id) => document.getElementById(id);
const button = $("light");
const levels = { jazz: $("jazz"), fire: $("fire"), rain: $("rain") };
const volume = (name) => (levels[name].value / 100) ** 2 * loudness[name];
const file = (name) => `audio/${name}`;

let audio; // set up on the first click, as browsers block sound before then
let lit = false;

function setUp() {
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

  return { context, master, jazz };
}

function problem(error) {
  if (error.name === "AbortError") return; // just means it was paused before it got going
  console.error(error);
  $("status").textContent = "Some of the sound wouldn’t play. Try reloading the page.";
}

function fadeTo(level, seconds) {
  const { context, master } = audio;
  master.gain.cancelScheduledValues(context.currentTime);
  master.gain.setTargetAtTime(level, context.currentTime, seconds / 4);
}

let stopping;
button.addEventListener("click", () => {
  lit = !lit;
  document.body.classList.toggle("lit", lit);
  button.textContent = lit ? "Put out the fire" : "Light the fire";
  clearTimeout(stopping);

  if (lit) {
    $("status").textContent = "";
    audio ??= setUp();
    audio.context.resume();
    audio.jazz.play().catch(problem);
    fadeTo(1, 3);
  } else {
    fadeTo(0, 1.5);
    stopping = setTimeout(() => {
      audio.jazz.pause();
      audio.context.suspend();
    }, 2000);
  }
});

// The fire slider also sets how brightly the fire lights the cabin
const showFire = () => document.body.style.setProperty("--fire", levels.fire.value / 100);
levels.fire.addEventListener("input", showFire);
showFire();

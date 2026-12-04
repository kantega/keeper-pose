import {
  FilesetResolver,
  PoseLandmarker,
} from "./vendor/mediapipe/vision_bundle.mjs";
import {
  averageTime,
  handReaction,
  handStart,
  hipDrop,
  measure,
  reaction,
  startFrame,
} from "./metrics.js";
import { drawGuides, drawHandGuides, drawPose } from "./skeleton.js";

const KEEP_S = 12;
const CUE_VISIBLE_MS = 900;
const RESULT_WINDOW_S = 2;
const FIRST_CUE_MS = [3000, 5000];
// The next ball comes 8–11 s after a trial ends, so at least 10 s between balls.
const NEXT_CUE_MS = [8000, 11000];

const $ = (id) => document.getElementById(id);
const video = $("video");
const overlay = $("overlay");
const cue = $("cue");
const status = $("status");

// Dive: the whole body, 2–3 m from the camera. Hand: seated at the PC,
// reaching a hand towards the ball.
const MODES = {
  dive: {
    start: startFrame,
    reaction,
    draw: drawGuides,
    ready: "Stå 2–3 meter fra kameraet, med ansiktet mot det og hele kroppen i bildet.",
    wait: "Still deg i grunnstilling og vent på ballen.",
    go: "Stup!",
    miss: "Fant ingen stup",
  },
  hand: {
    start: handStart,
    reaction: handReaction,
    draw: drawHandGuides,
    ready: "Sitt foran kameraet med hendene foran brystet, synlige i bildet.",
    wait: "Hendene foran brystet. Vent på ballen.",
    go: "Strekk hånden mot ballen!",
    miss: "Fant ingen bevegelse",
  },
};

const state = {
  mode: "dive",
  landmarker: null,
  frames: [],
  cueT: null,
  cueSide: null,
  reaction: null,
  done: false,
  looping: false,
  series: null,
};

const SIDE = { left: "venstre", right: "høyre" };

function between([lo, hi]) {
  return lo + Math.random() * (hi - lo);
}

function formatTime(seconds) {
  return `${seconds.toFixed(2).replace(".", ",")} s`;
}

function setStatus(text) {
  status.textContent = text;
}

function now() {
  return performance.now() / 1000;
}

async function loadModel() {
  const fileset = await FilesetResolver.forVisionTasks("./vendor/mediapipe/wasm");
  const options = (delegate) => ({
    baseOptions: {
      modelAssetPath: "./vendor/mediapipe/pose_landmarker_full.task",
      delegate,
    },
    runningMode: "VIDEO",
    numPoses: 1,
  });
  try {
    return await PoseLandmarker.createFromOptions(fileset, options("GPU"));
  } catch {
    return await PoseLandmarker.createFromOptions(fileset, options("CPU"));
  }
}

function clearResult() {
  state.cueT = null;
  state.cueSide = null;
  state.reaction = null;
  state.done = false;
  $("reaction").textContent = "–";
  $("side").textContent = "–";
  $("drop").textContent = "–";
}

function processFrame() {
  if (!state.landmarker || video.readyState < 2) return;
  const t = now();
  const res = state.landmarker.detectForVideo(video, performance.now());
  const lm = res.landmarks[0];
  const frame = lm
    ? { t, ...measure(lm) }
    : { t, shoulderX: null, shoulderWidth: null, hipY: null, floorY: null, leftWristX: null, rightWristX: null };
  state.frames.push(frame);
  state.frames = state.frames.filter((f) => f.t > t - KEEP_S);

  const ctx = overlay.getContext("2d");
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  if (lm) {
    drawPose(ctx, lm, overlay.width, overlay.height);
    // Before the ball the lines follow the keeper. From the ball they stay put.
    const mode = MODES[state.mode];
    const guide =
      state.cueT === null ? mode.start([frame], t) : mode.start(state.frames, state.cueT);
    mode.draw(ctx, lm, guide, overlay.width, overlay.height);
  }
  updateResult(t);
}

function loop() {
  if (!state.looping) return;
  processFrame();
  if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(loop);
  else requestAnimationFrame(loop);
}

function updateResult(t) {
  if (state.cueT === null || state.done) return;
  if (!state.reaction) {
    const found = MODES[state.mode].reaction(state.frames, state.cueT);
    if (found) {
      // The camera view is mirrored, so flip the side to match the screen.
      const direction = found.direction === "left" ? "right" : "left";
      state.reaction = { ...found, direction };
      showReaction();
    }
  }
  if (t - state.cueT < RESULT_WINDOW_S) return;
  state.done = true;
  const r = state.reaction;
  if (r && !r.falseStart && state.mode === "dive") {
    r.drop = hipDrop(state.frames, state.cueT, state.cueT + RESULT_WINDOW_S);
    $("drop").textContent = r.drop === null ? "–" : `${Math.round(r.drop * 100)} %`;
  }
  finishTrial(r ? { ...r, rightSide: r.direction === state.cueSide } : null);
}

function finishTrial(result) {
  const series = state.series;
  if (!series) return;
  series.trials.push(result);
  renderTrials();
  if (series.trials.length >= series.total) {
    stopSeries();
    setStatus("Serien er ferdig. Velg antall og start på nytt for en ny serie.");
    return;
  }
  setStatus(`${MODES[state.mode].wait} Reaksjon ${series.trials.length + 1} av ${series.total}.`);
  series.timer = setTimeout(cueBall, between(NEXT_CUE_MS));
}

function trialText(r) {
  if (!r) return MODES[state.mode].miss;
  if (r.falseStart) return "Tjuvstart";
  const side = r.rightSide ? "riktig side" : "feil side";
  const drop = r.drop === null || r.drop === undefined ? "" : `, hoftene sank ${Math.round(r.drop * 100)} %`;
  return `${formatTime(r.time)}, ${side}${drop}`;
}

function renderTrials() {
  const series = state.series;
  const trials = series ? series.trials : [];
  $("trials-title").textContent = series ? `Forsøk ${trials.length} av ${series.total}` : "Forsøk";
  $("trials").replaceChildren(
    ...trials.map((r) => {
      const li = document.createElement("li");
      li.textContent = trialText(r);
      return li;
    }),
  );
  const avg = averageTime(trials);
  $("average").textContent = avg === null ? "" : `Snitt ${formatTime(avg)}`;
}

function showReaction() {
  const r = state.reaction;
  if (r.falseStart) {
    $("reaction").textContent = "Tjuvstart";
    setStatus("Tjuvstart. Stå i ro til ballen lyser, og prøv igjen.");
    return;
  }
  $("reaction").textContent = formatTime(r.time);
  const right = r.direction === state.cueSide;
  $("side").textContent = right ? "Riktig" : `Feil (${SIDE[r.direction]})`;
}

async function useCamera() {
  try {
    video.srcObject = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720 },
      audio: false,
    });
    await video.play();
    overlay.width = video.videoWidth;
    overlay.height = video.videoHeight;
    $("btn-camera").hidden = true;
    $("btn-reaction").hidden = false;
    $("count-wrap").hidden = false;
    $("modes").hidden = false;
    setStatus(MODES[state.mode].ready);
    state.looping = true;
    loop();
  } catch {
    setStatus("Fikk ikke tilgang til kameraet. Sjekk tillatelsen i nettleseren.");
  }
}

function cueBall() {
  clearResult();
  const side = Math.random() < 0.5 ? "left" : "right";
  cue.className = `cue cue-${side}`;
  cue.hidden = false;
  state.cueSide = side;
  state.cueT = now();
  setStatus(`${MODES[state.mode].go} Reaksjon ${state.series.trials.length + 1} av ${state.series.total}`);
  setTimeout(() => {
    cue.hidden = true;
  }, CUE_VISIBLE_MS);
}

function startSeries() {
  stopSeries();
  clearResult();
  state.series = { total: Number($("count").value), trials: [], timer: null };
  renderTrials();
  $("btn-reaction").hidden = true;
  $("btn-stop").hidden = false;
  $("count").disabled = true;
  for (const b of document.querySelectorAll("#modes button")) b.disabled = true;
  setStatus(`${MODES[state.mode].wait} Reaksjon 1 av ${state.series.total}.`);
  state.series.timer = setTimeout(cueBall, between(FIRST_CUE_MS));
}

// Ends the series but keeps its times on screen.
function stopSeries() {
  if (state.series) clearTimeout(state.series.timer);
  state.cueT = null;
  cue.hidden = true;
  $("btn-reaction").hidden = false;
  $("btn-stop").hidden = true;
  $("count").disabled = false;
  for (const b of document.querySelectorAll("#modes button")) b.disabled = false;
}

function setMode(mode) {
  state.mode = mode;
  for (const b of document.querySelectorAll("#modes button")) {
    b.setAttribute("aria-pressed", String(b.dataset.mode === mode));
  }
  $("drop-box").hidden = mode !== "dive";
  clearResult();
  if (state.looping) setStatus(MODES[mode].ready);
}

$("btn-camera").addEventListener("click", useCamera);
for (const b of document.querySelectorAll("#modes button")) {
  b.addEventListener("click", () => setMode(b.dataset.mode));
}
$("btn-reaction").addEventListener("click", startSeries);
$("btn-stop").addEventListener("click", () => {
  stopSeries();
  setStatus("Stoppet. Tidene står til du starter en ny serie.");
});

setStatus("Laster modellen …");
loadModel()
  .then((landmarker) => {
    state.landmarker = landmarker;
    setStatus("Klar. Trykk «Bruk kamera».");
    $("btn-camera").disabled = false;
  })
  .catch(() => setStatus("Modellen lastet ikke. Last siden på nytt."));

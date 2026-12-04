import {
  FilesetResolver,
  PoseLandmarker,
} from "./vendor/mediapipe/vision_bundle.mjs";
import {
  hipY,
  kneeAngle,
  lowestPoint,
  movementOnset,
  torsoCentre,
} from "./metrics.js";
import { drawCurve, drawPose } from "./skeleton.js";

const CURVE_WINDOW_S = 4;
const KEEP_S = 12;
const CUE_VISIBLE_MS = 900;
const RESULT_WINDOW_S = 2;

const $ = (id) => document.getElementById(id);
const video = $("video");
const overlay = $("overlay");
const curve = $("curve");
const stage = $("stage");
const cue = $("cue");
const status = $("status");

const state = {
  landmarker: null,
  mode: null,
  frames: new Map(),
  cueT: null,
  cueSide: null,
  result: null,
  looping: false,
};

function setStatus(text) {
  status.textContent = text;
}

function show(id, on) {
  $(id).hidden = !on;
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

function now() {
  return performance.now() / 1000;
}

function frameTime() {
  return state.mode === "camera" ? now() : video.currentTime;
}

function sortedFrames() {
  return [...state.frames.values()].sort((a, b) => a.t - b.t);
}

function resetMeasurements() {
  state.frames.clear();
  state.cueT = null;
  state.cueSide = null;
  state.result = null;
  renderResult();
}

function trimCameraFrames() {
  const cutoff = now() - KEEP_S;
  for (const [key, f] of state.frames) {
    if (f.t < cutoff) state.frames.delete(key);
  }
}

function sizeCanvases() {
  overlay.width = video.videoWidth;
  overlay.height = video.videoHeight;
  curve.width = curve.clientWidth * devicePixelRatio;
  curve.height = curve.clientHeight * devicePixelRatio;
}

function processFrame() {
  if (!state.landmarker || video.readyState < 2) return;
  const t = frameTime();
  const res = state.landmarker.detectForVideo(video, performance.now());
  const ctx = overlay.getContext("2d");
  ctx.clearRect(0, 0, overlay.width, overlay.height);
  const lm = res.landmarks[0];
  const frame = { t, centre: null, hipY: null, knee: null };
  if (lm) {
    drawPose(ctx, lm, overlay.width, overlay.height);
    frame.centre = torsoCentre(lm);
    frame.hipY = hipY(lm);
    frame.knee = kneeAngle(lm);
  }
  state.frames.set(Math.round(t * 1000), frame);
  if (state.mode === "camera") trimCameraFrames();

  $("knee").textContent = frame.knee === null ? "–" : `${Math.round(frame.knee)}°`;
  updateResult();
  // Freeze the curve around the cue once there is a result.
  const [from, to] = state.result
    ? [state.cueT - 1, state.cueT + CURVE_WINDOW_S - 1]
    : [t - CURVE_WINDOW_S, t];
  const frames = sortedFrames().filter((f) => f.t >= from && f.t <= to);
  drawCurve(curve.getContext("2d"), frames, curve.width, curve.height, {
    cue: state.cueT ?? undefined,
    onset: state.result?.onset !== undefined ? state.cueT + state.result.onset : undefined,
    lowest: state.result?.lowest,
  });
}

function loop() {
  if (!state.looping) return;
  processFrame();
  if ("requestVideoFrameCallback" in video) video.requestVideoFrameCallback(loop);
  else requestAnimationFrame(loop);
}

function startLoop() {
  if (state.looping) return;
  state.looping = true;
  loop();
}

function updateResult() {
  if (state.cueT === null || state.result) return;
  const frames = sortedFrames();
  const found = movementOnset(frames, state.cueT);
  if (!found) {
    if (state.mode === "camera" && now() - state.cueT > RESULT_WINDOW_S) {
      setStatus("Fant ingen bevegelse. Prøv igjen med hele kroppen i bildet.");
      state.cueT = null;
    }
    return;
  }
  if (found.falseStart) {
    state.result = { falseStart: true };
    renderResult();
    return;
  }
  // The camera view is mirrored, so flip direction to match what is shown.
  let direction = found.direction;
  if (state.mode === "camera") direction = direction === "left" ? "right" : "left";
  const lowest = lowestPoint(frames, state.cueT, state.cueT + RESULT_WINDOW_S);
  state.result = { ...found, direction, lowest };
  renderResult();
}

const SIDE = { left: "venstre", right: "høyre" };

function renderResult() {
  const r = state.result;
  if (r?.falseStart) {
    $("reaction").textContent = "Tjuvstart";
    $("direction").textContent = "–";
    $("lowest").textContent = "–";
    setStatus("Tjuvstart. Stå i ro til ballen kommer, og prøv igjen.");
    return;
  }
  $("reaction").textContent = r ? `${Math.round(r.onset * 1000)} ms` : "–";
  if (!r) {
    $("direction").textContent = "–";
    $("lowest").textContent = "–";
    return;
  }
  const side = SIDE[r.direction];
  $("direction").textContent =
    state.cueSide === null
      ? `Mot ${side}`
      : r.direction === state.cueSide
        ? `Riktig side (${side})`
        : `Feil side (${side})`;
  $("lowest").textContent = r.lowest
    ? `${Math.round((r.lowest.t - state.cueT) * 1000)} ms`
    : "–";
  setStatus(
    state.mode === "camera"
      ? "Ferdig. Trykk «Reaksjonstest» for et nytt forsøk."
      : "Ferdig. Marker et nytt skudd eller last opp en annen video.",
  );
}

async function useCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 1280, height: 720 },
      audio: false,
    });
    if (video.src) URL.revokeObjectURL(video.src);
    video.removeAttribute("src");
    video.controls = false;
    video.srcObject = stream;
    state.mode = "camera";
    stage.classList.add("mirrored");
    show("btn-reaction", true);
    show("btn-shot", false);
    resetMeasurements();
    await video.play();
    sizeCanvases();
    setStatus("Stå 2–3 meter fra kameraet så hele kroppen er med.");
    startLoop();
  } catch {
    setStatus("Fikk ikke tilgang til kameraet. Sjekk tillatelsen i nettleseren.");
  }
}

function useVideo(file) {
  const stream = video.srcObject;
  if (stream) stream.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
  if (video.src) URL.revokeObjectURL(video.src);
  video.src = URL.createObjectURL(file);
  video.controls = true;
  video.playbackRate = 0.5;
  state.mode = "video";
  stage.classList.remove("mirrored");
  show("btn-reaction", false);
  show("btn-shot", true);
  resetMeasurements();
  video.addEventListener(
    "loadeddata",
    () => {
      sizeCanvases();
      setStatus("Spill av til skuddet, pause og trykk «Marker skudd». Spill så videre.");
      startLoop();
    },
    { once: true },
  );
}

function reactionTest() {
  state.cueT = null;
  state.cueSide = null;
  state.result = null;
  renderResult();
  setStatus("Still deg i grunnstilling og vent på ballen …");
  const delay = 2000 + Math.random() * 2000;
  setTimeout(() => {
    const side = Math.random() < 0.5 ? "left" : "right";
    cue.className = `cue cue-${side}`;
    cue.hidden = false;
    state.cueSide = side;
    state.cueT = now();
    setStatus("Stup!");
    setTimeout(() => {
      cue.hidden = true;
    }, CUE_VISIBLE_MS);
  }, delay);
}

function markShot() {
  const t = video.currentTime;
  state.cueT = t;
  state.cueSide = null;
  state.result = null;
  renderResult();
  const before = sortedFrames().filter((f) => f.centre && f.t >= t - 0.3 && f.t <= t);
  setStatus(
    before.length < 3
      ? "Spill av et sekund før skuddet først, så modellen ser grunnstillingen."
      : "Skuddet er markert. Spill av videre for å måle.",
  );
}

$("btn-camera").addEventListener("click", useCamera);
$("file").addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (file) useVideo(file);
});
$("btn-reaction").addEventListener("click", reactionTest);
$("btn-shot").addEventListener("click", markShot);
$("btn-reset").addEventListener("click", () => {
  resetMeasurements();
  setStatus("Nullstilt.");
});
window.addEventListener("resize", () => {
  if (state.mode) sizeCanvases();
});

setStatus("Laster modellen …");
loadModel()
  .then((landmarker) => {
    state.landmarker = landmarker;
    setStatus("Klar. Velg kamera eller last opp en video.");
    $("btn-camera").disabled = false;
    $("file").disabled = false;
    $("btn-upload").setAttribute("aria-disabled", "false");
  })
  .catch(() => setStatus("Modellen lastet ikke. Last siden på nytt."));

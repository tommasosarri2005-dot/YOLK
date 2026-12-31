/**
 * L'animazione di apertura (intro/intro.mp4): l'uovo si rompe, cuoce e si entra nella padella.
 * Il video finisce con l'uovo sul nero; da lì l'uovo vola nella Home vera, già pronta sotto,
 * al posto di quello disegnato. Un tocco salta l'animazione.
 */
import { $ } from './dom.js';

const VIDEO_URL = 'intro/intro.mp4';
const EGG_URL = 'intro/egg.webp';
const VIDEO = { width: 1170, height: 2532 };
/** Dove si trova l'uovo nell'ultima immagine del video, in pixel del video. */
const VIDEO_EGG = {
  left: 675,
  top: 513,
  width: 406,
  yolkX: 191.56,
  yolkY: 214.76,
  yolkRadius: 74.63,
};
/** Il tuorlo nel disegno di `views/egg.js`, in parti della sua larghezza: è al centro. */
const YOLK_SHARE = 25 / 116;

const LAND_AT_SECONDS = 2.9;
const FLIGHT_MS = 260;
const FADE_MS = 200;
const MAX_WAIT_MS = 2500;
const MAX_TOTAL_MS = 6500;

/** Riserva, se la lettura a pezzi non funziona: si scarica il video per intero. */
async function playWholeFile(video) {
  const response = await fetch(VIDEO_URL);
  if (!response.ok) throw new Error('Video non disponibile');
  const file = new Blob([await response.arrayBuffer()], { type: 'video/mp4' });
  video.src = URL.createObjectURL(file);
  await video.play();
}

function playVideo(video) {
  video.src = VIDEO_URL;
  return video.play().catch((error) => {
    // "NotAllowed" è il Risparmio energetico: riprovare non serve.
    if (error.name === 'NotAllowedError') throw error;
    return playWholeFile(video);
  });
}

function createVideo() {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  return video;
}

function createEgg() {
  const egg = new Image(VIDEO_EGG.width);
  egg.src = EGG_URL;
  egg.className = 'intro-egg';
  return egg;
}

const moveTo = (x, y, scale) => `translate(${x}px, ${y}px) scale(${scale})`;

/** L'uovo com'è nell'ultima immagine del video, che riempie lo schermo tagliando i bordi. */
function eggInVideo(intro) {
  const { width, height } = intro.getBoundingClientRect();
  const scale = Math.max(width / VIDEO.width, height / VIDEO.height);
  const left = (width - VIDEO.width * scale) / 2 + VIDEO_EGG.left * scale;
  const top = (height - VIDEO.height * scale) / 2 + VIDEO_EGG.top * scale;
  return moveTo(left, top, scale);
}

/** L'uovo con il tuorlo sopra quello disegnato nella Home. */
function eggInPage(target) {
  const { left, top, width, height } = target.getBoundingClientRect();
  const scale = (width * YOLK_SHARE) / VIDEO_EGG.yolkRadius;
  const x = left + width / 2 - VIDEO_EGG.yolkX * scale;
  const y = top + height / 2 - VIDEO_EGG.yolkY * scale;
  return moveTo(x, y, scale);
}

/** Fa volare l'uovo dal video alla Home, che intanto appare. */
async function landEgg(intro, egg, target) {
  const flight = [{ transform: eggInVideo(intro) }, { transform: eggInPage(target) }];
  egg.style.transform = flight[1].transform;
  intro.replaceChildren(egg);
  document.documentElement.classList.add('is-landing');
  await egg.animate(flight, {
    duration: FLIGHT_MS,
    easing: 'cubic-bezier(0.22, 0.61, 0.36, 1)',
  }).finished;
}

/** @returns {Promise<void>} si risolve quando l'animazione è finita (subito, se non c'è) */
export function playIntro() {
  const root = document.documentElement;
  const intro = $('#intro');
  if (!root.classList.contains('is-opening')) {
    intro.remove();
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    const video = createVideo();
    const egg = createEgg();
    let isLeaving = false;

    const remove = () => {
      clearTimeout(waitTimer);
      clearTimeout(totalTimer);
      document.removeEventListener('visibilitychange', onHidden);
      root.classList.remove('is-opening', 'is-landing', 'is-entering');
      intro.remove();
      URL.revokeObjectURL(video.src);
      video.removeAttribute('src');
      resolve();
    };
    const leave = () => {
      if (isLeaving) return;
      isLeaving = true;
      root.classList.add('is-entering');
      setTimeout(remove, FADE_MS);
    };
    const land = async () => {
      const target = $('#app .featured .egg');
      if (isLeaving || !target || !egg.complete || !egg.naturalWidth) {
        leave();
        return;
      }
      isLeaving = true;
      await landEgg(intro, egg, target).catch(() => {});
      root.classList.add('is-entering');
      setTimeout(remove, FADE_MS);
    };
    // Se si esce a metà, al ritorno si trova direttamente l'app.
    const onHidden = () => document.hidden && remove();
    // Con il Risparmio energetico iOS può rifiutarsi di far partire il video.
    const waitTimer = setTimeout(leave, MAX_WAIT_MS);
    const totalTimer = setTimeout(leave, MAX_TOTAL_MS);

    video.addEventListener('timeupdate', () => {
      if (video.currentTime > 0) video.classList.add('is-visible');
    });
    video.addEventListener('playing', () => {
      clearTimeout(waitTimer);
      const watchEnd = () => {
        if (isLeaving) return;
        if (video.currentTime >= LAND_AT_SECONDS) land();
        else requestAnimationFrame(watchEnd);
      };
      watchEnd();
    });
    video.addEventListener('ended', land);
    intro.addEventListener('click', leave);
    document.addEventListener('visibilitychange', onHidden);

    intro.append(video);
    playVideo(video)
      .then(() => video.addEventListener('error', leave))
      .catch(leave);
  });
}

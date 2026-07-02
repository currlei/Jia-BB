// ===================== SOUND EFFECTS =====================
const MagicalSoundEngine = (() => {
  let audioCtx = null;
  let isMuted = false;

  function initContext() {
    if (!window.AudioContext && !window.webkitAudioContext) return null;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    return audioCtx;
  }

  ['click', 'touchstart'].forEach(evt => {
    window.addEventListener(evt, () => initContext(), { once: true, passive: true });
  });

  function playSynthSparkle(ctx, now, frequencies, duration, type = 'sine') {
    frequencies.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.detune.setValueAtTime((idx % 2 === 0 ? 8 : -8), now);
      gainNode.gain.setValueAtTime(0.0001, now);
      gainNode.gain.linearRampToValueAtTime(0.06 / frequencies.length, now + 0.02);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.05);
    });
  }

  return {
    triggerSealBurst() {
      if (isMuted) return;
      const ctx = initContext(); if (!ctx) return;
      const now = ctx.currentTime;
      playSynthSparkle(ctx, now, [261.63, 329.63, 392.00], 0.7, 'triangle');
      setTimeout(() => {
        playSynthSparkle(ctx, ctx.currentTime, [523.25, 659.25, 783.99, 1046.50], 0.9, 'sine');
      }, 150);
    },
    triggerParchmentRoll() {
      if (isMuted) return;
      const ctx = initContext(); if (!ctx) return;
      const now = ctx.currentTime;
      const sweepOsc = ctx.createOscillator();
      const sweepGain = ctx.createGain();
      sweepOsc.type = 'triangle';
      sweepOsc.frequency.setValueAtTime(180, now);
      sweepOsc.frequency.exponentialRampToValueAtTime(587.33, now + 0.5);
      sweepGain.gain.setValueAtTime(0.08, now);
      sweepGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      sweepOsc.connect(sweepGain);
      sweepGain.connect(ctx.destination);
      sweepOsc.start(now);
      sweepOsc.stop(now + 0.6);
    },
    triggerUIPillClick() {
      const ctx = initContext(); if (!ctx) return;
      playSynthSparkle(ctx, ctx.currentTime, [880, 1174.66], 0.25, 'sine');
    }
  };
})();

// ===================== PARTICLE CANVAS =====================
const AtmosphericEngine = (() => {
  const canvas = document.getElementById('atmosphereCanvas');
  if (!canvas) return { triggerBurst() {} };
  const ctx = canvas.getContext('2d');

  let particles = [];
  let mouse = { x: -1000, y: -1000, targetX: 0, targetY: 0 };
  let width = 0, height = 0;

  function syncSize() {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
  window.addEventListener('resize', syncSize);
  syncSize();

  window.addEventListener('mousemove', (e) => {
    mouse.targetX = e.clientX; mouse.targetY = e.clientY;
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (e.touches.length > 0) {
      mouse.targetX = e.touches[0].clientX;
      mouse.targetY = e.touches[0].clientY;
    }
  }, { passive: true });

  const COLORS = ['#F0D080', '#E8B870', '#F5E4A8', '#DEB8C8', '#C4A0D0'];

  class Particle {
    constructor(isBurst = false, bx = 0, by = 0) {
      this.reset(isBurst, bx, by);
    }
    reset(isBurst, bx, by) {
      this.isBurst = isBurst;
      this.x = isBurst ? bx : Math.random() * width;
      this.y = isBurst ? by : Math.random() * height;
      if (isBurst) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 4 + 1.5;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.size = Math.random() * 2.8 + 0.8;
        this.life = 1.0;
        this.decay = Math.random() * 0.02 + 0.012;
      } else {
        this.vx = (Math.random() - 0.5) * 0.35;
        this.vy = -(Math.random() * 0.35 + 0.08);
        this.size = Math.random() * 1.6 + 0.4;
        this.life = Math.random() * 0.5 + 0.35;
        this.decay = 0.0008 + Math.random() * 0.0005;
      }
      this.color = COLORS[Math.floor(Math.random() * COLORS.length)];
      this.driftPhase = Math.random() * 100;
    }
    update() {
      if (this.isBurst) {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.018;
        this.life -= this.decay;
      } else {
        this.driftPhase += 0.012;
        this.x += this.vx + Math.sin(this.driftPhase) * 0.12;
        this.y += this.vy;
        const dx = this.x - mouse.x, dy = this.y - mouse.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        if (dist < 120) {
          const push = (120 - dist) * 0.0015;
          this.x += (dx / dist) * push;
          this.y += (dy / dist) * push;
        }
        if (this.y < -10 || this.x < -10 || this.x > width + 10 || this.life <= 0) {
          this.reset(false);
          this.y = height + 5;
          this.life = Math.random() * 0.5 + 0.35;
        }
      }
    }
    draw() {
      ctx.save();
      ctx.globalAlpha = Math.max(0, this.life * 0.75);
      ctx.fillStyle = this.color;
      ctx.shadowBlur = this.isBurst ? 8 : 12;
      ctx.shadowColor = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const totalAmbient = Math.min(60, Math.floor(width * 0.10));
  for (let i = 0; i < totalAmbient; i++) particles.push(new Particle(false));

  function loop() {
    mouse.x += (mouse.targetX - mouse.x) * 0.07;
    mouse.y += (mouse.targetY - mouse.y) * 0.07;
    ctx.clearRect(0, 0, width, height);
    particles = particles.filter(p => !p.isBurst || p.life > 0);
    while (particles.filter(p => !p.isBurst).length < totalAmbient) {
      particles.push(new Particle(false));
    }
    particles.forEach(p => { p.update(); p.draw(); });
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  return {
    triggerBurst(x, y) {
      for (let k = 0; k < 80; k++) particles.push(new Particle(true, x, y));
    }
  };
})();

// ===================== ENVELOPE SEQUENCER =====================
const EnvelopeSequencer = (() => {
  const stageViewport     = document.getElementById('stageViewport');
  const envelopeContainer = document.getElementById('envelopeContainer');
  const billButton        = document.getElementById('billButton');
  const lockHint          = document.getElementById('lockHint');
  const magicShockwave    = document.getElementById('magicShockwave');
  const luxuryParchment   = document.getElementById('luxuryParchment');
  let triggered = false;

  function runSequence() {
    if (triggered) return;
    triggered = true;

    const rect = billButton.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;
    const midY = rect.top  + rect.height / 2;

    billButton.setAttribute('aria-expanded', 'true');
    MagicalSoundEngine.triggerSealBurst();
    AtmosphericEngine.triggerBurst(midX, midY);

    // Phase 1 — shatter seal
    if (lockHint) lockHint.style.opacity = '0';
    billButton.classList.add('shattered');
    magicShockwave.style.left = `${midX}px`;
    magicShockwave.style.top  = `${midY}px`;
    magicShockwave.classList.add('triggered');

    // Phase 2 — open flap
    setTimeout(() => envelopeContainer.classList.add('flap-open'), 550);

    // Phase 3 — levitate away
    setTimeout(() => {
      envelopeContainer.classList.add('levitate-away');
      stageViewport.classList.add('darken-backdrop');
    }, 1250);

    // Phase 4 — show content
    // Set display:block first (forces layout), THEN add the class that triggers
    // the opacity/transform transition on the next paint cycle.
    setTimeout(() => {
      stageViewport.style.display = 'none';
      luxuryParchment.style.display = 'block';
      MagicalSoundEngine.triggerParchmentRoll();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          luxuryParchment.classList.add('active-unrolled');
          // Scroll to top so the card isn't hidden under the fixed header on mobile
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });
    }, 2000);
  }

  billButton.addEventListener('click', runSequence);
  billButton.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); runSequence(); }
  });
})();

// ===================== SCROLL REVEAL =====================
document.addEventListener('DOMContentLoaded', () => {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });

  document.querySelectorAll('.fade-in-section').forEach(el => observer.observe(el));
});

// ===================== FORM =====================
document.querySelectorAll('#attendGroup .pill-node').forEach(pill => {
  pill.addEventListener('click', () => {
    MagicalSoundEngine.triggerUIPillClick();
    document.querySelectorAll('#attendGroup .pill-node').forEach(p => p.classList.remove('selected'));
    pill.classList.add('selected');
    const radio = pill.querySelector('input');
    if (radio) radio.checked = true;

    // Animated show/hide of guest count row
    const countRow = document.getElementById('guestCountRow');
    if (countRow) {
      if (radio.value === 'no') {
        countRow.classList.add('hidden');
      } else {
        countRow.classList.remove('hidden');
      }
    }
  });
});

// ===================== RSVP SUBMISSION =====================
// Google Apps Script endpoint — replace with your deployed web app URL if changed
const RSVP_ENDPOINT_URL = 'https://script.google.com/macros/s/AKfycbysQX8sPEUMyDG03tFNkW2zkeBVzpkKJTgqI1ROKTdr2sJutkul-FB-v1ZGibaL_De9Fg/exec';

const rsvpForm    = document.getElementById('rsvpForm');
const rsvpSuccess = document.getElementById('rsvpSuccess');
const rsvpError   = document.getElementById('rsvpError');

rsvpForm.addEventListener('submit', (e) => {
  e.preventDefault();

  // Validate an attendance option is picked
  const attending = rsvpForm.querySelector('input[name="attending"]:checked');
  if (!attending) {
    if (rsvpError) {
      rsvpError.textContent = 'Please let us know if you can make it.';
      rsvpError.style.display = 'block';
    }
    return;
  }

  const fd = new FormData(rsvpForm);
  const payload = {
    timestamp:  new Date().toISOString(),
    guestName:  (fd.get('guestName') || '').trim(),
    attending:  fd.get('attending') || '',
    guestCount: fd.get('guestCount') || '1',
    guestNote:  (fd.get('guestNote') || '').trim(),
    source:     'Seven Blue Bills Story'
  };

  const btn = rsvpForm.querySelector('.submit-btn');
  if (btn) { btn.disabled = true; btn.querySelector('span').textContent = 'Sending…'; }
  if (rsvpError) rsvpError.style.display = 'none';

  const isMock = !RSVP_ENDPOINT_URL || RSVP_ENDPOINT_URL.includes('PASTE_YOUR');
  if (isMock) {
    setTimeout(() => {
      rsvpForm.style.display = 'none';
      rsvpSuccess.style.display = 'block';
    }, 800);
    return;
  }

  // mode: 'no-cors' ensures the request goes through even when GAS redirects.
  // The response will be opaque, so we can't read it — but the data lands in the sheet.
  fetch(RSVP_ENDPOINT_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  })
  .then(() => {
    rsvpForm.style.display = 'none';
    rsvpSuccess.style.display = 'block';
  })
  .catch(() => {
    if (btn) { btn.disabled = false; btn.querySelector('span').textContent = 'Send My RSVP'; }
    if (rsvpError) {
      rsvpError.textContent = 'Something went wrong. Please check your connection and try again.';
      rsvpError.style.display = 'block';
    }
  });
});
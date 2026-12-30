/**
 * Bộ hiệu ứng âm thanh nhà xưởng v5.3 (Web Audio API thuần, 0 file ngoài)
 * Hỗ trợ bật/tắt riêng từng kênh trong Cài đặt:
 * - tiếng "ting" khi giao đúng hạn & tiếng trầm khi trễ
 * - tiếng báo đơn mới & sự cố bất ngờ
 * - tiếng máy in chạy rì rì nhẹ nhàng theo nhịp xưởng
 */
window.HTSound = (() => {
  const PREF_KEY = 'printmaster_sound_prefs_v53';
  let ctx = null;
  let humTimer = null;

  let prefs = {
    master: true,
    delivery: true, // Ting giao đúng hạn / trầm khi trễ
    alerts: true,   // Báo đơn mới, bộ đàm & sự cố
    hum: false      // Tiếng máy chạy rì rì (mặc định tắt để người chơi bật khi muốn nghe không khí xưởng)
  };

  try {
    const saved = localStorage.getItem(PREF_KEY);
    if (saved) prefs = { ...prefs, ...JSON.parse(saved) };
  } catch (e) {}

  function savePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {}
  }

  function ensureCtx() {
    if (!prefs.master) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.05, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    try {
      const now = c.currentTime + delay;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch (e) {}
  }

  // Nhịp máy in chạy rì rì nhẹ nhàng khi có máy đang chạy
  function pulseMachineHum(runningCount = 1) {
    if (!prefs.master || !prefs.hum || runningCount <= 0) return;
    const c = ensureCtx();
    if (!c) return;
    const baseFreq = 72 + Math.min(4, runningCount) * 6;
    tone(baseFreq, 0.22, 'triangle', 0.016, 0);
    tone(baseFreq * 1.5, 0.09, 'sine', 0.009, 0.11);
  }

  return {
    getPrefs: () => ({ ...prefs }),
    isEnabled: () => prefs.master,
    toggle: () => {
      prefs.master = !prefs.master;
      savePrefs();
      return prefs.master;
    },
    setChannel: (key, val) => {
      if (key in prefs) {
        prefs[key] = !!val;
        savePrefs();
      }
      return { ...prefs };
    },
    setEnabled: (v) => { prefs.master = !!v; savePrefs(); },
    playTap: () => {
      if (!prefs.master) return;
      tone(580, 0.06, 'triangle', 0.045);
      tone(820, 0.07, 'sine', 0.035, 0.045);
    },
    playRadio: () => {
      if (!prefs.master || !prefs.alerts) return;
      tone(880, 0.055, 'square', 0.02);
      tone(1140, 0.065, 'square', 0.016, 0.065);
    },
    playNewOrder: () => {
      if (!prefs.master || !prefs.alerts) return;
      tone(660, 0.07, 'sine', 0.04, 0);
      tone(880, 0.09, 'sine', 0.04, 0.07);
    },
    playSuccess: () => {
      if (!prefs.master || !prefs.delivery) return;
      tone(523.25, 0.09, 'sine', 0.055, 0);
      tone(659.25, 0.09, 'sine', 0.055, 0.08);
      tone(783.99, 0.16, 'sine', 0.06, 0.16);
    },
    playLate: () => {
      if (!prefs.master || !prefs.delivery) return;
      tone(220, 0.16, 'triangle', 0.055, 0);
      tone(174.6, 0.24, 'sawtooth', 0.04, 0.15);
    },
    playWarn: () => {
      if (!prefs.master || !prefs.alerts) return;
      tone(330, 0.11, 'sawtooth', 0.036, 0);
      tone(262, 0.15, 'sawtooth', 0.036, 0.11);
    },
    tickHum: (runningCount, isPaused) => {
      if (isPaused || !prefs.master || !prefs.hum || runningCount <= 0) return;
      const now = performance.now();
      if (!humTimer || now - humTimer > 420) {
        humTimer = now;
        pulseMachineHum(runningCount);
      }
    }
  };
})();

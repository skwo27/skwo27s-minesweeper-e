const colors = ["#ff2366", "#ff8a00", "#ffdd00", "#09d891", "#007bff", "#822bff", "#ffffff"];

export function burstConfetti() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (reduced.matches) return;

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { innerWidth: width, innerHeight: height } = window;
  const scale = Math.min(window.devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.className = "confetti";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  ctx.scale(scale, scale);

  const pieces = Array.from({length: width < 700 ? 90 : 170}, (_, i) => ({
    right: i % 2 === 1,
    reach: width * (0.06 + Math.random() * 0.88),
    lift: height * (0.85 + Math.random() * 0.64),
    fall: height * (0.48 + Math.random() * 0.18),
    angle: Math.random() * Math.PI * 2,
    spin: (Math.random() - 0.5) * 14,
    size: 7 + Math.random() * 8,
    color: colors[i % colors.length],
  }));
  const start = performance.now();
  let frame: number;
  function stop() {
    cancelAnimationFrame(frame);
    reduced.removeEventListener("change", stop);
    canvas.remove();
  }
  const draw = (now: number) => {
    const t = Math.max(0, (now - start) / 1000);
    if (t >= 3.5) return stop();
    ctx.clearRect(0, 0, width, height);
    ctx.globalAlpha = Math.min(1, (3.5 - t) * 2);
    // Air drag slows the launch from both sides, then the paper flutters down.
    const travel = 1 - Math.exp(-2.5 * t);
    const rise = 1 - Math.exp(-3.4 * t);
    for (const p of pieces) {
      const distance = p.reach * travel + 16 * Math.sin(t * 5 + p.angle);
      const y = height * 0.79 - p.lift * rise + p.fall * t;
      const flip = Math.cos(t * 10 + p.angle);
      ctx.save();
      ctx.translate(p.right ? width - distance : distance, y);
      ctx.rotate(p.angle + t * p.spin);
      ctx.scale(1, flip);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -3, p.size, 6);
      ctx.fillStyle = flip > 0 ? "#ffffff90" : "#00000040";
      ctx.fillRect(-p.size / 2, -3, p.size, 1.5);
      ctx.restore();
    }
    frame = requestAnimationFrame(draw);
  };
  reduced.addEventListener("change", stop);
  frame = requestAnimationFrame(draw);
  return stop;
}

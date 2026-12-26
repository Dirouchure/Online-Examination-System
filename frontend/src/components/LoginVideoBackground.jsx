import { useEffect, useRef } from 'react';

const THEME_PALETTES = {
  ocean: {
    bgTop: '#061533',
    bgMid: '#0f2d6b',
    bgBottom: '#1d4ed8',
    glow1: 'rgba(56, 189, 248, 0.45)',
    glow2: 'rgba(99, 102, 241, 0.40)',
    wave1: 'rgba(14, 165, 233, 0.38)',
    wave2: 'rgba(59, 130, 246, 0.34)',
    wave3: 'rgba(99, 102, 241, 0.30)',
    wave4: 'rgba(125, 211, 252, 0.24)',
    particle: 'rgba(186, 230, 253, 0.92)',
    line: 'rgba(125, 211, 252, 0.26)',
    streak: 'rgba(186, 230, 253, 0.85)',
  },
  neon: {
    bgTop: '#030712',
    bgMid: '#090f24',
    bgBottom: '#1e1b4b',
    glow1: 'rgba(6, 182, 212, 0.48)',
    glow2: 'rgba(168, 85, 247, 0.42)',
    wave1: 'rgba(6, 182, 212, 0.38)',
    wave2: 'rgba(99, 102, 241, 0.34)',
    wave3: 'rgba(168, 85, 247, 0.28)',
    wave4: 'rgba(34, 211, 238, 0.22)',
    particle: 'rgba(103, 232, 249, 0.95)',
    line: 'rgba(34, 211, 238, 0.3)',
    streak: 'rgba(103, 232, 249, 0.9)',
  },
  royal: {
    bgTop: '#240b4c',
    bgMid: '#581c87',
    bgBottom: '#be185d',
    glow1: 'rgba(244, 114, 182, 0.48)',
    glow2: 'rgba(251, 146, 60, 0.38)',
    wave1: 'rgba(236, 72, 153, 0.36)',
    wave2: 'rgba(168, 85, 247, 0.34)',
    wave3: 'rgba(249, 115, 22, 0.26)',
    wave4: 'rgba(244, 114, 182, 0.24)',
    particle: 'rgba(253, 186, 220, 0.92)',
    line: 'rgba(244, 114, 182, 0.28)',
    streak: 'rgba(253, 224, 71, 0.8)',
  },
};

export default function LoginVideoBackground({ theme = 'ocean' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    let animId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const mouse = { x: width * 0.5, y: height * 0.5 };

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const handleMouseMove = (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('mousemove', handleMouseMove);

    const particles = Array.from({ length: 85 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 3.4 + 1.4,
      vx: (Math.random() - 0.5) * 2.1,
      vy: (Math.random() - 0.5) * 1.8,
      pulse: Math.random() * Math.PI * 2,
    }));

    const streaks = Array.from({ length: 7 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      len: Math.random() * 140 + 90,
      speed: Math.random() * 4.5 + 3.5,
      angle: Math.PI / 5 + (Math.random() - 0.5) * 0.2,
    }));

    let t = 0;
    const palette = THEME_PALETTES[theme] || THEME_PALETTES.ocean;

    const drawWave = (color, amp, freq, speed, yBase) => {
      ctx.beginPath();
      ctx.moveTo(0, height);
      for (let x = 0; x <= width + 20; x += 16) {
        const y =
          height * yBase +
          Math.sin(x * freq + t * speed) * amp +
          Math.cos(x * freq * 0.65 - t * speed * 1.15) * (amp * 0.55);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    const render = () => {
      t += 0.038;

      const bgGrad = ctx.createLinearGradient(0, 0, width, height);
      bgGrad.addColorStop(0, palette.bgTop);
      bgGrad.addColorStop(0.55, palette.bgMid);
      bgGrad.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      // Moving radial light spotlights
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const spot1X = width * (0.3 + Math.sin(t * 0.7) * 0.25);
      const spot1Y = height * (0.35 + Math.cos(t * 0.55) * 0.2);
      const rad1 = ctx.createRadialGradient(spot1X, spot1Y, 10, spot1X, spot1Y, Math.max(width, height) * 0.45);
      rad1.addColorStop(0, palette.glow1);
      rad1.addColorStop(1, 'transparent');
      ctx.fillStyle = rad1;
      ctx.fillRect(0, 0, width, height);

      const spot2X = width * (0.7 + Math.cos(t * 0.6) * 0.24);
      const spot2Y = height * (0.6 + Math.sin(t * 0.8) * 0.22);
      const rad2 = ctx.createRadialGradient(spot2X, spot2Y, 10, spot2X, spot2Y, Math.max(width, height) * 0.42);
      rad2.addColorStop(0, palette.glow2);
      rad2.addColorStop(1, 'transparent');
      ctx.fillStyle = rad2;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // Dynamic multi-layer waves across the viewport
      drawWave(palette.wave1, 78, 0.004, 1.3, 0.28);
      drawWave(palette.wave2, 68, 0.0052, -1.1, 0.48);
      drawWave(palette.wave3, 62, 0.0065, 1.45, 0.66);
      drawWave(palette.wave4, 48, 0.008, -1.35, 0.82);

      // Sweeping diagonal light streaks (video motion feel)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const s of streaks) {
        s.x += Math.cos(s.angle) * s.speed;
        s.y += Math.sin(s.angle) * s.speed;
        if (s.x > width + s.len || s.y > height + s.len) {
          s.x = Math.random() * width * 0.7 - 150;
          s.y = -80 - Math.random() * 140;
        }
        const ex = s.x - Math.cos(s.angle) * s.len;
        const ey = s.y - Math.sin(s.angle) * s.len;
        const sGrad = ctx.createLinearGradient(s.x, s.y, ex, ey);
        sGrad.addColorStop(0, palette.streak);
        sGrad.addColorStop(1, 'transparent');
        ctx.strokeStyle = sGrad;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      }
      ctx.restore();

      // Fast glowing particles + constellation mesh + mouse interaction
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.pulse += 0.06;

        if (p.x < 0) p.x = width;
        if (p.x > width) p.x = 0;
        if (p.y < 0) p.y = height;
        if (p.y > height) p.y = 0;

        const mdx = mouse.x - p.x;
        const mdy = mouse.y - p.y;
        const mDist = Math.hypot(mdx, mdy);
        if (mDist < 170) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = palette.line;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }

        const glowR = p.r + Math.sin(p.pulse) * 1.1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.8, glowR), 0, Math.PI * 2);
        ctx.fillStyle = palette.particle;
        ctx.fill();

        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 145) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle = palette.line;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, [theme]);

  return (
    <div className="login-video-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="login-video-canvas" />
      <div className="login-video-vignette" />
    </div>
  );
}

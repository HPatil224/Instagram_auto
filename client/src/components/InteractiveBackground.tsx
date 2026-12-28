import { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  size: number;
  accent: boolean;
}

export function InteractiveBackground() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let particles: Particle[] = [];

    const pointer = { x: -9999, y: -9999, active: false };
    const glow = { x: width * 0.5, y: height * 0.35 };

    function buildGrid() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const spacing = 46;
      const cols = Math.ceil(width / spacing) + 1;
      const rows = Math.ceil(height / spacing) + 1;
      const next: Particle[] = [];

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const ox = c * spacing + (r % 2 === 0 ? 0 : spacing * 0.5);
          const oy = r * spacing;
          next.push({
            x: ox,
            y: oy,
            originX: ox,
            originY: oy,
            vx: 0,
            vy: 0,
            size: (r + c) % 5 === 0 ? 1.7 : 1.15,
            accent: (r * 7 + c * 3) % 11 === 0,
          });
        }
      }
      particles = next;
    }

    function onMouseMove(e: MouseEvent) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }

    function onMouseLeave() {
      pointer.active = false;
    }

    function render(time: number) {
      ctx!.clearRect(0, 0, width, height);

      // Smoothly follow cursor for subtle ambient spotlight
      const targetGlowX = pointer.active ? pointer.x : width * 0.5 + Math.sin(time * 0.0003) * 120;
      const targetGlowY = pointer.active ? pointer.y : height * 0.35 + Math.cos(time * 0.00025) * 80;
      glow.x += (targetGlowX - glow.x) * 0.08;
      glow.y += (targetGlowY - glow.y) * 0.08;

      const radial = ctx!.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, 340);
      radial.addColorStop(0, 'rgba(240, 100, 62, 0.11)');
      radial.addColorStop(0.45, 'rgba(245, 158, 11, 0.045)');
      radial.addColorStop(1, 'rgba(9, 9, 11, 0)');
      ctx!.fillStyle = radial;
      ctx!.fillRect(0, 0, width, height);

      const radius = 155;
      const radiusSq = radius * radius;

      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < radiusSq && distSq > 0.01) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / radius) * 3.1;
            p.vx += (dx / dist) * force;
            p.vy += (dy / dist) * force;
          }
        }

        // Subtle ambient drift + spring back to grid origin
        const driftX = Math.sin(time * 0.0008 + p.originY * 0.015) * 2.2;
        const driftY = Math.cos(time * 0.0007 + p.originX * 0.015) * 2.2;
        p.vx += (p.originX + driftX - p.x) * 0.055;
        p.vy += (p.originY + driftY - p.y) * 0.055;
        p.vx *= 0.84;
        p.vy *= 0.84;
        p.x += p.vx;
        p.y += p.vy;

        // Brighten & connect particles near cursor disturbance
        const dCursor = pointer.active
          ? Math.hypot(p.x - pointer.x, p.y - pointer.y)
          : 9999;
        const proximity = Math.max(0, 1 - dCursor / 210);

        if (proximity > 0.15) {
          ctx!.beginPath();
          ctx!.moveTo(p.x, p.y);
          ctx!.lineTo(p.originX, p.originY);
          ctx!.strokeStyle = p.accent
            ? `rgba(245, 158, 11, ${proximity * 0.35})`
            : `rgba(240, 100, 62, ${proximity * 0.25})`;
          ctx!.lineWidth = 0.8;
          ctx!.stroke();
        }

        ctx!.beginPath();
        ctx!.arc(p.x, p.y, p.size + proximity * 1.4, 0, Math.PI * 2);
        if (p.accent || proximity > 0.35) {
          ctx!.fillStyle = `rgba(240, 100, 62, ${0.18 + proximity * 0.68})`;
        } else {
          ctx!.fillStyle = `rgba(250, 250, 250, ${0.09 + proximity * 0.32})`;
        }
        ctx!.fill();
      }

      animId = requestAnimationFrame(render);
    }

    buildGrid();
    window.addEventListener('resize', buildGrid);
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('mouseleave', onMouseLeave);
    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', buildGrid);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseleave', onMouseLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0"
    />
  );
}

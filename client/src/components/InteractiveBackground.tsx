import { useEffect, useRef } from 'react';

type NodeKind = 'dot' | 'ring' | 'heart' | 'plane';

interface BgNode {
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number;
  vy: number;
  size: number;
  hue: 'purple' | 'pink' | 'orange';
  kind: NodeKind;
  phase: number;
}

const RGB: Record<BgNode['hue'], string> = {
  purple: '131, 58, 180',
  pink: '225, 48, 108',
  orange: '247, 119, 55',
};

function drawMiniHeart(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.55);
  ctx.bezierCurveTo(x - r * 1.1, y - r * 0.15, x - r * 0.65, y - r * 0.95, x, y - r * 0.35);
  ctx.bezierCurveTo(x + r * 0.65, y - r * 0.95, x + r * 1.1, y - r * 0.15, x, y + r * 0.55);
  ctx.stroke();
}

function drawMiniPlane(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y - r * 0.7);
  ctx.lineTo(x - r * 0.9, y - r * 0.1);
  ctx.lineTo(x - r * 0.1, y + r * 0.2);
  ctx.lineTo(x + r * 0.35, y + r * 0.9);
  ctx.closePath();
  ctx.stroke();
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
    let nodes: BgNode[] = [];
    let cols = 0;
    let rows = 0;

    const pointer = { x: -9999, y: -9999, active: false };
    const glow = { x: width * 0.5, y: height * 0.32 };

    function buildGrid() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      const spacing = 58;
      cols = Math.ceil(width / spacing) + 1;
      rows = Math.ceil(height / spacing) + 1;
      const next: BgNode[] = [];
      const hues: BgNode['hue'][] = ['purple', 'pink', 'orange'];

      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const ox = c * spacing + (r % 2 === 0 ? 0 : spacing * 0.48);
          const oy = r * spacing;
          const hash = r * 17 + c * 31;
          let kind: NodeKind = 'dot';
          if (hash % 23 === 0) kind = 'heart';
          else if (hash % 29 === 0) kind = 'plane';
          else if (hash % 13 === 0) kind = 'ring';

          next.push({
            x: ox,
            y: oy,
            originX: ox,
            originY: oy,
            vx: 0,
            vy: 0,
            size: kind === 'dot' ? ((r + c) % 4 === 0 ? 2.4 : 1.7) : 5.2,
            hue: hues[(r + c) % hues.length],
            kind,
            phase: (r * 0.6 + c * 0.4) % (Math.PI * 2),
          });
        }
      }
      nodes = next;
    }

    function onMouseMove(e: MouseEvent) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    }

    function onMouseLeave() {
      pointer.active = false;
    }

    function connectIfNear(a: BgNode, bIdx: number, radiusMax: number, proxA: number) {
      const b = nodes[bIdx];
      if (!b) return;
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist > radiusMax) return;
      const alpha = proxA * (1 - dist / radiusMax) * 0.34;
      if (alpha <= 0.015) return;

      ctx!.beginPath();
      ctx!.moveTo(a.x, a.y);
      ctx!.lineTo(b.x, b.y);
      ctx!.strokeStyle = `rgba(${RGB[a.hue]}, ${alpha})`;
      ctx!.lineWidth = 1;
      ctx!.stroke();
    }

    function render(time: number) {
      ctx!.clearRect(0, 0, width, height);

      const targetX = pointer.active ? pointer.x : width * 0.5 + Math.sin(time * 0.00035) * 140;
      const targetY = pointer.active ? pointer.y : height * 0.35 + Math.cos(time * 0.00028) * 90;
      glow.x += (targetX - glow.x) * 0.1;
      glow.y += (targetY - glow.y) * 0.1;

      // Soft Instagram gradient spotlight following cursor smoothly
      const radial = ctx!.createRadialGradient(glow.x, glow.y, 0, glow.x, glow.y, 320);
      radial.addColorStop(0, 'rgba(225, 48, 108, 0.12)');
      radial.addColorStop(0.45, 'rgba(131, 58, 180, 0.065)');
      radial.addColorStop(0.75, 'rgba(247, 119, 55, 0.025)');
      radial.addColorStop(1, 'rgba(246, 247, 251, 0)');
      ctx!.fillStyle = radial;
      ctx!.fillRect(0, 0, width, height);

      const repelRadius = 170;
      const linkRadius = 230;
      const proximities = new Float32Array(nodes.length);

      for (let i = 0; i < nodes.length; i += 1) {
        const p = nodes[i];

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < repelRadius && dist > 0.01) {
            const push = (1 - dist / repelRadius) * 3.4;
            p.vx += (dx / dist) * push;
            p.vy += (dy / dist) * push;
          }
          proximities[i] = Math.max(0, 1 - dist / linkRadius);
        }

        const driftX = Math.sin(time * 0.0008 + p.phase) * 2.4;
        const driftY = Math.cos(time * 0.0007 + p.phase) * 2.4;
        p.vx += (p.originX + driftX - p.x) * 0.05;
        p.vy += (p.originY + driftY - p.y) * 0.05;
        p.vx *= 0.85;
        p.vy *= 0.85;
        p.x += p.vx;
        p.y += p.vy;
      }

      // Draw neighbor social-mesh links near cursor in O(N)
      if (pointer.active) {
        for (let r = 0; r < rows; r += 1) {
          for (let c = 0; c < cols; c += 1) {
            const idx = r * cols + c;
            const prox = proximities[idx];
            if (prox <= 0.12) continue;
            const a = nodes[idx];
            if (c + 1 < cols) connectIfNear(a, idx + 1, 92, prox);
            if (r + 1 < rows) {
              connectIfNear(a, (r + 1) * cols + c, 92, prox);
              if (c - 1 >= 0) connectIfNear(a, (r + 1) * cols + (c - 1), 92, prox);
              if (c + 1 < cols) connectIfNear(a, (r + 1) * cols + (c + 1), 92, prox);
            }
          }
        }
      }

      // Render nodes & subtle Instagram micro-glyphs
      for (let i = 0; i < nodes.length; i += 1) {
        const p = nodes[i];
        const prox = proximities[i];
        const rgb = RGB[p.hue];

        if (p.kind === 'dot') {
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, p.size + prox * 1.45, 0, Math.PI * 2);
          ctx!.fillStyle = `rgba(${rgb}, ${0.22 + prox * 0.56})`;
          ctx!.fill();
        } else if (p.kind === 'ring') {
          ctx!.beginPath();
          ctx!.arc(p.x, p.y, p.size * 0.72 + prox * 1.8, 0, Math.PI * 2);
          ctx!.strokeStyle = `rgba(${rgb}, ${0.18 + prox * 0.48})`;
          ctx!.lineWidth = 1.35;
          ctx!.stroke();
        } else if (p.kind === 'heart') {
          ctx!.strokeStyle = `rgba(225, 48, 108, ${0.18 + prox * 0.52})`;
          ctx!.lineWidth = 1.3;
          drawMiniHeart(ctx!, p.x, p.y, p.size + prox * 1.6);
        } else {
          ctx!.strokeStyle = `rgba(131, 58, 180, ${0.18 + prox * 0.5})`;
          ctx!.lineWidth = 1.3;
          drawMiniPlane(ctx!, p.x, p.y, p.size + prox * 1.6);
        }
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

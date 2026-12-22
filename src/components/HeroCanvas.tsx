import { useEffect, useRef } from "react";

export function HeroCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let t = 0;

    // Pixel stars in the Minecraft sky
    const stars = Array.from({ length: 55 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.62,
      size: Math.random() > 0.7 ? 3 : 2,
      phase: Math.random() * Math.PI * 2,
    }));

    // Floating Minecraft XP orbs & Ender particles
    const orbs = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: 3 + Math.floor(Math.random() * 3),
      vy: -0.0006 - Math.random() * 0.001,
      vx: (Math.random() - 0.5) * 0.0005,
      isXp: Math.random() > 0.45,
      phase: Math.random() * Math.PI * 2,
    }));

    // Deterministic voxel hill heights
    const backHill = Array.from({ length: 48 }, (_, i) =>
      Math.floor(4 + Math.sin(i * 0.35) * 3 + Math.cos(i * 0.8) * 2)
    );
    const frontHill = Array.from({ length: 48 }, (_, i) =>
      Math.floor(3 + Math.cos(i * 0.42 + 1.2) * 2.5 + Math.sin(i * 0.9) * 1.5)
    );

    const render = () => {
      const parent = canvas.parentElement;
      if (parent && (canvas.width !== parent.clientWidth || canvas.height !== parent.clientHeight)) {
        canvas.width = parent.clientWidth;
        canvas.height = parent.clientHeight;
      }

      const w = canvas.width;
      const h = canvas.height;
      t += 0.015;

      const rgb = getComputedStyle(document.documentElement).getPropertyValue("--t-rgb").trim() || "225, 29, 72";

      // 1. Deep Minecraft Night Sky Gradient with subtle theme horizon glow
      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, "#070913");
      sky.addColorStop(0.58, "#0D1224");
      sky.addColorStop(1, `rgba(${rgb}, 0.28)`);
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Soft theme aura behind center launch button
      const aura = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.48, w * 0.45);
      aura.addColorStop(0, `rgba(${rgb}, 0.24)`);
      aura.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, w, h);

      // 2. Square Pixel Stars
      for (const s of stars) {
        const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.4 + s.phase));
        ctx.fillStyle = `rgba(226, 232, 240, ${twinkle})`;
        ctx.fillRect(Math.floor(s.x * w), Math.floor(s.y * h), s.size, s.size);
      }

      // 3. Blocky Minecraft Moon (top-left)
      const moonX = Math.floor(w * 0.14 + Math.sin(t * 0.15) * 6);
      const moonY = Math.floor(h * 0.16);
      ctx.fillStyle = "rgba(254, 249, 195, 0.12)";
      ctx.fillRect(moonX - 6, moonY - 6, 36, 36);
      ctx.fillStyle = "#FEF9C3";
      ctx.fillRect(moonX, moonY, 24, 24);
      ctx.fillStyle = "#E2E8F0";
      ctx.fillRect(moonX + 4, moonY + 4, 6, 6);
      ctx.fillRect(moonX + 14, moonY + 12, 5, 5);

      // 4. Parallax Voxel Terrain (Back Mountain Layer)
      const block = 14;
      const cols = Math.ceil(w / block) + 2;
      const shiftBack = Math.floor((t * 6) % block);
      for (let c = 0; c < cols; c++) {
        const idx = (c + Math.floor((t * 6) / block)) % backHill.length;
        const blocksHigh = backHill[idx];
        const bx = c * block - shiftBack;
        const topY = h - blocksHigh * block - 18;
        ctx.fillStyle = "#0F172A";
        ctx.fillRect(bx, topY, block, h - topY);
        ctx.fillStyle = "#1E293B";
        ctx.fillRect(bx, topY, block, 3);
      }

      // 5. Foreground Voxel Hills + Grass Top + Torchlit House Windows
      const shiftFront = Math.floor((t * 12) % block);
      for (let c = 0; c < cols; c++) {
        const idx = (c + Math.floor((t * 12) / block)) % frontHill.length;
        const blocksHigh = frontHill[idx];
        const bx = c * block - shiftFront;
        const topY = h - blocksHigh * block;

        // Dirt body
        ctx.fillStyle = "#090D16";
        ctx.fillRect(bx, topY, block, h - topY);
        // Pixel grass / theme-lit top edge
        ctx.fillStyle = `rgba(${rgb}, 0.55)`;
        ctx.fillRect(bx, topY, block, 3);

        // Occasional voxel pine tree
        if (idx % 9 === 2) {
          ctx.fillStyle = "#060911";
          ctx.fillRect(bx + 5, topY - 14, 4, 14);
          ctx.fillRect(bx - 2, topY - 24, 18, 10);
          ctx.fillRect(bx + 2, topY - 32, 10, 8);
        }

        // Occasional warm torchlit cabin window
        if (idx % 13 === 6) {
          ctx.fillStyle = "#0B0F19";
          ctx.fillRect(bx - 4, topY - 18, 22, 18);
          const flicker = 0.75 + 0.25 * Math.sin(t * 6 + idx);
          ctx.fillStyle = `rgba(251, 191, 36, ${flicker})`;
          ctx.fillRect(bx + 1, topY - 12, 4, 4);
          ctx.fillRect(bx + 9, topY - 12, 4, 4);
        }
      }

      // 6. Floating Pixel XP Orbs & Theme Particles
      for (const o of orbs) {
        o.x += o.vx;
        o.y += o.vy;
        if (o.y < -0.05) {
          o.y = 1.02;
          o.x = Math.random();
        }
        if (o.x < 0) o.x = 1;
        if (o.x > 1) o.x = 0;

        const ox = Math.floor(o.x * w);
        const oy = Math.floor(o.y * h);
        const pulse = 0.45 + 0.55 * Math.abs(Math.sin(t * 2 + o.phase));

        if (o.isXp) {
          ctx.fillStyle = `rgba(74, 222, 128, ${pulse * 0.35})`;
          ctx.fillRect(ox - 2, oy - 2, o.size + 4, o.size + 4);
          ctx.fillStyle = `rgba(163, 230, 53, ${pulse})`;
          ctx.fillRect(ox, oy, o.size, o.size);
        } else {
          ctx.fillStyle = `rgba(${rgb}, ${pulse * 0.4})`;
          ctx.fillRect(ox - 2, oy - 2, o.size + 4, o.size + 4);
          ctx.fillStyle = `rgba(255, 255, 255, ${pulse * 0.85})`;
          ctx.fillRect(ox, oy, o.size, o.size);
        }
      }

      animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, []);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full rounded-2xl pointer-events-none" />;
}

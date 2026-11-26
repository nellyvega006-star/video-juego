// Detailed 2D Canvas Renderer:
// Parallax Cities, Wet Asphalt, Metallic Guardrails, Luxury Sports Car, Wolfdog Co-pilot & Particles

class GameRenderer {
  constructor(canvas, portraitCanvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.portraitCanvas = portraitCanvas;
    this.pCtx = portraitCanvas ? portraitCanvas.getContext('2d') : null;

    this.asphaltPattern = this._createAsphaltPattern();
    this.cityBuildings = this._generateCityLayers();
    this.particles = [];
    this.rainDrops = Array.from({ length: 75 }, () => ({
      x: Math.random() * 1600,
      y: Math.random() * 900,
      len: 10 + Math.random() * 16,
      speed: 550 + Math.random() * 350
    }));
  }

  _createAsphaltPattern() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#161a24';
    g.fillRect(0, 0, 128, 64);

    // Subtle aggregate grain for wet asphalt texture
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 128;
      const y = Math.random() * 64;
      const v = Math.random() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.22)';
      g.fillStyle = v;
      g.fillRect(x, y, 2, 1.5);
    }

    // Wet specular sheen bands
    const grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, 'rgba(130, 180, 255, 0.10)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.02)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 64);

    return this.ctx.createPattern(c, 'repeat');
  }

  _generateCityLayers() {
    const layers = [[], [], []];
    const counts = [28, 22, 16];
    for (let l = 0; l < 3; l++) {
      let x = -200;
      for (let i = 0; i < counts[l]; i++) {
        const w = 65 + Math.random() * 110;
        const h = 120 + Math.random() * (170 + l * 70);
        const windows = [];
        const cols = Math.floor((w - 16) / 14);
        const rows = Math.floor((h - 24) / 18);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (Math.random() > 0.42) {
              windows.push({ cx: 10 + c * 14, cy: 14 + r * 18, warm: Math.random() > 0.35 });
            }
          }
        }
        layers[l].push({
          x,
          w,
          h,
          windows,
          hasAntenna: Math.random() > 0.65,
          hasNeonSign: l >= 1 && Math.random() > 0.58
        });
        x += w + 8 + Math.random() * 24;
      }
    }
    return layers;
  }

  spawnParticles(x, y, count, type) {
    for (let i = 0; i < count; i++) {
      if (type === 'spark') {
        const a = -Math.PI * Math.random();
        const spd = 120 + Math.random() * 280;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 60,
          life: 0.25 + Math.random() * 0.3,
          maxLife: 0.55,
          size: 2 + Math.random() * 2.5,
          type
        });
      } else if (type === 'smoke') {
        this.particles.push({
          x, y,
          vx: -40 - Math.random() * 60,
          vy: -30 - Math.random() * 55,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          size: 6 + Math.random() * 10,
          type
        });
      } else if (type === 'nitro') {
        this.particles.push({
          x, y,
          vx: -180 - Math.random() * 140,
          vy: (Math.random() - 0.5) * 45,
          life: 0.14 + Math.random() * 0.12,
          maxLife: 0.26,
          size: 5 + Math.random() * 7,
          type
        });
      } else if (type === 'spray') {
        this.particles.push({
          x, y,
          vx: -90 - Math.random() * 90,
          vy: -20 - Math.random() * 40,
          life: 0.2 + Math.random() * 0.15,
          maxLife: 0.35,
          size: 2 + Math.random() * 3,
          type
        });
      }
    }
  }

  updateParticles(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.type === 'spark') p.vy += 680 * dt;
      if (p.type === 'smoke') p.size += 12 * dt;
    }
  }

  render(state) {
    const { width, height } = this.canvas;
    const ctx = this.ctx;
    const { level, car, cameraX, cameraY, time, beatPulse, barkTimer, shake } = state;
    const theme = level.theme;

    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    // 1. Sky & Celestial Body
    this._drawSky(ctx, width, height, theme, time);

    // 2. Parallax Cityscape (3 depth layers)
    this._drawParallaxCity(ctx, width, height, cameraX, theme);

    // 3. Atmospheric Light Rain
    this._drawRain(ctx, width, height, theme);

    // World Space Transform
    ctx.save();
    ctx.translate(-cameraX, -cameraY);

    // 4. Elevated Highway Pillars, Wet Asphalt & Metallic Guardrails
    this._drawHighwaySegments(ctx, level, cameraX, width, theme, time);

    // 5. Finish Line Arch
    this._drawFinishArch(ctx, level.finishX, level.finishY, theme, time);

    // 6. Obstacles (Potholes, Construction, Traffic)
    this._drawObstacles(ctx, level.obstacles, cameraX, width, time);

    // 7. Collectibles (Cassettes & Nitro)
    this._drawCollectibles(ctx, level, cameraX, width, time);

    // 8. Car Projected Shadow
    this._drawCarShadow(ctx, car, level.segments);

    // 9. Luxury Sports Car + Siberian Wolfdog Co-pilot
    this._drawSportsCar(ctx, car, theme, time, beatPulse, barkTimer);

    // 10. Particles (Sparks, Smoke, Nitro, Wet Spray)
    this._drawParticles(ctx);

    ctx.restore();
    ctx.restore();

    // 11. Live HUD Wolfdog Portrait
    if (this.pCtx) {
      this._drawDogPortrait(this.pCtx, this.portraitCanvas.width, this.portraitCanvas.height, car, time, beatPulse, barkTimer);
    }
  }

  _drawSky(ctx, w, h, theme, time) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, theme.skyTop);
    grad.addColorStop(0.55, theme.skyMid);
    grad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars for night cities
    if (theme.celestialType === 'moon') {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 45; i++) {
        const sx = ((i * 197) % w);
        const sy = ((i * 89) % (h * 0.45));
        const twinkle = 0.4 + 0.6 * Math.sin(time * 2 + i);
        ctx.globalAlpha = twinkle * 0.65;
        ctx.fillRect(sx, sy, 2, 2);
      }
      ctx.globalAlpha = 1;
    }

    // Moon or Sunset Sun
    const cx = w * 0.78;
    const cy = theme.celestialType === 'sun' ? h * 0.36 : h * 0.2;
    const radius = theme.celestialType === 'sun' ? 78 : 42;
    const glow = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius * 2.6);
    glow.addColorStop(0, theme.celestialColor);
    glow.addColorStop(0.35, theme.celestialColor + '55');
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.celestialColor;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  _drawParallaxCity(ctx, w, h, cameraX, theme) {
    const speeds = [0.08, 0.18, 0.34];
    const colors = [theme.buildingFar, theme.buildingMid, theme.buildingNear];
    const baseLines = [h * 0.76, h * 0.83, h * 0.92];

    for (let l = 0; l < 3; l++) {
      const layer = this.cityBuildings[l];
      const parallaxX = cameraX * speeds[l];
      const span = 3200;

      for (let i = 0; i < layer.length; i++) {
        const b = layer[i];
        let drawX = ((b.x - parallaxX) % span + span) % span - 250;
        if (drawX > w + 50 || drawX + b.w < -50) continue;

        const topY = baseLines[l] - b.h;
        ctx.fillStyle = colors[l];
        ctx.fillRect(drawX, topY, b.w, b.h + 180);

        if (b.hasAntenna) {
          ctx.fillRect(drawX + b.w * 0.5 - 1, topY - 26, 2, 26);
          ctx.fillStyle = theme.neonSecondary;
          ctx.fillRect(drawX + b.w * 0.5 - 2, topY - 28, 4, 4);
        }

        // Lit windows
        for (let j = 0; j < b.windows.length; j++) {
          const win = b.windows[j];
          ctx.fillStyle = win.warm ? 'rgba(255, 215, 130, 0.35)' : theme.neonPrimary + '44';
          ctx.fillRect(drawX + win.cx, topY + win.cy, 7, 10);
        }

        // Neon billboard sign
        if (b.hasNeonSign) {
          ctx.fillStyle = theme.neonSecondary;
          ctx.shadowColor = theme.neonSecondary;
          ctx.shadowBlur = 12;
          ctx.fillRect(drawX + 10, topY + 24, b.w - 20, 6);
          ctx.shadowBlur = 0;
        }
      }
    }
  }

  _drawRain(ctx, w, h, theme) {
    ctx.strokeStyle = theme.neonPrimary + '22';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < this.rainDrops.length; i++) {
      const r = this.rainDrops[i];
      r.x -= r.speed * 0.016 * 0.25;
      r.y += r.speed * 0.016;
      if (r.y > h) { r.y = -20; r.x = Math.random() * w; }
      if (r.x < 0) r.x += w;
      ctx.moveTo(r.x, r.y);
      ctx.lineTo(r.x - 4, r.y + r.len);
    }
    ctx.stroke();
  }

  _drawHighwaySegments(ctx, level, cameraX, viewW, theme, time) {
    for (let i = 0; i < level.segments.length; i++) {
      const s = level.segments[i];
      if (s.x2 < cameraX - 200 || s.x1 > cameraX + viewW + 200) continue;

      const isPlatform = s.type === 'platform';
      const thickness = isPlatform ? 20 : 48;

      // Support pillars for main highway & bridges
      if (!isPlatform) {
        ctx.fillStyle = '#0c101b';
        for (let px = s.x1 + 90; px < s.x2 - 60; px += 280) {
          const t = (px - s.x1) / (s.x2 - s.x1);
          const py = s.y1 + (s.y2 - s.y1) * t;
          ctx.fillRect(px - 16, py + thickness - 4, 32, 520);
          ctx.fillStyle = 'rgba(255,255,255,0.04)';
          ctx.fillRect(px - 12, py + thickness - 4, 6, 520);
          ctx.fillStyle = '#0c101b';
        }
      }

      // Metallic guardrail behind road
      ctx.strokeStyle = '#6c7a96';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1 - 16);
      ctx.lineTo(s.x2, s.y2 - 16);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1 - 17);
      ctx.lineTo(s.x2, s.y2 - 17);
      ctx.stroke();

      // Road deck body
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.lineTo(s.x2, s.y2 + thickness);
      ctx.lineTo(s.x1, s.y1 + thickness);
      ctx.closePath();

      ctx.fillStyle = this.asphaltPattern || theme.asphaltTint;
      ctx.fill();

      // Top wet asphalt specular edge
      ctx.strokeStyle = isPlatform ? theme.neonPrimary : 'rgba(180, 215, 255, 0.45)';
      ctx.lineWidth = isPlatform ? 3 : 2.5;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();

      // Dashed lane markings
      ctx.save();
      ctx.strokeStyle = s.type === 'ramp' ? theme.neonSecondary : 'rgba(255, 210, 90, 0.55)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([24, 22]);
      ctx.beginPath();
      ctx.moveTo(s.x1 + 10, s.y1 + 11);
      ctx.lineTo(s.x2 - 10, s.y2 + 11);
      ctx.stroke();
      ctx.restore();

      // Ramp directional chevrons
      if (s.type === 'ramp') {
        ctx.fillStyle = theme.neonSecondary;
        ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 6);
        const mx = (s.x1 + s.x2) * 0.5;
        const my = (s.y1 + s.y2) * 0.5 - 10;
        ctx.beginPath();
        ctx.arc(mx, my, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  }

  _drawFinishArch(ctx, fx, fy, theme, time) {
    ctx.save();
    ctx.fillStyle = '#1b2236';
    ctx.fillRect(fx - 12, fy - 170, 14, 170);
    ctx.fillRect(fx + 62, fy - 170, 14, 170);

    // Neon banner
    ctx.fillStyle = theme.neonPrimary;
    ctx.shadowColor = theme.neonPrimary;
    ctx.shadowBlur = 18;
    ctx.fillRect(fx - 18, fy - 186, 100, 28);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#070911';
    ctx.font = 'bold 14px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('META', fx + 32, fy - 167);
    ctx.restore();
  }

  _drawObstacles(ctx, obstacles, cameraX, viewW, time) {
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.x + 150 < cameraX || o.x - 100 > cameraX + viewW) continue;

      if (o.type === 'pothole') {
        ctx.fillStyle = '#06080f';
        ctx.beginPath();
        ctx.ellipse(o.x + o.width * 0.5, o.y + 4, o.width * 0.5, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(130, 170, 220, 0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (o.type === 'construction') {
        // Striped barrier
        ctx.fillStyle = '#ff7f11';
        ctx.fillRect(o.x, o.y - o.height, o.width, 16);
        ctx.fillStyle = '#ffffff';
        for (let sx = 6; sx < o.width - 10; sx += 22) {
          ctx.fillRect(o.x + sx, o.y - o.height, 10, 16);
        }
        // Legs
        ctx.fillStyle = '#3d4659';
        ctx.fillRect(o.x + 8, o.y - o.height + 16, 6, o.height - 16);
        ctx.fillRect(o.x + o.width - 14, o.y - o.height + 16, 6, o.height - 16);

        // Flashing amber beacon
        const blink = Math.sin(time * 9) > 0;
        ctx.fillStyle = blink ? '#ffbe3b' : '#6e4c10';
        if (blink) {
          ctx.shadowColor = '#ffbe3b';
          ctx.shadowBlur = 16;
        }
        ctx.beginPath();
        ctx.arc(o.x + o.width * 0.5, o.y - o.height - 7, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      } else if (o.type === 'traffic') {
        // Stopped traffic sedan
        ctx.save();
        ctx.translate(o.x, o.y);
        ctx.fillStyle = o.color || '#d63031';
        ctx.beginPath();
        ctx.roundRect(0, -34, o.width, 24, 6);
        ctx.fill();
        ctx.fillStyle = '#1b2233';
        ctx.beginPath();
        ctx.roundRect(22, -48, 56, 18, 5);
        ctx.fill();
        // Wheels
        ctx.fillStyle = '#0e1118';
        ctx.beginPath();
        ctx.arc(24, -10, 10, 0, Math.PI * 2);
        ctx.arc(o.width - 24, -10, 10, 0, Math.PI * 2);
        ctx.fill();
        // Glowing red brake lights
        ctx.fillStyle = '#ff3b3b';
        ctx.shadowColor = '#ff3b3b';
        ctx.shadowBlur = 12;
        ctx.fillRect(2, -28, 5, 10);
        ctx.shadowBlur = 0;
        ctx.restore();
      }
    }
  }

  _drawCollectibles(ctx, level, cameraX, viewW, time) {
    const genreColors = ['#2de2e6', '#ffbe3b', '#ff4757', '#38ef7d'];

    // Cassettes
    for (let i = 0; i < level.cassettes.length; i++) {
      const c = level.cassettes[i];
      if (c.collected || c.x < cameraX - 80 || c.x > cameraX + viewW + 80) continue;
      const bob = Math.sin(time * 4 + c.id) * 6;
      const color = genreColors[c.trackIndex % 4];

      ctx.save();
      ctx.translate(c.x, c.y + bob);
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;

      // Cassette body
      ctx.fillStyle = '#161b2e';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-20, -13, 40, 26, 4);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Label stripe
      ctx.fillStyle = color;
      ctx.fillRect(-15, -9, 30, 8);

      // Tape reels
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-8, 4, 3.5, 0, Math.PI * 2);
      ctx.arc(8, 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Nitro Canisters
    for (let i = 0; i < level.nitros.length; i++) {
      const n = level.nitros[i];
      if (n.collected || n.x < cameraX - 80 || n.x > cameraX + viewW + 80) continue;
      const bob = Math.sin(time * 4.5 + n.id) * 5;

      ctx.save();
      ctx.translate(n.x, n.y + bob);
      ctx.shadowColor = '#00d2ff';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#0099ff';
      ctx.beginPath();
      ctx.roundRect(-10, -16, 20, 32, 6);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#e0f7ff';
      ctx.fillRect(-6, -6, 12, 12);
      ctx.fillStyle = '#09203f';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('N2O', 0, 3);
      ctx.restore();
    }
  }

  _drawCarShadow(ctx, car, segments) {
    const surf = getSurfaceAt(segments, car.x, car.y + 18);
    if (!surf) return;
    const heightAbove = Math.max(0, surf.y - (car.y + 22));
    const alpha = Math.max(0.08, 0.52 - heightAbove * 0.0022);
    const scale = Math.max(0.55, 1 - heightAbove * 0.0018);

    ctx.save();
    ctx.translate(car.x, surf.y + 2);
    ctx.rotate(surf.angle);
    ctx.fillStyle = `rgba(0, 0, 0, ${alpha})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 68 * scale, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawSportsCar(ctx, car, theme, time, beatPulse, barkTimer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle + car.pitchOffset);

    // Volumetric Headlight Beams
    const beamGrad = ctx.createLinearGradient(58, 0, 340, 20);
    beamGrad.addColorStop(0, 'rgba(220, 245, 255, 0.42)');
    beamGrad.addColorStop(1, 'rgba(220, 245, 255, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(58, -4);
    ctx.lineTo(340, -45);
    ctx.lineTo(340, 55);
    ctx.lineTo(58, 8);
    ctx.closePath();
    ctx.fill();

    // Suspension travel offset for body
    const bodySuspY = (car.frontSusp + car.rearSusp) * 0.28;

    ctx.save();
    ctx.translate(0, bodySuspY);

    // Rear Spoiler
    ctx.fillStyle = '#141824';
    ctx.beginPath();
    ctx.moveTo(-64, -14);
    ctx.lineTo(-74, -28);
    ctx.lineTo(-56, -28);
    ctx.lineTo(-50, -14);
    ctx.closePath();
    ctx.fill();

    // Main Aerodynamic Sports Car Body (Metallic Crimson & Carbon)
    const bodyGrad = ctx.createLinearGradient(-68, -24, 68, 14);
    bodyGrad.addColorStop(0, '#780028');
    bodyGrad.addColorStop(0.45, '#e6194b');
    bodyGrad.addColorStop(0.75, '#ff4d6d');
    bodyGrad.addColorStop(1, '#990033');

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(-66, 8);
    ctx.lineTo(-64, -12);
    ctx.lineTo(-34, -17);
    ctx.lineTo(-10, -32); // Roof rear
    ctx.lineTo(22, -31);  // Roof front
    ctx.lineTo(48, -12);  // Hood
    ctx.lineTo(68, -4);   // Nose
    ctx.lineTo(65, 10);
    ctx.closePath();
    ctx.fill();

    // Clearcoat Specular Reflection Highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-56, -12);
    ctx.lineTo(-10, -29);
    ctx.lineTo(22, -28);
    ctx.lineTo(60, -7);
    ctx.stroke();

    // Tinted Cabin Windshield & Side Window
    ctx.fillStyle = '#0e172a';
    ctx.beginPath();
    ctx.moveTo(-26, -15);
    ctx.lineTo(-8, -28);
    ctx.lineTo(20, -27);
    ctx.lineTo(39, -13);
    ctx.closePath();
    ctx.fill();

    // Driver silhouette inside
    ctx.fillStyle = '#1e273d';
    ctx.beginPath();
    ctx.arc(-4, -19, 6, 0, Math.PI * 2);
    ctx.fill();

    // --- SIBERIAN WOLFDOG CO-PILOT STICKING HEAD OUT THE WINDOW ---
    this._drawWolfdogCopilot(ctx, 14, -17, car.vx, time, beatPulse, barkTimer);

    // Headlight & Brake/Taillight
    ctx.fillStyle = '#e8f8ff';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
    ctx.fillRect(58, -7, 8, 5);
    ctx.shadowBlur = 0;

    if (car.isBraking) {
      ctx.fillStyle = '#ff2a2a';
      ctx.shadowColor = '#ff2a2a';
      ctx.shadowBlur = 18;
    } else {
      ctx.fillStyle = '#aa1122';
    }
    ctx.fillRect(-66, -10, 6, 7);
    ctx.shadowBlur = 0;

    ctx.restore(); // End body suspension offset

    // Wheels (Front & Rear with independent suspension travel)
    this._drawWheel(ctx, -43, 12 + car.rearSusp * 0.4, car.wheelRadius, car.wheelSpin);
    this._drawWheel(ctx, 43, 12 + car.frontSusp * 0.4, car.wheelRadius, car.wheelSpin);

    ctx.restore();
  }

  _drawWheel(ctx, x, y, r, spin) {
    ctx.save();
    ctx.translate(x, y);
    // Tire
    ctx.fillStyle = '#0b0d12';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Alloy Rim
    ctx.fillStyle = '#b8c4d8';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
    ctx.fill();

    // Spinning Spokes
    ctx.rotate(spin);
    ctx.strokeStyle = '#1b2230';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
      ctx.stroke();
    }

    // Center cap
    ctx.fillStyle = '#e6194b';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawWolfdogCopilot(ctx, x, y, vx, time, beatPulse, barkTimer) {
    const speedFactor = Math.min(1, Math.abs(vx) / 700);
    const windFlutter = Math.sin(time * (18 + speedFactor * 22)) * (1.2 + speedFactor * 2.8);
    const musicBounce = beatPulse * -2.8;

    ctx.save();
    ctx.translate(x, y + musicBounce);

    // Fur ruff / neck
    ctx.fillStyle = '#d8e0eb';
    ctx.beginPath();
    ctx.arc(0, 3, 9, 0, Math.PI * 2);
    ctx.fill();

    // Pointed Siberian Wolfdog Ears (blown back slightly by wind)
    ctx.fillStyle = '#4a5568';
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-10 - speedFactor * 3, -15 + windFlutter * 0.4);
    ctx.lineTo(-1, -7);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(1, -5);
    ctx.lineTo(-2 - speedFactor * 3, -16 + windFlutter * 0.5);
    ctx.lineTo(6, -6);
    ctx.closePath();
    ctx.fill();

    // Head & Snout
    ctx.fillStyle = '#627088';
    ctx.beginPath();
    ctx.arc(1, -2, 8.5, 0, Math.PI * 2);
    ctx.fill();

    // White cheek/muzzle mask
    ctx.fillStyle = '#eef3fa';
    ctx.beginPath();
    ctx.ellipse(8, 0, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Open mouth when barking
    if (barkTimer > 0) {
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.ellipse(9, 4, 4, 2.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Visual Bark Bubble
      ctx.fillStyle = '#ffbe3b';
      ctx.beginPath();
      ctx.roundRect(14, -26, 44, 17, 6);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('¡GUAU!', 36, -14);
    }

    // Nose
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(14, -1, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Cool Sunglasses
    ctx.fillStyle = '#070911';
    ctx.fillRect(1, -6, 9, 4.5);
    ctx.strokeStyle = '#2de2e6';
    ctx.lineWidth = 1;
    ctx.strokeRect(1, -6, 9, 4.5);

    ctx.restore();
  }

  _drawParticles(ctx) {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.type === 'spark') {
        ctx.fillStyle = '#ffbe3b';
        ctx.fillRect(p.x, p.y, p.size, p.size);
      } else if (p.type === 'smoke') {
        ctx.fillStyle = 'rgba(130, 140, 160, 0.45)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'nitro') {
        ctx.fillStyle = Math.random() > 0.4 ? '#2de2e6' : '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'spray') {
        ctx.fillStyle = 'rgba(180, 220, 255, 0.5)';
        ctx.fillRect(p.x, p.y, p.size, p.size);
      }
      ctx.restore();
    }
  }

  // Animated Siberian Wolfdog Portrait in Top-Left HUD
  _drawDogPortrait(ctx, w, h, car, time, beatPulse, barkTimer) {
    ctx.clearRect(0, 0, w, h);
    const bounce = beatPulse * -3;
    const speedRatio = Math.min(1, Math.abs(car.vx) / 750);
    const earWiggle = Math.sin(time * (10 + speedRatio * 15)) * (1.5 + speedRatio * 2);

    ctx.save();
    ctx.translate(w * 0.5, h * 0.58 + bounce);

    // Shoulders / fur collar
    ctx.fillStyle = '#dce4f0';
    ctx.beginPath();
    ctx.ellipse(0, 22, 26, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = '#4c5870';
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(-24 - earWiggle * 0.5, -34);
    ctx.lineTo(-4, -18);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(18, -8);
    ctx.lineTo(24 + earWiggle * 0.5, -34);
    ctx.lineTo(4, -18);
    ctx.closePath();
    ctx.fill();

    // Inner pink/light ears
    ctx.fillStyle = '#b8c4d8';
    ctx.beginPath();
    ctx.moveTo(-16, -11);
    ctx.lineTo(-20 - earWiggle * 0.4, -27);
    ctx.lineTo(-8, -17);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(16, -11);
    ctx.lineTo(20 + earWiggle * 0.4, -27);
    ctx.lineTo(8, -17);
    ctx.closePath();
    ctx.fill();

    // Head base
    ctx.fillStyle = '#5c6b84';
    ctx.beginPath();
    ctx.arc(0, -4, 21, 0, Math.PI * 2);
    ctx.fill();

    // White Siberian Husky facial mask
    ctx.fillStyle = '#f2f6fc';
    ctx.beginPath();
    ctx.ellipse(0, 6, 15, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5, -14);
    ctx.lineTo(0, -2);
    ctx.lineTo(5, -14);
    ctx.closePath();
    ctx.fill();

    // Nose
    ctx.fillStyle = '#141824';
    ctx.beginPath();
    ctx.ellipse(0, 6, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Mouth (happy grin or barking!)
    if (barkTimer > 0) {
      ctx.fillStyle = '#ff4d6d';
      ctx.beginPath();
      ctx.ellipse(0, 14, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#141824';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(-3, 12, 3, 0, Math.PI);
      ctx.arc(3, 12, 3, 0, Math.PI);
      ctx.stroke();
    }

    // Sunglasses
    ctx.fillStyle = '#070a12';
    ctx.strokeStyle = '#2de2e6';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(-18, -11, 16, 10, 3);
    ctx.roundRect(2, -11, 16, 10, 3);
    ctx.fill();
    ctx.stroke();

    // Sunglasses bridge & glint
    ctx.fillStyle = '#2de2e6';
    ctx.fillRect(-2, -8, 4, 2);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-15, -9, 6, 2);
    ctx.fillRect(5, -9, 6, 2);

    ctx.restore();
  }
}

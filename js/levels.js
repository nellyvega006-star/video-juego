// City Themes & Level Definitions: Elevated Highways, Ramps, Platforms, Obstacles & Collectibles

const CITY_THEMES = [
  {
    id: 0,
    name: 'TOKIO NOCTURNO',
    subtitle: 'Autopista Shuto bajo neones y lluvia ligera',
    skyTop: '#050816',
    skyMid: '#0d1533',
    skyBottom: '#1c1842',
    celestialType: 'moon',
    celestialColor: '#e6f2ff',
    neonPrimary: '#2de2e6',
    neonSecondary: '#ff2a85',
    asphaltTint: '#141926',
    buildingFar: '#0a0f24',
    buildingMid: '#101836',
    buildingNear: '#162044',
    finishX: 11200
  },
  {
    id: 1,
    name: 'MIAMI ATARDECER',
    subtitle: 'Puentes elevados frente al océano al caer el sol',
    skyTop: '#1a0b2e',
    skyMid: '#721b5c',
    skyBottom: '#ff6b4a',
    celestialType: 'sun',
    celestialColor: '#ffbe3b',
    neonPrimary: '#ffbe3b',
    neonSecondary: '#00f5d4',
    asphaltTint: '#1f1628',
    buildingFar: '#261238',
    buildingMid: '#331747',
    buildingNear: '#401b54',
    finishX: 12200
  },
  {
    id: 2,
    name: 'BERLÍN NEÓN',
    subtitle: 'Viaductos industriales y luces eléctricas de medianoche',
    skyTop: '#040b10',
    skyMid: '#091f2c',
    skyBottom: '#11323f',
    celestialType: 'moon',
    celestialColor: '#a8f9ff',
    neonPrimary: '#38ef7d',
    neonSecondary: '#ff9f1c',
    asphaltTint: '#121c22',
    buildingFar: '#07141c',
    buildingMid: '#0b1e28',
    buildingNear: '#102936',
    finishX: 13200
  }
];

function buildLevel(levelIndex) {
  const theme = CITY_THEMES[levelIndex % CITY_THEMES.length];
  const baseY = 460;
  const segments = [];
  const obstacles = [];
  const cassettes = [];
  const nitros = [];

  // Deterministic pseudo-random helper per level
  let seed = (levelIndex + 1) * 9301 + 49297;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Starting safe highway
  segments.push({ x1: -300, y1: baseY, x2: 1150, y2: baseY, type: 'highway' });

  let cursorX = 1150;
  let cursorY = baseY;
  let cassetteId = 0;
  let nitroId = 0;

  // Build dynamic highway chunks up to finishX
  while (cursorX < theme.finishX - 900) {
    const pattern = Math.floor(rand() * 5);

    if (pattern === 0) {
      // Ramp + Abyss Gap + Landing Bridge
      const rampLen = 280;
      const rampRise = 75 + Math.floor(rand() * 35);
      segments.push({ x1: cursorX, y1: cursorY, x2: cursorX + rampLen, y2: cursorY - rampRise, type: 'ramp' });

      // Cassette in mid-air arc
      cassettes.push({
        id: cassetteId++,
        x: cursorX + rampLen + 135,
        y: cursorY - rampRise - 75,
        trackIndex: cassetteId % 4,
        hidden: true,
        collected: false
      });

      const gap = 240 + Math.floor(rand() * 90);
      cursorX += rampLen + gap;
      cursorY = Math.max(340, Math.min(520, cursorY - 20 + Math.floor(rand() * 50)));
      const landLen = 650 + Math.floor(rand() * 250);
      segments.push({ x1: cursorX, y1: cursorY, x2: cursorX + landLen, y2: cursorY, type: 'bridge' });

      // Obstacle on landing bridge
      obstacles.push({
        type: 'pothole',
        x: cursorX + 340,
        y: cursorY,
        width: 78,
        depth: 18
      });
      cursorX += landLen;
    } else if (pattern === 1) {
      // Main highway with elevated upper platform (hidden cassette!)
      const len = 950;
      segments.push({ x1: cursorX, y1: cursorY, x2: cursorX + len, y2: cursorY, type: 'highway' });

      // Small launch ramp before platform
      segments.push({
        x1: cursorX + 120,
        y1: cursorY,
        x2: cursorX + 240,
        y2: cursorY - 52,
        type: 'ramp'
      });

      // Upper platform
      const platY = cursorY - 125;
      segments.push({
        x1: cursorX + 310,
        y1: platY,
        x2: cursorX + 760,
        y2: platY,
        type: 'platform'
      });

      cassettes.push({
        id: cassetteId++,
        x: cursorX + 540,
        y: platY - 38,
        trackIndex: cassetteId % 4,
        hidden: true,
        collected: false
      });

      nitros.push({
        id: nitroId++,
        x: cursorX + 680,
        y: platY - 34,
        collected: false
      });

      // Lower route obstacles
      obstacles.push({
        type: 'construction',
        x: cursorX + 460,
        y: cursorY,
        width: 90,
        height: 44
      });
      obstacles.push({
        type: 'traffic',
        x: cursorX + 740,
        y: cursorY,
        width: 112,
        height: 46,
        color: rand() > 0.5 ? '#d63031' : '#0984e3'
      });

      cursorX += len;
    } else if (pattern === 2) {
      // Double Bridge Jump with Nitro
      const seg1 = 480;
      segments.push({ x1: cursorX, y1: cursorY, x2: cursorX + seg1, y2: cursorY, type: 'highway' });
      nitros.push({ id: nitroId++, x: cursorX + 200, y: cursorY - 36, collected: false });
      obstacles.push({ type: 'pothole', x: cursorX + 310, y: cursorY, width: 72, depth: 16 });

      const rampLen = 220;
      segments.push({ x1: cursorX + seg1, y1: cursorY, x2: cursorX + seg1 + rampLen, y2: cursorY - 60, type: 'ramp' });

      const gap = 220 + levelIndex * 25;
      cursorX += seg1 + rampLen + gap;
      const nextLen = 620;
      segments.push({ x1: cursorX, y1: cursorY, x2: cursorX + nextLen, y2: cursorY, type: 'bridge' });
      cassettes.push({
        id: cassetteId++,
        x: cursorX + 260,
        y: cursorY - 40,
        trackIndex: cassetteId % 4,
        hidden: false,
        collected: false
      });
      cursorX += nextLen;
    } else if (pattern === 3) {
      // Undulating Urban Highway with Traffic & Construction
      const len = 880;
      const midY = cursorY - 35;
      segments.push({ x1: cursorX, y1: cursorY, x2: cursorX + 320, y2: midY, type: 'highway' });
      segments.push({ x1: cursorX + 320, y1: midY, x2: cursorX + 600, y2: midY, type: 'highway' });
      segments.push({ x1: cursorX + 600, y1: midY, x2: cursorX + len, y2: baseY, type: 'highway' });

      obstacles.push({
        type: 'traffic',
        x: cursorX + 430,
        y: midY,
        width: 112,
        height: 46,
        color: '#e17055'
      });
      nitros.push({ id: nitroId++, x: cursorX + 520, y: midY - 95, collected: false });

      obstacles.push({
        type: 'construction',
        x: cursorX + 730,
        y: baseY - 12,
        width: 85,
        height: 42
      });

      cursorX += len;
      cursorY = baseY;
    } else {
      // High-speed Straight + Potholes + Main Route Cassette
      const len = 760;
      segments.push({ x1: cursorX, y1: cursorY, x2: cursorX + len, y2: cursorY, type: 'highway' });
      cassettes.push({
        id: cassetteId++,
        x: cursorX + 240,
        y: cursorY - 40,
        trackIndex: cassetteId % 4,
        hidden: false,
        collected: false
      });
      obstacles.push({ type: 'pothole', x: cursorX + 420, y: cursorY, width: 82, depth: 18 });
      nitros.push({ id: nitroId++, x: cursorX + 610, y: cursorY - 36, collected: false });
      cursorX += len;
    }
  }

  // Final Finish Stretch
  segments.push({
    x1: cursorX,
    y1: cursorY,
    x2: theme.finishX + 900,
    y2: cursorY,
    type: 'highway'
  });

  // Guarantee at least 4 cassettes covering all 4 genres
  cassettes.forEach((c, idx) => {
    c.trackIndex = idx % 4;
  });

  return {
    theme,
    segments,
    obstacles,
    cassettes,
    nitros,
    finishX: theme.finishX,
    finishY: cursorY,
    abyssY: 860
  };
}

// Finds the best supporting road/platform surface at world X for a wheel near refY
function getSurfaceAt(segments, x, refY) {
  let best = null;
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    if (x >= s.x1 && x <= s.x2) {
      const t = (x - s.x1) / (s.x2 - s.x1 || 1);
      const y = s.y1 + (s.y2 - s.y1) * t;
      // Only snap to surfaces that are below or slightly above the wheel (allows driving under elevated platforms)
      if (y >= refY - 34) {
        if (!best || y < best.y) {
          const angle = Math.atan2(s.y2 - s.y1, s.x2 - s.x1);
          best = { y, angle, segment: s };
        }
      }
    }
  }
  return best;
}

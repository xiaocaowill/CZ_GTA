// ============================================================================
// 02_world_topology.js — World Topology, Multi-Floor Slabs & Wall Colliders
// ============================================================================

const LAND_Y = 6.0;
const CLIFF_Y = 20.0;
const WATER_Y = 0.0;

const LAND_RECTS = [
  { id: 'central_campus', name: '桥境中心都会岛', xMin: -320, xMax: 320, zMin: -320, zMax: 320, y: LAND_Y },
  { id: 'north_city', name: '北岸金融 CBD 区', xMin: -340, xMax: 940, zMin: -920, zMax: -560, y: LAND_Y },
  { id: 'east_north_peninsula', name: '东海跨海北岸区', xMin: 560, xMax: 940, zMin: -560, zMax: -60, y: LAND_Y },
  { id: 'northwest_highland', name: '西北云谷岩石高地', xMin: -940, xMax: -560, zMin: -920, zMax: -90, y: LAND_Y, cliffNorth: true },
  { id: 'southwest_highland', name: '西南云谷海岸高地', xMin: -940, xMax: -560, zMin: 90, zMax: 920, y: LAND_Y, cliffSouth: true },
  { id: 'south_harbor', name: '南岸深水港湾区', xMin: -560, xMax: 940, zMin: 560, zMax: 920, y: LAND_Y },
  { id: 'east_south_peninsula', name: '东海跨海南岸区', xMin: 560, xMax: 940, zMin: 300, zMax: 560, y: LAND_Y }
];

const BRIDGE_DEFS = [
  { id: 'B1', num: 1, name: '清河简支T梁桥', type: '简支梁桥', spanText: '6×40m = 240m', axis: 'z', coord: -180, rampStart: -630, spanStart: -560, spanEnd: -320, rampEnd: -255, deckY: 10.5, baseY: LAND_Y, halfWidth: 9.5, pavilionPos: [-166, LAND_Y, -252], color: '#38bdf8' },
  { id: 'B2', num: 2, name: '镜湖变截面连续箱梁桥', type: '连续梁桥', spanText: '65+110+65m = 240m', axis: 'z', coord: 180, rampStart: -640, spanStart: -560, spanEnd: -320, rampEnd: -255, deckY: 13.5, baseY: LAND_Y, halfWidth: 9.5, pavilionPos: [194, LAND_Y, -252], color: '#60a5fa' },
  { id: 'B3', num: 3, name: '云谷峡谷上承式拱桥', type: '上承式拱桥', spanText: '15+150+15m = 180m', axis: 'z', coord: -780, rampStart: -120, spanStart: -90, spanEnd: 90, rampEnd: 120, deckY: 21.5, baseY: CLIFF_Y, halfWidth: 9.5, mountainApproach: { zNStart: -225, zNEnd: -120, zSStart: 120, zSEnd: 225 }, pavilionPos: [-765, CLIFF_Y, -112], color: '#fb923c' },
  { id: 'B4', num: 4, name: '虹湾钢管混凝土系杆拱桥', type: '下承式系杆拱桥', spanText: '45+150+45m = 240m', axis: 'x', coord: -240, rampStart: -640, spanStart: -560, spanEnd: -320, rampEnd: -250, deckY: 12.5, baseY: LAND_Y, halfWidth: 9.5, pavilionPos: [-246, LAND_Y, -225], color: '#2563eb' },
  { id: 'B5', num: 5, name: '铁澜下承式钢桁架桥', type: '钢桁架桥', spanText: '3×80m = 240m', axis: 'x', coord: 240, rampStart: -640, spanStart: -560, spanEnd: -320, rampEnd: -250, deckY: 12.0, baseY: LAND_Y, halfWidth: 9.5, pavilionPos: [-246, LAND_Y, 225], color: '#94a3b8' },
  { id: 'B6', num: 6, name: '苍岭高墩连续刚构桥', type: '连续刚构桥', spanText: '55+110+55m = 220m', axis: 'x', coord: -740, rampStart: -670, spanStart: -560, spanEnd: -340, rampEnd: -230, deckY: 19.5, baseY: LAND_Y, halfWidth: 9.5, pavilionPos: [-228, LAND_Y, -725], color: '#f59e0b' },
  { id: 'B7', num: 7, name: '沧澜双塔双索面斜拉桥', type: '斜拉桥', spanText: '60+120+60m = 240m', axis: 'z', coord: -180, rampStart: 250, spanStart: 320, spanEnd: 560, rampEnd: 640, deckY: 16.0, baseY: LAND_Y, halfWidth: 10.2, pavilionPos: [-165, LAND_Y, 248], color: '#f43f5e' },
  { id: 'B8', num: 8, name: '跨海金门式悬索大桥', type: '悬索桥', spanText: '80+200+80m = 360m', axis: 'z', coord: 780, rampStart: -175, spanStart: -60, spanEnd: 300, rampEnd: 415, deckY: 19.5, baseY: LAND_Y, halfWidth: 10.5, pavilionPos: [764, LAND_Y, -182], color: '#ea580c' },
  { id: 'B9', num: 9, name: '同济创智独塔空间景观桥', type: '独塔空间景观桥', spanText: '120+120m = 240m', axis: 'x', coord: -240, rampStart: 250, spanStart: 320, spanEnd: 560, rampEnd: 640, deckY: 13.5, baseY: LAND_Y, halfWidth: 10.0, pavilionPos: [246, LAND_Y, -225], color: '#a855f7' },
  { id: 'B10', num: 10, name: '海港双叶立转开启桥', type: '开启桥(立转式)', spanText: '86+68(活动)+86m = 240m', axis: 'z', coord: 180, rampStart: 255, spanStart: 320, spanEnd: 560, rampEnd: 630, deckY: 11.5, baseY: LAND_Y, halfWidth: 9.5, movableZone: [406, 474], pavilionPos: [195, LAND_Y, 252], color: '#10b981' }
];

const ROAD_SEGMENTS = [
  { axis: 'z', coord: 0, min: -240, max: -68, halfW: 8.5 },
  { axis: 'z', coord: 0, min: 39, max: 240, halfW: 8.5 },
  { axis: 'x', coord: 0, min: -180, max: -39, halfW: 8.5 },
  { axis: 'x', coord: 0, min: 39, max: 180, halfW: 8.5 },
  { axis: 'z', coord: -180, min: -255, max: 250, halfW: 8.5 },
  { axis: 'z', coord: 180, min: -255, max: 255, halfW: 8.5 },
  { axis: 'x', coord: -240, min: -250, max: 250, halfW: 8.5 },
  { axis: 'x', coord: 240, min: -250, max: 250, halfW: 8.5 },
  { axis: 'x', coord: -740, min: -780, max: -670, halfW: 8.5 },
  { axis: 'x', coord: -740, min: -230, max: 780, halfW: 8.5 },
  { axis: 'z', coord: -180, min: -740, max: -630, halfW: 8.5 },
  { axis: 'z', coord: 180, min: -740, max: -640, halfW: 8.5 },
  { axis: 'x', coord: 740, min: -780, max: 780, halfW: 8.5 },
  { axis: 'z', coord: -180, min: 640, max: 740, halfW: 8.5 },
  { axis: 'z', coord: 180, min: 630, max: 740, halfW: 8.5 },
  { axis: 'z', coord: -780, min: -740, max: -225, halfW: 8.5 },
  { axis: 'z', coord: -780, min: 225, max: 740, halfW: 8.5 },
  { axis: 'x', coord: -240, min: -780, max: -640, halfW: 8.5 },
  { axis: 'x', coord: 240, min: -780, max: -640, halfW: 8.5 },
  { axis: 'z', coord: 780, min: -740, max: -175, halfW: 8.5 },
  { axis: 'z', coord: 780, min: 415, max: 740, halfW: 8.5 },
  { axis: 'x', coord: -240, min: 640, max: 780, halfW: 8.5 }
];

const WALKABLE_SLABS = [
  { xMin: -90, xMax: -66, zMin: 272, zMax: 287, y: 10.4 },
  { xMin: -66, xMax: -61, zMin: 272, zMax: 287, y: 10.4 },
  { xMin: -88, xMax: -76, zMin: 264, zMax: 268, y0: 6.0, y1: 10.4, rampAxis: 'x', isStair: true },
  { xMin: 66, xMax: 90, zMin: -287, zMax: -263, y: 48.0 },
  { xMin: 66, xMax: 90, zMin: -287, zMax: -263, y: 54.0 },
  { xMin: 766, xMax: 794, zMin: 16, zMax: 24, y: 105.0 },
  { xMin: 766, xMax: 794, zMin: 216, zMax: 224, y: 105.0 },
  { xMin: 173, xMax: 187, zMin: 388, zMax: 404, y0: 11.5, y1: 15.2, rampAxis: 'z' },
  { xMin: -26, xMax: -14, zMin: -310, zMax: -292, y0: 6.0, y1: 11.5, rampAxis: 'z' }
];

const WALL_BOXES = [];
function addBuildingWallBounds(xMin, xMax, zMin, zMax, yMin, yMax, doors = []) {
  const splitX = (zPos, thick, dList) => {
    const sorted = dList.slice().sort((a, b) => a.min - b.min);
    let cur = xMin;
    for (const d of sorted) {
      if (d.min > cur + 0.1) WALL_BOXES.push({ xMin: cur, xMax: d.min, zMin: zPos - thick, zMax: zPos + thick, yMin, yMax });
      cur = Math.max(cur, d.max);
    }
    if (xMax > cur + 0.1) WALL_BOXES.push({ xMin: cur, xMax: xMax, zMin: zPos - thick, zMax: zPos + thick, yMin, yMax });
  };
  const splitZ = (xPos, thick, dList) => {
    const sorted = dList.slice().sort((a, b) => a.min - b.min);
    let cur = zMin;
    for (const d of sorted) {
      if (d.min > cur + 0.1) WALL_BOXES.push({ xMin: xPos - thick, xMax: xPos + thick, zMin: cur, zMax: d.min, yMin, yMax });
      cur = Math.max(cur, d.max);
    }
    if (zMax > cur + 0.1) WALL_BOXES.push({ xMin: xPos - thick, xMax: xPos + thick, zMin: cur, zMax: zMax, yMin, yMax });
  };
  splitX(zMin, 0.35, doors.filter((d) => d.side === 'N'));
  splitX(zMax, 0.35, doors.filter((d) => d.side === 'S'));
  splitZ(xMin, 0.35, doors.filter((d) => d.side === 'W'));
  splitZ(xMax, 0.35, doors.filter((d) => d.side === 'E'));
}

addBuildingWallBounds(-90, -66, 263, 287, 6.0, 14.5, [{ side: 'E', min: 271.5, max: 278.5 }]);
addBuildingWallBounds(68, 88, -285, -265, 6.0, 12.0, [{ side: 'W', min: -278.5, max: -271.5 }]);
addBuildingWallBounds(-752, -732, -114, -94, 20.0, 26.0, [{ side: 'W', min: -107.5, max: -100.5 }]);
addBuildingWallBounds(-72, -44, -67, -43, 6.0, 12.5, [{ side: 'S', min: -63.0, max: -53.0 }]);
addBuildingWallBounds(44, 72, -67, -43, 6.0, 11.5, [{ side: 'S', min: 54.5, max: 61.5 }]);
addBuildingWallBounds(-18, 18, -66, -38, 6.0, 12.5, [{ side: 'S', min: -5.5, max: 5.5 }]);

const WorldState = { basculeOpenFraction: 0.0 };

function cosineHeight(h0, h1, t) {
  const ct = t < 0 ? 0 : (t > 1 ? 1 : t);
  return h0 + (h1 - h0) * (1 - Math.cos(Math.PI * ct)) * 0.5;
}

function getNorthwestCliffY(z) {
  if (z >= -120 && z <= -90) return CLIFF_Y;
  if (z > -225 && z < -120) return cosineHeight(LAND_Y, CLIFF_Y, (z + 225) / 105);
  return LAND_Y;
}

function getSouthwestCliffY(z) {
  if (z >= 90 && z <= 120) return CLIFF_Y;
  if (z > 120 && z < 225) return cosineHeight(CLIFF_Y, LAND_Y, (z - 120) / 105);
  return LAND_Y;
}

function sampleBridgeProfile(b, s) {
  if (b.mountainApproach) {
    const m = b.mountainApproach;
    if (s >= m.zNStart && s < m.zNEnd) return { y: cosineHeight(LAND_Y, CLIFF_Y, (s - m.zNStart) / (m.zNEnd - m.zNStart)), zone: 'ramp' };
    if (s > m.zSStart && s <= m.zSEnd) return { y: cosineHeight(CLIFF_Y, LAND_Y, (s - m.zSStart) / (m.zSEnd - m.zSStart)), zone: 'ramp' };
  }
  if (s >= b.rampStart && s < b.spanStart) return { y: cosineHeight(b.baseY, b.deckY, (s - b.rampStart) / (b.spanStart - b.rampStart)), zone: 'ramp' };
  if (s >= b.spanStart && s <= b.spanEnd) return { y: b.deckY, zone: 'span' };
  if (s > b.spanEnd && s <= b.rampEnd) return { y: cosineHeight(b.deckY, b.baseY, (s - b.spanEnd) / (b.rampEnd - b.spanEnd)), zone: 'ramp' };
  return null;
}

const WorldSurface = {
  sample(x, z, refY = null) {
    let bestSlabH = null;
    if (refY !== null) {
      for (let i = 0; i < WALKABLE_SLABS.length; i++) {
        const sl = WALKABLE_SLABS[i];
        if (x >= sl.xMin && x <= sl.xMax && z >= sl.zMin && z <= sl.zMax) {
          let sy = sl.y;
          if (sl.rampAxis === 'x') sy = sl.y0 + (sl.y1 - sl.y0) * ((x - sl.xMin) / (sl.xMax - sl.xMin));
          else if (sl.rampAxis === 'z') sy = sl.y0 + (sl.y1 - sl.y0) * ((z - sl.zMin) / (sl.zMax - sl.zMin));
          if (sy <= refY + (sl.isStair ? 1.8 : 1.15)) {
            if (bestSlabH === null || sy > bestSlabH) bestSlabH = sy;
          }
        }
      }
    }

    for (let i = 0; i < BRIDGE_DEFS.length; i++) {
      const b = BRIDGE_DEFS[i];
      const along = b.axis === 'z' ? z : x;
      const lateral = Math.abs((b.axis === 'z' ? x : z) - b.coord);
      if (lateral <= b.halfWidth) {
        const prof = sampleBridgeProfile(b, along);
        if (prof) {
          const blocked = b.id === 'B10' && WorldState.basculeOpenFraction > 0.08 && along >= 400 && along <= 480;
          return {
            height: blocked ? WATER_Y : Math.max(prof.y, bestSlabH ?? -999),
            surfaceType: prof.zone === 'span' ? 'bridge_deck' : 'bridge_ramp',
            bridge: b, lateral, lateralLimit: b.halfWidth - 0.65, blockedByBascule: blocked, isWater: blocked
          };
        }
      }
    }

    for (let i = 0; i < LAND_RECTS.length; i++) {
      const r = LAND_RECTS[i];
      if (x >= r.xMin && x <= r.xMax && z >= r.zMin && z <= r.zMax) {
        let h = r.y;
        if (r.cliffNorth) h = getNorthwestCliffY(z);
        else if (r.cliffSouth) h = getSouthwestCliffY(z);
        if (bestSlabH !== null && bestSlabH > h) h = bestSlabH;

        let onRoad = false;
        for (let j = 0; j < ROAD_SEGMENTS.length; j++) {
          const seg = ROAD_SEGMENTS[j];
          const s = seg.axis === 'z' ? z : x;
          const lat = Math.abs((seg.axis === 'z' ? x : z) - seg.coord);
          if (s >= seg.min && s <= seg.max && lat <= seg.halfW) { onRoad = true; break; }
        }
        return { height: h, surfaceType: onRoad ? 'road' : 'land', bridge: null, lateral: 0, lateralLimit: 999, blockedByBascule: false, isWater: false, regionName: r.name };
      }
    }

    return { height: bestSlabH !== null ? bestSlabH : WATER_Y, surfaceType: bestSlabH !== null ? 'slab' : 'water', bridge: null, lateral: 0, lateralLimit: 999, blockedByBascule: false, isWater: bestSlabH === null, regionName: '碧海跨海航道' };
  },

  resolveWallCollision(prevX, prevZ, nextX, nextZ, y, radius = 0.48) {
    let x = nextX, z = nextZ;
    for (let i = 0; i < WALL_BOXES.length; i++) {
      const w = WALL_BOXES[i];
      if (y + 1.5 < w.yMin || y > w.yMax) continue;
      if (x + radius > w.xMin && x - radius < w.xMax && z + radius > w.zMin && z - radius < w.zMax) {
        if (prevX + radius <= w.xMin || prevX - radius >= w.xMax) x = prevX;
        else if (prevZ + radius <= w.zMin || prevZ - radius >= w.zMax) z = prevZ;
        else { x = prevX; z = prevZ; }
      }
    }
    return { x, z };
  }
};

window.BridgeTopology = {
  LAND_Y, CLIFF_Y, WATER_Y, LAND_RECTS, BRIDGE_DEFS, ROAD_SEGMENTS, WALKABLE_SLABS, WALL_BOXES, WorldState, WorldSurface, cosineHeight
};

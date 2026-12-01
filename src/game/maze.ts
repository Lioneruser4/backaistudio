import { MapSize } from '../types/game';

export const CELL_SIZE = 4.2;
export const WALL_HEIGHT = 3.6;

export interface BackroomsMaze {
  size: number;
  cellSize: number;
  wallHeight: number;
  /** 0 = walkable floor, 1 = full wall, 2 = structural pillar */
  grid: Uint8Array;
  openCells: Array<{ gx: number; gz: number }>;
  playerSpawn: { x: number; z: number };
  monsterSpawn: { x: number; z: number };
  botSpawns: Array<{ x: number; z: number }>;
  isBlocked: (gx: number, gz: number) => boolean;
  worldToGrid: (x: number, z: number) => { gx: number; gz: number };
  gridToWorld: (gx: number, gz: number) => { x: number; z: number };
  resolveCollision: (x: number, z: number, radius: number) => { x: number; z: number };
  hasLineOfSight: (x1: number, z1: number, x2: number, z2: number) => boolean;
  findNextStep: (fromX: number, fromZ: number, toX: number, toZ: number) => { x: number; z: number };
  getRandomOpenPoint: (minDistFrom?: { x: number; z: number; dist: number }) => { x: number; z: number };
}

export function createBackroomsMaze(mapSize: MapSize): BackroomsMaze {
  const size = mapSize === 'small' ? 19 : mapSize === 'large' ? 31 : 25;
  const grid = new Uint8Array(size * size);
  grid.fill(1);

  const idx = (gx: number, gz: number) => gz * size + gx;

  // 1. Randomized DFS maze carving on odd coordinates
  const stack: Array<[number, number]> = [[1, 1]];
  grid[idx(1, 1)] = 0;

  const dirs: Array<[number, number]> = [
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
  ];

  while (stack.length > 0) {
    const [cx, cz] = stack[stack.length - 1];
    const neighbors: Array<[number, number, number, number]> = [];

    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx > 0 && nx < size - 1 && nz > 0 && nz < size - 1 && grid[idx(nx, nz)] === 1) {
        neighbors.push([nx, nz, cx + dx / 2, cz + dz / 2]);
      }
    }

    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const pick = neighbors[Math.floor(Math.random() * neighbors.length)];
      grid[idx(pick[2], pick[3])] = 0;
      grid[idx(pick[0], pick[1])] = 0;
      stack.push([pick[0], pick[1]]);
    }
  }

  // 2. Braid the maze (remove ~28% of internal dead-end walls so players can loop & escape)
  for (let gz = 2; gz < size - 2; gz++) {
    for (let gx = 2; gx < size - 2; gx++) {
      if (grid[idx(gx, gz)] !== 1) continue;
      const horizOpen = grid[idx(gx - 1, gz)] === 0 && grid[idx(gx + 1, gz)] === 0;
      const vertOpen = grid[idx(gx, gz - 1)] === 0 && grid[idx(gx, gz + 1)] === 0;
      if ((horizOpen || vertOpen) && Math.random() < 0.28) {
        grid[idx(gx, gz)] = 0;
      }
    }
  }

  // 3. Carve 2-3 iconic Backrooms open pillared rooms
  const roomCount = mapSize === 'small' ? 2 : mapSize === 'large' ? 4 : 3;
  for (let r = 0; r < roomCount; r++) {
    const rx = 3 + Math.floor(Math.random() * (size - 8));
    const rz = 3 + Math.floor(Math.random() * (size - 8));
    for (let dz = 0; dz < 4; dz++) {
      for (let dx = 0; dx < 4; dx++) {
        const gx = rx + dx;
        const gz = rz + dz;
        if (gx > 0 && gx < size - 1 && gz > 0 && gz < size - 1) {
          // Put a structural pillar inside larger rooms
          if (dx === 1 && dz === 1) {
            grid[idx(gx, gz)] = 2;
          } else {
            grid[idx(gx, gz)] = 0;
          }
        }
      }
    }
  }

  const openCells: Array<{ gx: number; gz: number }> = [];
  for (let gz = 1; gz < size - 1; gz++) {
    for (let gx = 1; gx < size - 1; gx++) {
      if (grid[idx(gx, gz)] === 0) {
        openCells.push({ gx, gz });
      }
    }
  }

  const gridToWorld = (gx: number, gz: number) => ({
    x: (gx - size / 2 + 0.5) * CELL_SIZE,
    z: (gz - size / 2 + 0.5) * CELL_SIZE,
  });

  const worldToGrid = (x: number, z: number) => ({
    gx: Math.max(0, Math.min(size - 1, Math.floor(x / CELL_SIZE + size / 2))),
    gz: Math.max(0, Math.min(size - 1, Math.floor(z / CELL_SIZE + size / 2))),
  });

  const isBlocked = (gx: number, gz: number) => {
    if (gx < 0 || gz < 0 || gx >= size || gz >= size) return true;
    return grid[idx(gx, gz)] !== 0;
  };

  // Pick player spawn near one quadrant and monster spawn far away
  const pCell = openCells[Math.floor(openCells.length * 0.12)] ?? openCells[0];
  const playerSpawn = gridToWorld(pCell.gx, pCell.gz);

  let bestMonsterCell = openCells[openCells.length - 1];
  let bestDist = -1;
  for (const c of openCells) {
    const w = gridToWorld(c.gx, c.gz);
    const d = Math.hypot(w.x - playerSpawn.x, w.z - playerSpawn.z);
    if (d > bestDist) {
      bestDist = d;
      bestMonsterCell = c;
    }
  }
  const monsterSpawn = gridToWorld(bestMonsterCell.gx, bestMonsterCell.gz);

  const botSpawns: Array<{ x: number; z: number }> = [];
  for (let i = 0; i < 4; i++) {
    const c = openCells[Math.floor(((i + 2) / 7) * openCells.length)] ?? pCell;
    botSpawns.push(gridToWorld(c.gx, c.gz));
  }

  // Smooth circle-vs-AABB grid collision resolution
  const resolveCollision = (x: number, z: number, radius: number) => {
    let rx = x;
    let rz = z;
    const center = worldToGrid(rx, rz);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gx = center.gx + dx;
        const gz = center.gz + dz;
        if (!isBlocked(gx, gz)) continue;

        const cellType = gx >= 0 && gz >= 0 && gx < size && gz < size ? grid[idx(gx, gz)] : 1;
        const half = cellType === 2 ? CELL_SIZE * 0.22 : CELL_SIZE * 0.5;
        const wCenter = gridToWorld(gx, gz);

        const minX = wCenter.x - half;
        const maxX = wCenter.x + half;
        const minZ = wCenter.z - half;
        const maxZ = wCenter.z + half;

        const closestX = Math.max(minX, Math.min(rx, maxX));
        const closestZ = Math.max(minZ, Math.min(rz, maxZ));

        const distX = rx - closestX;
        const distZ = rz - closestZ;
        const distSq = distX * distX + distZ * distZ;

        if (distSq < radius * radius) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const overlap = radius - dist;
            rx += (distX / dist) * overlap;
            rz += (distZ / dist) * overlap;
          } else {
            // Inside cell fallback push
            rx += radius * 0.5;
          }
        }
      }
    }

    return { x: rx, z: rz };
  };

  // Fast grid raymarch for Line-of-Sight checks
  const hasLineOfSight = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.2) return true;
    const steps = Math.ceil(dist / 0.45);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + dx * t;
      const sz = z1 + dz * t;
      const g = worldToGrid(sx, sz);
      if (isBlocked(g.gx, g.gz)) return false;
    }
    return true;
  };

  // Reusable BFS buffers so zero GC pressure per pathfind call
  const totalCells = size * size;
  const cameFrom = new Int32Array(totalCells);
  const visited = new Uint8Array(totalCells);
  const queue = new Int32Array(totalCells);

  const findNextStep = (fromX: number, fromZ: number, toX: number, toZ: number) => {
    const start = worldToGrid(fromX, fromZ);
    const goal = worldToGrid(toX, toZ);
    if (start.gx === goal.gx && start.gz === goal.gz) {
      return { x: toX, z: toZ };
    }
    if (isBlocked(goal.gx, goal.gz)) {
      return { x: toX, z: toZ };
    }

    visited.fill(0);
    cameFrom.fill(-1);

    const startIdx = idx(start.gx, start.gz);
    const goalIdx = idx(goal.gx, goal.gz);

    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    visited[startIdx] = 1;

    const cardinals: Array<[number, number]> = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];

    let found = false;
    while (head < tail) {
      const cur = queue[head++];
      if (cur === goalIdx) {
        found = true;
        break;
      }
      const cx = cur % size;
      const cz = (cur / size) | 0;

      for (let d = 0; d < 4; d++) {
        const nx = cx + cardinals[d][0];
        const nz = cz + cardinals[d][1];
        if (isBlocked(nx, nz)) continue;
        const nIdx = idx(nx, nz);
        if (visited[nIdx]) continue;
        visited[nIdx] = 1;
        cameFrom[nIdx] = cur;
        queue[tail++] = nIdx;
      }
    }

    if (!found) {
      return { x: toX, z: toZ };
    }

    // Walk back from goal to the immediate cell after start
    let step = goalIdx;
    while (cameFrom[step] !== -1 && cameFrom[step] !== startIdx) {
      step = cameFrom[step];
    }

    const sx = step % size;
    const sz = (step / size) | 0;
    return gridToWorld(sx, sz);
  };

  const getRandomOpenPoint = (minDistFrom?: { x: number; z: number; dist: number }) => {
    for (let attempt = 0; attempt < 25; attempt++) {
      const c = openCells[Math.floor(Math.random() * openCells.length)];
      const w = gridToWorld(c.gx, c.gz);
      if (!minDistFrom || Math.hypot(w.x - minDistFrom.x, w.z - minDistFrom.z) >= minDistFrom.dist) {
        return w;
      }
    }
    const fallback = openCells[Math.floor(Math.random() * openCells.length)];
    return gridToWorld(fallback.gx, fallback.gz);
  };

  return {
    size,
    cellSize: CELL_SIZE,
    wallHeight: WALL_HEIGHT,
    grid,
    openCells,
    playerSpawn,
    monsterSpawn,
    botSpawns,
    isBlocked,
    worldToGrid,
    gridToWorld,
    resolveCollision,
    hasLineOfSight,
    findNextStep,
    getRandomOpenPoint,
  };
}

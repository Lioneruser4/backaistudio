import * as THREE from 'three';

export interface BackroomsTextures {
  wallpaperAlbedo: THREE.CanvasTexture;
  wallpaperRoughness: THREE.CanvasTexture;
  carpetAlbedo: THREE.CanvasTexture;
  carpetRoughness: THREE.CanvasTexture;
  ceilingAlbedo: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createBackroomsTextures(maxAnisotropy: number): BackroomsTextures {
  // 1. Iconic Level 0 Damp Yellow Wallpaper (512x512)
  const [wallCanvas, wCtx] = makeCanvas(512, 512);
  wCtx.fillStyle = '#c5b057';
  wCtx.fillRect(0, 0, 512, 512);

  // Subtle vertical striped damask motif
  for (let x = 0; x < 512; x += 32) {
    wCtx.fillStyle = x % 64 === 0 ? 'rgba(138, 118, 42, 0.24)' : 'rgba(222, 204, 118, 0.14)';
    wCtx.fillRect(x, 0, 10, 512);
  }

  // Classic Backrooms repeating diamond/arrow floral wallpaper motif
  wCtx.strokeStyle = 'rgba(122, 102, 34, 0.38)';
  wCtx.lineWidth = 2;
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      const ox = x + ((y / 64) % 2 === 0 ? 0 : 32);
      wCtx.beginPath();
      wCtx.moveTo(ox + 16, y + 8);
      wCtx.lineTo(ox + 28, y + 28);
      wCtx.lineTo(ox + 16, y + 48);
      wCtx.lineTo(ox + 4, y + 28);
      wCtx.closePath();
      wCtx.stroke();

      wCtx.fillStyle = 'rgba(116, 97, 31, 0.22)';
      wCtx.beginPath();
      wCtx.arc(ox + 16, y + 28, 3.5, 0, Math.PI * 2);
      wCtx.fill();
    }
  }

  // Moisture stains near bottom & grime specks
  const dampGrad = wCtx.createLinearGradient(0, 340, 0, 512);
  dampGrad.addColorStop(0, 'rgba(65, 55, 22, 0)');
  dampGrad.addColorStop(1, 'rgba(58, 48, 18, 0.42)');
  wCtx.fillStyle = dampGrad;
  wCtx.fillRect(0, 340, 512, 172);

  // Dark wooden baseboard along the bottom
  wCtx.fillStyle = '#473c22';
  wCtx.fillRect(0, 486, 512, 26);
  wCtx.fillStyle = '#5e502f';
  wCtx.fillRect(0, 486, 512, 4);

  // Noise overlay on wallpaper
  for (let i = 0; i < 4500; i++) {
    const nx = Math.random() * 512;
    const ny = Math.random() * 512;
    wCtx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,245,190,0.04)';
    wCtx.fillRect(nx, ny, 2, 2);
  }

  const wallpaperAlbedo = new THREE.CanvasTexture(wallCanvas);
  wallpaperAlbedo.colorSpace = THREE.SRGBColorSpace;
  wallpaperAlbedo.wrapS = THREE.RepeatWrapping;
  wallpaperAlbedo.wrapT = THREE.RepeatWrapping;
  wallpaperAlbedo.anisotropy = maxAnisotropy;

  // Wallpaper Roughness map (linear)
  const [wallRoughCanvas, wrCtx] = makeCanvas(256, 256);
  wrCtx.fillStyle = '#d4d4d4';
  wrCtx.fillRect(0, 0, 256, 256);
  // Damp lower half is slightly glossier (darker in roughness)
  const wrGrad = wrCtx.createLinearGradient(0, 170, 0, 256);
  wrGrad.addColorStop(0, 'rgba(160,160,160,0)');
  wrGrad.addColorStop(1, 'rgba(95,95,95,0.6)');
  wrCtx.fillStyle = wrGrad;
  wrCtx.fillRect(0, 170, 256, 86);
  const wallpaperRoughness = new THREE.CanvasTexture(wallRoughCanvas);
  wallpaperRoughness.wrapS = THREE.RepeatWrapping;
  wallpaperRoughness.wrapT = THREE.RepeatWrapping;

  // 2. Moist Beige Carpet (512x512)
  const [carpetCanvas, cCtx] = makeCanvas(512, 512);
  cCtx.fillStyle = '#998852';
  cCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 24000; i++) {
    const cx = Math.random() * 512;
    const cy = Math.random() * 512;
    const tone = Math.random();
    if (tone < 0.33) cCtx.fillStyle = 'rgba(72, 60, 28, 0.26)';
    else if (tone < 0.66) cCtx.fillStyle = 'rgba(176, 158, 96, 0.22)';
    else cCtx.fillStyle = 'rgba(116, 102, 56, 0.24)';
    cCtx.fillRect(cx, cy, 2, 2);
  }

  // Subtle damp puddle stains on carpet
  for (let p = 0; p < 5; p++) {
    const px = Math.random() * 512;
    const py = Math.random() * 512;
    const rad = 35 + Math.random() * 55;
    const g = cCtx.createRadialGradient(px, py, 4, px, py, rad);
    g.addColorStop(0, 'rgba(48, 40, 18, 0.24)');
    g.addColorStop(1, 'rgba(48, 40, 18, 0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(px, py, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  const carpetAlbedo = new THREE.CanvasTexture(carpetCanvas);
  carpetAlbedo.colorSpace = THREE.SRGBColorSpace;
  carpetAlbedo.wrapS = THREE.RepeatWrapping;
  carpetAlbedo.wrapT = THREE.RepeatWrapping;
  carpetAlbedo.anisotropy = maxAnisotropy;

  const [crCanvas, crCtx] = makeCanvas(256, 256);
  crCtx.fillStyle = '#e5e5e5';
  crCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3500; i++) {
    crCtx.fillStyle = Math.random() > 0.5 ? '#c2c2c2' : '#f2f2f2';
    crCtx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const carpetRoughness = new THREE.CanvasTexture(crCanvas);
  carpetRoughness.wrapS = THREE.RepeatWrapping;
  carpetRoughness.wrapT = THREE.RepeatWrapping;

  // 3. Acoustic Drop-Ceiling Grid Tiles (512x512)
  const [ceilCanvas, ceCtx] = makeCanvas(512, 512);
  ceCtx.fillStyle = '#ccc29c';
  ceCtx.fillRect(0, 0, 512, 512);

  // Tile grid lines (4x4 tiles per texture)
  ceCtx.strokeStyle = '#7e7658';
  ceCtx.lineWidth = 6;
  for (let g = 0; g <= 512; g += 128) {
    ceCtx.beginPath();
    ceCtx.moveTo(g, 0);
    ceCtx.lineTo(g, 512);
    ceCtx.stroke();

    ceCtx.beginPath();
    ceCtx.moveTo(0, g);
    ceCtx.lineTo(512, g);
    ceCtx.stroke();
  }

  // Acoustic pinholes
  ceCtx.fillStyle = 'rgba(72, 66, 46, 0.32)';
  for (let i = 0; i < 4500; i++) {
    ceCtx.fillRect(Math.random() * 512, Math.random() * 512, 1.5, 1.5);
  }

  const ceilingAlbedo = new THREE.CanvasTexture(ceilCanvas);
  ceilingAlbedo.colorSpace = THREE.SRGBColorSpace;
  ceilingAlbedo.wrapS = THREE.RepeatWrapping;
  ceilingAlbedo.wrapT = THREE.RepeatWrapping;
  ceilingAlbedo.anisotropy = maxAnisotropy;

  return {
    wallpaperAlbedo,
    wallpaperRoughness,
    carpetAlbedo,
    carpetRoughness,
    ceilingAlbedo,
    dispose: () => {
      wallpaperAlbedo.dispose();
      wallpaperRoughness.dispose();
      carpetAlbedo.dispose();
      carpetRoughness.dispose();
      ceilingAlbedo.dispose();
    },
  };
}

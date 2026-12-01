import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ControlSettings,
  HudState,
  MonsterAIState,
  PlayerMatchStatus,
  RoomConfig,
  SurvivorId,
} from '../types/game';
import { BackroomsAudioEngine } from './audio';
import { BackroomsMaze, CELL_SIZE, createBackroomsMaze, WALL_HEIGHT } from './maze';
import { animateMonsterRig, buildMonsterRig, MonsterRig } from './monsterModel';
import { MONSTERS, SURVIVORS } from './presets';
import { buildSurvivorBotRig, SurvivorBotRig } from './survivorModel';
import { BackroomsTextures, createBackroomsTextures } from './textures';

interface BotActor {
  rig: SurvivorBotRig;
  x: number;
  z: number;
  yaw: number;
  targetX: number;
  targetZ: number;
  alive: boolean;
  stepTimer: number;
  respawnTimer: number;
}

export interface InputSnapshot {
  joyX: number; // -1..1 (strafe)
  joyY: number; // -1..1 (forward positive)
  sprint: boolean;
  crouchToggleRequest: boolean;
  flashlightToggleRequest: boolean;
}

export class BackroomsEngine {
  private container: HTMLElement;
  private roomConfig: RoomConfig;
  private settings: ControlSettings;
  private onHudUpdate: (hud: HudState) => void;

  private isSoftwareGl = false;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private audio = new BackroomsAudioEngine();
  private textures!: BackroomsTextures;
  private maze!: BackroomsMaze;
  private monsterRig!: MonsterRig;
  private bots: BotActor[] = [];

  // Lighting
  private flashlight!: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private ceilLights: THREE.PointLight[] = [];
  private lightPanelPositions: Array<{ x: number; z: number }> = [];
  private lightPanelMesh!: THREE.InstancedMesh;
  private lightBaseColor = new THREE.Color(0xfff1c4);
  private envRT: THREE.WebGLRenderTarget | null = null;
  private staticGeometries: THREE.BufferGeometry[] = [];
  private staticMaterials: THREE.Material[] = [];

  // Loop & lifecycle
  private disposed = false;
  private paused = false;
  private frameId = 0;
  private lastTime = performance.now();
  private elapsed = 0;
  private hudEmitAccum = 0;

  // Player state
  private px = 0;
  private pz = 0;
  private py = 1.65;
  private yaw = 0;
  private pitch = 0;
  private roll = 0;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private battery = 100;
  private flashlightOn = true;
  private isCrouching = false;
  private isSprinting = false;
  private stepAccum = 0;
  private headBobPhase = 0;
  private noiseLevel = 0;
  private damageFlash = 0;
  private shakeIntensity = 0;
  private playerStatus: PlayerMatchStatus = 'playing';
  private deathCause = '';
  private deathTimer = 0;
  private pointerLocked = false;

  // Monster AI state
  private mx = 0;
  private mz = 0;
  private myaw = 0;
  private mState: MonsterAIState = 'patrol';
  private mTargetX = 0;
  private mTargetZ = 0;
  private mStepAccum = 0;
  private mPathAccum = 0;
  private mNextStepX = 0;
  private mNextStepZ = 0;
  private mInvestigateTimer = 0;
  private mChaseMemory = 0;
  private mAttackCooldown = 0;
  private mAttackTimer = 0;
  private mAttackDuration = 0.55;
  private mGrabSlammed = false;
  private lastAttackWasLift = false;
  private heartbeatAccum = 0;
  private alertText: string | null = null;
  private alertTimer = 0;

  // Match timer & stats
  private timeLeft = 600;
  private timesHidden = 0;
  private closeCalls = 0;
  private distanceTraveled = 0;
  private hitsTaken = 0;
  private wasHiddenLastFrame = false;
  private wasCloseLastFrame = false;

  // Input state
  private keys: Record<string, boolean> = {};
  private touchInput: InputSnapshot = {
    joyX: 0,
    joyY: 0,
    sprint: false,
    crouchToggleRequest: false,
    flashlightToggleRequest: false,
  };
  private isDraggingLook = false;
  private lastMouseX = 0;
  private lastMouseY = 0;

  // Reusable math scratch (zero GC in render loop)
  private readonly _mat4 = new THREE.Matrix4();
  private readonly _vec3A = new THREE.Vector3();
  private readonly _vec3B = new THREE.Vector3();
  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(
    container: HTMLElement,
    roomConfig: RoomConfig,
    settings: ControlSettings,
    onHudUpdate: (hud: HudState) => void,
  ) {
    this.container = container;
    this.roomConfig = roomConfig;
    this.settings = settings;
    this.onHudUpdate = onHudUpdate;

    this.detectSoftwareGl();
    this.initScene();
    this.bindEvents();
    this.emitHud();
    this.scheduleNextFrame();
  }

  private detectSoftwareGl(): void {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) {
        this.isSoftwareGl = true;
        return;
      }
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      this.isSoftwareGl = false;
    }
  }

  private initScene(): void {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    const qualityRatio =
      this.settings.graphicsQuality === 'low' ? 0.85 : this.settings.graphicsQuality === 'medium' ? 1.35 : 2;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, qualityRatio));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality === 'high';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const fogColor = new THREE.Color(0x282313);
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2(0x282313, 0.062);

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, width / height, 0.08, 65);
    this.scene.add(this.camera);

    // Studio Environment Reflection for PBR realism
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    // Warm/Cool Lighting Balance
    const hemi = new THREE.HemisphereLight(0xfff0c2, 0x3b331b, 0.52);
    this.scene.add(hemi);

    const dirKey = new THREE.DirectionalLight(0xffe7a8, 0.48);
    dirKey.position.set(12, 24, 10);
    this.scene.add(dirKey);

    // Build procedural textures & maze
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createBackroomsTextures(maxAniso);
    this.maze = createBackroomsMaze(this.roomConfig.mapSize);

    this.buildLevelGeometry();

    // Dynamic pooled ceiling PointLights that illuminate fixtures nearest to the player
    const lightCount = this.settings.graphicsQuality === 'low' ? 2 : 4;
    for (let i = 0; i < lightCount; i++) {
      const pl = new THREE.PointLight(0xfff0b8, 3.8, 16, 1.8);
      if (i === 0 && !this.isSoftwareGl && this.settings.graphicsQuality === 'high') {
        pl.castShadow = true;
        pl.shadow.mapSize.set(512, 512);
        pl.shadow.bias = -0.002;
      }
      this.scene.add(pl);
      this.ceilLights.push(pl);
    }

    // Player Flashlight
    this.flashlight = new THREE.SpotLight(0xfff8e2, 4.6, 26, Math.PI / 5.2, 0.55, 1.55);
    this.flashlight.castShadow = false;
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.position.set(0.14, -0.1, -0.08);
    this.flashlightTarget.position.set(0, -0.04, -5);
    this.flashlight.target = this.flashlightTarget;
    this.flashlightOn = this.roomConfig.flashlightEnabled;
    this.flashlight.visible = this.flashlightOn;

    // Survivor stats & player spawn
    const survivor = SURVIVORS[this.roomConfig.survivorId];
    this.maxHealth = Math.max(25, this.roomConfig.maxHealth + survivor.healthBonus);
    this.health = this.maxHealth;
    this.timeLeft = this.roomConfig.durationSeconds;
    this.px = this.maze.playerSpawn.x;
    this.pz = this.maze.playerSpawn.z;
    this.py = 1.65;

    // Monster spawn & rig
    this.monsterRig = buildMonsterRig(this.roomConfig.monsterId);
    this.mx = this.maze.monsterSpawn.x;
    this.mz = this.maze.monsterSpawn.z;
    this.mNextStepX = this.mx;
    this.mNextStepZ = this.mz;
    const pat = this.maze.getRandomOpenPoint({ x: this.mx, z: this.mz, dist: 10 });
    this.mTargetX = pat.x;
    this.mTargetZ = pat.z;
    this.monsterRig.root.position.set(this.mx, 0, this.mz);
    this.scene.add(this.monsterRig.root);

    // Spawn AI Survivor Bots if configured in lobby
    const survivorIds: SurvivorId[] = ['wanderer', 'scout', 'medic', 'technician'];
    for (let i = 0; i < this.roomConfig.botSurvivors; i++) {
      const sid = survivorIds[(i + 1) % survivorIds.length];
      const rig = buildSurvivorBotRig(sid);
      const spawn = this.maze.botSpawns[i % this.maze.botSpawns.length] ?? this.maze.getRandomOpenPoint();
      const target = this.maze.getRandomOpenPoint();
      rig.root.position.set(spawn.x, 0, spawn.z);
      this.scene.add(rig.root);
      this.bots.push({
        rig,
        x: spawn.x,
        z: spawn.z,
        yaw: 0,
        targetX: target.x,
        targetZ: target.z,
        alive: true,
        stepTimer: Math.random() * 0.4,
        respawnTimer: 0,
      });
    }

    // Pre-warm shaders on GPU devices
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildLevelGeometry(): void {
    const worldSpan = this.maze.size * CELL_SIZE;

    // 1. Carpet Floor
    this.textures.carpetAlbedo.repeat.set(this.maze.size * 1.6, this.maze.size * 1.6);
    this.textures.carpetRoughness.repeat.set(this.maze.size * 1.6, this.maze.size * 1.6);
    const floorGeo = new THREE.PlaneGeometry(worldSpan, worldSpan);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.carpetAlbedo,
      roughnessMap: this.textures.carpetRoughness,
      roughness: 0.94,
      metalness: 0.02,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.staticGeometries.push(floorGeo);
    this.staticMaterials.push(floorMat);

    // 2. Drop Ceiling
    this.textures.ceilingAlbedo.repeat.set(this.maze.size * 1.3, this.maze.size * 1.3);
    const ceilGeo = new THREE.PlaneGeometry(worldSpan, worldSpan);
    const ceilMat = new THREE.MeshStandardMaterial({
      map: this.textures.ceilingAlbedo,
      roughness: 0.88,
      metalness: 0.05,
    });
    const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = WALL_HEIGHT;
    this.scene.add(ceiling);
    this.staticGeometries.push(ceilGeo);
    this.staticMaterials.push(ceilMat);

    // 3. Instanced Walls & Pillars
    let wallCount = 0;
    let pillarCount = 0;
    const openCells: Array<{ x: number; z: number }> = [];

    for (let gz = 0; gz < this.maze.size; gz++) {
      for (let gx = 0; gx < this.maze.size; gx++) {
        const cell = this.maze.grid[gz * this.maze.size + gx];
        if (cell === 1) wallCount++;
        else if (cell === 2) pillarCount++;
        else if (gx % 2 === 1 && gz % 2 === 1) {
          openCells.push(this.maze.gridToWorld(gx, gz));
        }
      }
    }

    const wallMat = new THREE.MeshStandardMaterial({
      map: this.textures.wallpaperAlbedo,
      roughnessMap: this.textures.wallpaperRoughness,
      roughness: 0.85,
      metalness: 0.04,
    });
    this.staticMaterials.push(wallMat);

    const wallGeo = new THREE.BoxGeometry(CELL_SIZE, WALL_HEIGHT, CELL_SIZE);
    this.staticGeometries.push(wallGeo);

    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, Math.max(1, wallCount));
    wallInst.receiveShadow = true;
    wallInst.castShadow = true;

    let wi = 0;
    for (let gz = 0; gz < this.maze.size; gz++) {
      for (let gx = 0; gx < this.maze.size; gx++) {
        if (this.maze.grid[gz * this.maze.size + gx] !== 1) continue;
        const w = this.maze.gridToWorld(gx, gz);
        this._mat4.makeTranslation(w.x, WALL_HEIGHT * 0.5, w.z);
        wallInst.setMatrixAt(wi++, this._mat4);
      }
    }
    wallInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    this.scene.add(wallInst);

    if (pillarCount > 0) {
      const pillarGeo = new THREE.BoxGeometry(CELL_SIZE * 0.44, WALL_HEIGHT, CELL_SIZE * 0.44);
      this.staticGeometries.push(pillarGeo);
      const pillarInst = new THREE.InstancedMesh(pillarGeo, wallMat, pillarCount);
      pillarInst.castShadow = true;
      pillarInst.receiveShadow = true;
      let pi = 0;
      for (let gz = 0; gz < this.maze.size; gz++) {
        for (let gx = 0; gx < this.maze.size; gx++) {
          if (this.maze.grid[gz * this.maze.size + gx] !== 2) continue;
          const w = this.maze.gridToWorld(gx, gz);
          this._mat4.makeTranslation(w.x, WALL_HEIGHT * 0.5, w.z);
          pillarInst.setMatrixAt(pi++, this._mat4);
        }
      }
      pillarInst.instanceMatrix.needsUpdate = true;
      pillarInst.computeBoundingSphere();
      this.scene.add(pillarInst);
    }

    // 4. Overhead Fluorescent Light Panels (InstancedMesh)
    this.lightPanelPositions = openCells;
    const panelGeo = new THREE.BoxGeometry(1.45, 0.06, 0.68);
    const panelMat = new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xfff1ba,
      emissiveIntensity: 1.9,
      roughness: 0.25,
      metalness: 0.1,
    });
    this.staticGeometries.push(panelGeo);
    this.staticMaterials.push(panelMat);

    this.lightPanelMesh = new THREE.InstancedMesh(
      panelGeo,
      panelMat,
      Math.max(1, openCells.length),
    );
    openCells.forEach((p, idx) => {
      this._mat4.makeTranslation(p.x, WALL_HEIGHT - 0.03, p.z);
      this.lightPanelMesh.setMatrixAt(idx, this._mat4);
      this.lightPanelMesh.setColorAt(idx, this.lightBaseColor);
    });
    this.lightPanelMesh.instanceMatrix.needsUpdate = true;
    if (this.lightPanelMesh.instanceColor) this.lightPanelMesh.instanceColor.needsUpdate = true;
    this.lightPanelMesh.computeBoundingSphere();
    this.scene.add(this.lightPanelMesh);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    document.addEventListener('mousemove', this.handleMouseMove);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this.handleMouseDown);
    window.addEventListener('mouseup', this.handleMouseUp);
    dom.addEventListener('webglcontextlost', this.handleContextLost);
    dom.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private handleContextRestored = (): void => {
    this.lastTime = performance.now();
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.paused || this.playerStatus !== 'playing') return;
    this.audio.init();

    const mode = this.settings.controlMode;
    const allowPointerLock = mode === 'pc' || mode === 'hybrid' || (mode === 'auto' && !this.isTouchDevice());
    if (allowPointerLock && !this.pointerLocked && this.renderer.domElement.requestPointerLock) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // Fallback to drag look
      }
    }
    this.isDraggingLook = true;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;
  };

  private handleMouseUp = (): void => {
    this.isDraggingLook = false;
  };

  private handleMouseMove = (e: MouseEvent): void => {
    if (this.paused || this.playerStatus !== 'playing') return;
    if (!this.pointerLocked && !this.isDraggingLook) return;

    const dx = this.pointerLocked ? e.movementX : e.clientX - this.lastMouseX;
    const dy = this.pointerLocked ? e.movementY : e.clientY - this.lastMouseY;
    this.lastMouseX = e.clientX;
    this.lastMouseY = e.clientY;

    const sens = 0.0022 * this.settings.mouseSensitivity;
    const ySign = this.settings.invertY ? 1 : -1;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sens * ySign, -1.35, 1.35);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys[e.code] = true;
    if (this.paused || this.playerStatus !== 'playing') return;
    this.audio.init();

    if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
      if (!e.repeat) {
        this.toggleCrouch();
      }
    } else if (e.code === 'KeyF') {
      if (!e.repeat) {
        this.toggleFlashlight();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  private isTouchDevice(): boolean {
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }

  public applyTouchLook(dx: number, dy: number): void {
    if (this.paused || this.playerStatus !== 'playing') return;
    const sens = 0.0042 * this.settings.touchLookSensitivity;
    const ySign = this.settings.invertY ? 1 : -1;
    this.yaw -= dx * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * sens * ySign, -1.35, 1.35);
  }

  public setTouchInput(partial: Partial<InputSnapshot>): void {
    Object.assign(this.touchInput, partial);
    if (partial.crouchToggleRequest) {
      this.touchInput.crouchToggleRequest = false;
      this.toggleCrouch();
    }
    if (partial.flashlightToggleRequest) {
      this.touchInput.flashlightToggleRequest = false;
      this.toggleFlashlight();
    }
  }

  public toggleCrouch(): void {
    if (this.playerStatus !== 'playing') return;
    this.isCrouching = !this.isCrouching;
    if (this.isCrouching) {
      this.isSprinting = false;
    }
  }

  public toggleFlashlight(): void {
    if (!this.roomConfig.flashlightEnabled || this.playerStatus !== 'playing') return;
    if (this.battery <= 1 && !this.flashlightOn) return;
    this.flashlightOn = !this.flashlightOn;
    this.flashlight.visible = this.flashlightOn;
    this.audio.playFlashlightClick();
  }

  public updateSettings(next: ControlSettings): void {
    const qualityChanged = next.graphicsQuality !== this.settings.graphicsQuality;
    this.settings = next;
    this.audio.setVolume(next.masterVolume);
    if (this.camera.fov !== next.fov) {
      this.camera.fov = next.fov;
      this.camera.updateProjectionMatrix();
    }
    if (qualityChanged && !this.isSoftwareGl) {
      const qRatio = next.graphicsQuality === 'low' ? 0.85 : next.graphicsQuality === 'medium' ? 1.35 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, qRatio));
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && this.pointerLocked && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
    if (!paused) {
      this.lastTime = performance.now();
    }
  }

  public unlockAudio(): void {
    this.audio.init();
    this.audio.setVolume(this.settings.masterVolume);
  }

  public requestPointerLock(): void {
    if (this.paused || this.playerStatus !== 'playing') return;
    try {
      this.renderer.domElement.requestPointerLock?.();
    } catch {
      // ignore
    }
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (!this.disposed) this.tick();
      });
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync && gl.deleteSync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;

    if (!this.paused) {
      this.elapsed += dt;
      this.updateSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private showAlert(text: string, duration = 2.4): void {
    this.alertText = text;
    this.alertTimer = duration;
  }

  private updateSimulation(dt: number): void {
    // Decay visual timers
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.2);
    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.alertText = null;
    }

    // Check match victory (10 minutes survival)
    if (this.playerStatus === 'playing') {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      if (this.timeLeft <= 0) {
        this.playerStatus = 'escaped';
        this.showAlert('SÜRE DOLDU! BACKROOMS\'TAN KURTULDUN!', 5);
        if (this.pointerLocked) document.exitPointerLock?.();
        this.emitHud();
        return;
      }
    }

    // Update flickering ceiling lights nearest to player
    this.updateLights(dt);

    // Update Player / Grab / Death state
    if (this.playerStatus === 'playing') {
      this.updatePlayer(dt);
    } else if (this.playerStatus === 'grabbed') {
      this.updateGrabLiftPlayer(dt);
    } else if (this.playerStatus === 'dying') {
      this.updateDeathAnimation(dt);
    }

    // Update AI Survivor Bots
    this.updateBots(dt);

    // Update AI Monster
    this.updateMonster(dt);

    // Sync camera transform
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.08;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.08;
    this.camera.position.set(this.px + shakeX, this.py + shakeY, this.pz);
    this._euler.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.camera.quaternion.setFromEuler(this._euler);

    // Emit HUD updates at ~15Hz
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateLights(dt: number): void {
    // Position the 4 ceiling point lights on the closest ceiling panels around the player
    let minDistSq = Infinity;
    // Simple partial selection of top K closest fixtures
    const k = this.ceilLights.length;
    const bestIdx: number[] = [];
    const bestDist: number[] = [];

    for (let i = 0; i < this.lightPanelPositions.length; i++) {
      const p = this.lightPanelPositions[i];
      const dSq = (p.x - this.px) * (p.x - this.px) + (p.z - this.pz) * (p.z - this.pz);
      if (dSq < minDistSq) minDistSq = dSq;

      if (bestIdx.length < k) {
        bestIdx.push(i);
        bestDist.push(dSq);
      } else {
        let maxPos = 0;
        for (let j = 1; j < k; j++) {
          if (bestDist[j] > bestDist[maxPos]) maxPos = j;
        }
        if (dSq < bestDist[maxPos]) {
          bestDist[maxPos] = dSq;
          bestIdx[maxPos] = i;
        }
      }
    }

    const distToMonster = Math.hypot(this.mx - this.px, this.mz - this.pz);
    const proximityFlicker = distToMonster < 14 ? (1 - distToMonster / 14) * 0.5 : 0;
    const flickerTotal = Math.min(1, this.roomConfig.flickerIntensity + proximityFlicker);
    this.audio.setHumIntensity(flickerTotal);

    for (let j = 0; j < this.ceilLights.length; j++) {
      const idx = bestIdx[j];
      if (idx === undefined) continue;
      const p = this.lightPanelPositions[idx];
      const pl = this.ceilLights[j];
      pl.position.set(p.x, WALL_HEIGHT - 0.35, p.z);

      // Deterministic + organic fluorescent flicker wave
      const wave =
        Math.sin(this.elapsed * (11 + j * 4.7)) *
        Math.sin(this.elapsed * (3.1 + j * 1.9));
      const dip = wave > 0.72 && Math.random() < flickerTotal * 0.55 ? 0.28 : 1.0;
      pl.intensity = THREE.MathUtils.damp(pl.intensity, 4.2 * dip, 18, dt);
    }
  }

  private updatePlayer(dt: number): void {
    const survivor = SURVIVORS[this.roomConfig.survivorId];

    // Forward/Right input from Keyboard + Virtual Joystick
    let moveForward = 0;
    let moveRight = 0;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveForward += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveForward -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveRight += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveRight -= 1;

    moveForward += this.touchInput.joyY;
    moveRight += this.touchInput.joyX;

    const inputMag = Math.hypot(moveForward, moveRight);
    if (inputMag > 1) {
      moveForward /= inputMag;
      moveRight /= inputMag;
    }

    const wantsSprint =
      (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.touchInput.sprint) &&
      !this.isCrouching &&
      inputMag > 0.15 &&
      this.stamina > 4;

    this.isSprinting = wantsSprint;

    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - (22 / survivor.staminaBonus) * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + (this.isCrouching ? 24 : 15) * dt);
    }

    // Flashlight battery
    if (this.flashlightOn && this.roomConfig.flashlightEnabled) {
      this.battery = Math.max(0, this.battery - 1.35 * survivor.batteryDrainMultiplier * dt);
      if (this.battery <= 0) {
        this.flashlightOn = false;
        this.flashlight.visible = false;
      } else if (this.battery < 16 && Math.random() < 0.08) {
        this.flashlight.intensity = 1.6;
      } else {
        this.flashlight.intensity = 4.6;
      }
    } else {
      this.battery = Math.min(100, this.battery + 1.8 * dt);
    }

    // Speed & Height damping (Crouch / Sit on floor!)
    const baseWalk = 3.85 * survivor.speedBonus;
    const baseSprint = 6.65 * survivor.speedBonus;
    const baseCrouch = 2.35 * survivor.speedBonus;
    const speed = this.isCrouching ? baseCrouch : this.isSprinting ? baseSprint : baseWalk;

    const targetHeight = this.isCrouching ? 0.68 : 1.65;
    this.py = THREE.MathUtils.damp(this.py, targetHeight, 11, dt);
    this.roll = THREE.MathUtils.damp(this.roll, 0, 10, dt);

    // Move along yaw direction
    if (inputMag > 0.05) {
      const sinY = Math.sin(this.yaw);
      const cosY = Math.cos(this.yaw);
      const vx = (-sinY * moveForward + cosY * moveRight) * speed;
      const vz = (-cosY * moveForward - sinY * moveRight) * speed;

      const resolved = this.maze.resolveCollision(this.px + vx * dt, this.pz + vz * dt, 0.38);
      const movedDist = Math.hypot(resolved.x - this.px, resolved.z - this.pz);
      this.distanceTraveled += movedDist;
      this.px = resolved.x;
      this.pz = resolved.z;

      // Head-bob & footsteps
      const stepDist = this.isSprinting ? 1.72 : 1.38;
      this.stepAccum += movedDist;
      this.headBobPhase += dt * (this.isSprinting ? 13.5 : this.isCrouching ? 6.5 : 8.8);
      this.py += Math.sin(this.headBobPhase) * (this.isCrouching ? 0.015 : this.isSprinting ? 0.055 : 0.032);

      if (this.isCrouching) {
        // Silent when sitting/crouching on the floor
        this.noiseLevel = THREE.MathUtils.damp(this.noiseLevel, 0, 12, dt);
      } else {
        this.noiseLevel = THREE.MathUtils.damp(this.noiseLevel, this.isSprinting ? 1.0 : 0.45, 10, dt);
        if (this.stepAccum >= stepDist) {
          this.stepAccum = 0;
          this.audio.playPlayerFootstep(this.isSprinting);
          this.alertMonsterToSound(this.px, this.pz, this.isSprinting ? 23 : 11.5);
        }
      }
    } else {
      this.noiseLevel = THREE.MathUtils.damp(this.noiseLevel, 0, 10, dt);
    }

    // Track crouch stealth stat
    const hiddenNow = this.isCrouching && this.roomConfig.crouchStealthEnabled;
    if (hiddenNow && !this.wasHiddenLastFrame) {
      this.timesHidden++;
    }
    this.wasHiddenLastFrame = hiddenNow;
  }

  private alertMonsterToSound(sx: number, sz: number, baseRadius: number): void {
    if (this.mState === 'chase' || this.mState === 'attack' || this.mState === 'grab_lift') return;

    const survivor = SURVIVORS[this.roomConfig.survivorId];
    const effectiveRadius = baseRadius * this.roomConfig.hearingSensitivity * survivor.noiseMultiplier;
    const dist = Math.hypot(this.mx - sx, this.mz - sz);

    if (dist <= effectiveRadius) {
      if (this.mState !== 'investigate') {
        this.audio.playMonsterAlert(this.roomConfig.monsterId, false);
        this.showAlert('Canavar ayak sesini duydu!', 2.0);
      }
      this.mState = 'investigate';
      this.mTargetX = sx;
      this.mTargetZ = sz;
      this.mInvestigateTimer = 5.5;
    }
  }

  private updateBots(dt: number): void {
    for (const bot of this.bots) {
      if (!bot.alive) {
        bot.respawnTimer -= dt;
        if (bot.respawnTimer <= 0) {
          const pt = this.maze.getRandomOpenPoint({ x: this.mx, z: this.mz, dist: 14 });
          bot.x = pt.x;
          bot.z = pt.z;
          bot.alive = true;
          bot.rig.root.visible = true;
        }
        continue;
      }

      const distToMonster = Math.hypot(bot.x - this.mx, bot.z - this.mz);
      if (distToMonster < 1.3) {
        bot.alive = false;
        bot.rig.root.visible = false;
        bot.respawnTimer = 18;
        continue;
      }

      const distToTarget = Math.hypot(bot.targetX - bot.x, bot.targetZ - bot.z);
      if (distToTarget < 1.2 || distToMonster < 8) {
        const nextPt = this.maze.getRandomOpenPoint(
          distToMonster < 8 ? { x: this.mx, z: this.mz, dist: 12 } : undefined,
        );
        bot.targetX = nextPt.x;
        bot.targetZ = nextPt.z;
      }

      const step = this.maze.findNextStep(bot.x, bot.z, bot.targetX, bot.targetZ);
      const dx = step.x - bot.x;
      const dz = step.z - bot.z;
      const d = Math.hypot(dx, dz);
      const speed = distToMonster < 9 ? 4.8 : 2.9;

      if (d > 0.05) {
        const vx = (dx / d) * speed;
        const vz = (dz / d) * speed;
        const res = this.maze.resolveCollision(bot.x + vx * dt, bot.z + vz * dt, 0.35);
        bot.x = res.x;
        bot.z = res.z;
        bot.yaw = Math.atan2(dx, dz);
      }

      bot.rig.root.position.set(bot.x, 0, bot.z);
      bot.rig.root.rotation.y = bot.yaw;

      const phase = this.elapsed * (speed > 4 ? 10 : 6);
      bot.rig.leftLeg.rotation.x = Math.sin(phase) * 0.6;
      bot.rig.rightLeg.rotation.x = -Math.sin(phase) * 0.6;
      bot.rig.leftArm.rotation.x = -Math.sin(phase) * 0.45;
      bot.rig.rightArm.rotation.x = Math.sin(phase) * 0.45;
    }
  }

  private updateMonster(dt: number): void {
    const profile = MONSTERS[this.roomConfig.monsterId];
    const distToPlayer = Math.hypot(this.mx - this.px, this.mz - this.pz);

    // Close call stat & heartbeat audio
    if (this.playerStatus === 'playing' && distToPlayer < 12) {
      const prox01 = 1 - distToPlayer / 12;
      this.heartbeatAccum -= dt;
      if (this.heartbeatAccum <= 0) {
        this.heartbeatAccum = 0.88 - prox01 * 0.42;
        this.audio.playHeartbeat(prox01);
      }
      if (!this.wasCloseLastFrame && distToPlayer < 4.5) {
        this.closeCalls++;
      }
      this.wasCloseLastFrame = distToPlayer < 4.5;
    } else {
      this.wasCloseLastFrame = false;
    }

    if (this.mAttackCooldown > 0) this.mAttackCooldown -= dt;

    // Handle active attack animations
    if (this.mState === 'attack' || this.mState === 'grab_lift') {
      this.mAttackTimer += dt;
      const prog = Math.min(1, this.mAttackTimer / this.mAttackDuration);
      animateMonsterRig(this.monsterRig, this.elapsed, 0, this.mState, prog);

      if (this.mAttackTimer >= this.mAttackDuration) {
        this.mState = this.isCrouching && this.roomConfig.crouchStealthEnabled ? 'investigate' : 'chase';
        this.mAttackCooldown = 1.65;
      }
      return;
    }

    // Visual detection check ("yere oturduğum an beni görmesin" -> crouch hides from sight!)
    const hiddenByCrouch = this.isCrouching && this.roomConfig.crouchStealthEnabled;
    let canSeePlayer = false;

    if (this.playerStatus === 'playing' && !hiddenByCrouch) {
      if (distToPlayer <= this.roomConfig.visionRange && this.maze.hasLineOfSight(this.mx, this.mz, this.px, this.pz)) {
        const toPlayerX = (this.px - this.mx) / Math.max(0.01, distToPlayer);
        const toPlayerZ = (this.pz - this.mz) / Math.max(0.01, distToPlayer);
        const forwardX = Math.sin(this.myaw);
        const forwardZ = Math.cos(this.myaw);
        const dot = forwardX * toPlayerX + forwardZ * toPlayerZ;

        // Sees in 130deg cone OR within 4.5m if standing
        if (dot > 0.25 || distToPlayer < 4.5) {
          canSeePlayer = true;
        }
      }
    }

    // If player sits down while being chased, monster immediately loses visual sight!
    if (hiddenByCrouch && this.mState === 'chase') {
      this.mState = 'investigate';
      this.mChaseMemory = 0;
      this.mInvestigateTimer = 2.6;
      this.showAlert('Yere oturdun! Canavar seni gözden kaybetti.', 2.2);
    }

    if (canSeePlayer) {
      if (this.mState !== 'chase') {
        this.audio.playMonsterAlert(this.roomConfig.monsterId, true);
        this.showAlert(`${profile.name} seni gördü!`, 2.0);
      }
      this.mState = 'chase';
      this.mTargetX = this.px;
      this.mTargetZ = this.pz;
      this.mChaseMemory = 3.2;
    } else if (this.mState === 'chase') {
      this.mChaseMemory -= dt;
      if (this.mChaseMemory <= 0) {
        this.mState = 'investigate';
        this.mInvestigateTimer = 3.5;
      }
    }

    // Catch & Attack check
    const catchDist = hiddenByCrouch ? 0.72 : 1.72;
    if (
      this.playerStatus === 'playing' &&
      distToPlayer <= catchDist &&
      this.mAttackCooldown <= 0 &&
      this.maze.hasLineOfSight(this.mx, this.mz, this.px, this.pz)
    ) {
      this.triggerMonsterAttack();
      return;
    }

    // State movement & pathfinding
    let targetSpeed = profile.baseWalkSpeed * this.roomConfig.monsterSpeedMultiplier;
    if (this.mState === 'chase') {
      targetSpeed = profile.baseChaseSpeed * this.roomConfig.monsterSpeedMultiplier;
    } else if (this.mState === 'investigate') {
      targetSpeed = profile.baseWalkSpeed * 1.32 * this.roomConfig.monsterSpeedMultiplier;
      this.mInvestigateTimer -= dt;
      if (this.mInvestigateTimer <= 0 || Math.hypot(this.mTargetX - this.mx, this.mTargetZ - this.mz) < 0.9) {
        this.mState = 'patrol';
        const pat = this.maze.getRandomOpenPoint();
        this.mTargetX = pat.x;
        this.mTargetZ = pat.z;
      }
    } else {
      if (Math.hypot(this.mTargetX - this.mx, this.mTargetZ - this.mz) < 1.1) {
        const pat = this.maze.getRandomOpenPoint();
        this.mTargetX = pat.x;
        this.mTargetZ = pat.z;
      }
    }

    // If dying, monster stops right in front of fallen player and looms
    if (this.playerStatus === 'dying' || this.playerStatus === 'dead') {
      targetSpeed = 0;
      this.myaw = Math.atan2(this.px - this.mx, this.pz - this.mz);
      this.monsterRig.root.rotation.y = this.myaw;
      animateMonsterRig(this.monsterRig, this.elapsed, 0, 'chase', 0);
      return;
    }

    // Update BFS pathfinding every 0.28s
    this.mPathAccum -= dt;
    if (this.mPathAccum <= 0) {
      this.mPathAccum = 0.28;
      if (this.mState === 'chase' && canSeePlayer) {
        this.mNextStepX = this.px;
        this.mNextStepZ = this.pz;
      } else {
        const nextCell = this.maze.findNextStep(this.mx, this.mz, this.mTargetX, this.mTargetZ);
        this.mNextStepX = nextCell.x;
        this.mNextStepZ = nextCell.z;
      }
    }

    const dx = this.mNextStepX - this.mx;
    const dz = this.mNextStepZ - this.mz;
    const d = Math.hypot(dx, dz);

    if (d > 0.05) {
      const vx = (dx / d) * targetSpeed;
      const vz = (dz / d) * targetSpeed;
      const res = this.maze.resolveCollision(this.mx + vx * dt, this.mz + vz * dt, 0.44);
      this.mx = res.x;
      this.mz = res.z;

      const desiredYaw = Math.atan2(dx, dz);
      // Smooth angular wrap interpolation
      let diff = desiredYaw - this.myaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.myaw += diff * Math.min(1, dt * 8);
    }

    this.monsterRig.root.position.set(this.mx, 0, this.mz);
    this.monsterRig.root.rotation.y = this.myaw;

    animateMonsterRig(this.monsterRig, this.elapsed, targetSpeed, this.mState, 0);

    // Monster spatial footsteps (stereo panned relative to player camera yaw!)
    const footInterval =
      this.mState === 'chase'
        ? profile.footstepIntervalChase / this.roomConfig.monsterSpeedMultiplier
        : profile.footstepIntervalWalk / this.roomConfig.monsterSpeedMultiplier;

    this.mStepAccum += dt;
    if (this.mStepAccum >= footInterval) {
      this.mStepAccum = 0;
      // Right vector of player camera in XZ: (cos(yaw), -sin(yaw))
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      const toMX = (this.mx - this.px) / Math.max(0.01, distToPlayer);
      const toMZ = (this.mz - this.pz) / Math.max(0.01, distToPlayer);
      const pan = rx * toMX + rz * toMZ;
      this.audio.playMonsterFootstep(this.roomConfig.monsterId, distToPlayer, pan);
    }
  }

  private triggerMonsterAttack(): void {
    const mode = this.roomConfig.attackMode;
    let useLift = false;
    if (mode === 'lift_slam') useLift = true;
    else if (mode === 'strike') useLift = false;
    else {
      useLift = !this.lastAttackWasLift;
      this.lastAttackWasLift = useLift;
    }

    // Face monster toward player
    this.myaw = Math.atan2(this.px - this.mx, this.pz - this.mz);
    this.monsterRig.root.rotation.y = this.myaw;

    if (useLift) {
      // Grab & Lift into the air, then slam down!
      this.mState = 'grab_lift';
      this.mAttackTimer = 0;
      this.mAttackDuration = 1.35;
      this.mGrabSlammed = false;
      this.playerStatus = 'grabbed';
      this.isCrouching = false;
      this.audio.playGrabLiftSound();
      this.showAlert('YAKALANDIN! CANAVAR SENİ HAVAYA KALDIRDI!', 1.8);
    } else {
      // Direct heavy strike!
      this.mState = 'attack';
      this.mAttackTimer = 0;
      this.mAttackDuration = 0.55;
      this.audio.playStrikeImpact(false);
      this.applyDamage(38, 'Canavarın ağır darbesiyle yere serildin.');
      this.shakeIntensity = 2.4;

      // Knockback slightly away from monster
      const kx = this.px - this.mx;
      const kz = this.pz - this.mz;
      const kd = Math.max(0.1, Math.hypot(kx, kz));
      const res = this.maze.resolveCollision(this.px + (kx / kd) * 1.1, this.pz + (kz / kd) * 1.1, 0.38);
      this.px = res.x;
      this.pz = res.z;
    }
  }

  private updateGrabLiftPlayer(dt: number): void {
    this.mAttackTimer += dt;
    const t = Math.min(1, this.mAttackTimer / this.mAttackDuration);

    // Force player camera to look up at the monster's terrifying face while lifted
    const lookYaw = Math.atan2(this.px - this.mx, this.pz - this.mz);
    let diff = lookYaw - this.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.yaw += diff * Math.min(1, dt * 10);

    if (t < 0.72) {
      // Lifting phase: rise smoothly up to 2.68m
      const liftRatio = Math.min(1, t / 0.55);
      this.py = THREE.MathUtils.lerp(1.5, 2.68, liftRatio);
      this.pitch = THREE.MathUtils.damp(this.pitch, -0.18, 8, dt);
      this.roll = Math.sin(this.elapsed * 22) * 0.08;
      this.shakeIntensity = 0.65;
    } else {
      // Slam down phase!
      const slamRatio = (t - 0.72) / 0.28;
      this.py = THREE.MathUtils.lerp(2.68, 0.85, slamRatio);
      this.pitch = THREE.MathUtils.damp(this.pitch, 0.38, 12, dt);

      if (!this.mGrabSlammed) {
        this.mGrabSlammed = true;
        this.audio.playStrikeImpact(true);
        this.shakeIntensity = 3.6;
        this.applyDamage(52, 'Canavar seni havaya kaldırıp beton zemine çarptı.');
      }
    }

    if (t >= 1 && this.playerStatus === 'grabbed') {
      this.playerStatus = 'playing';
      this.mAttackCooldown = 1.9;
      this.mState = 'chase';
    }
  }

  private applyDamage(amount: number, cause: string): void {
    this.health = Math.max(0, this.health - amount);
    this.hitsTaken++;
    this.damageFlash = 1.0;

    if (this.health <= 0 && this.playerStatus !== 'dying' && this.playerStatus !== 'dead') {
      this.playerStatus = 'dying';
      this.deathCause = cause;
      this.deathTimer = 0;
      this.audio.playDeathSequence();
      if (this.pointerLocked) {
        try {
          document.exitPointerLock?.();
        } catch {
          // ignore
        }
      }
    }
  }

  private updateDeathAnimation(dt: number): void {
    this.deathTimer += dt;
    // Camera collapses & rolls sideways onto the damp yellow carpet
    this.py = THREE.MathUtils.damp(this.py, 0.22, 6.5, dt);
    this.roll = THREE.MathUtils.damp(this.roll, 1.32, 5.2, dt);
    this.pitch = THREE.MathUtils.damp(this.pitch, 0.26, 4.5, dt);
    this.damageFlash = 0.75;
    this.shakeIntensity = Math.max(0, 1.2 - this.deathTimer * 0.6);

    if (this.deathTimer >= 2.45) {
      this.playerStatus = 'dead';
      this.emitHud();
    }
  }

  private emitHud(): void {
    const dist = Math.hypot(this.mx - this.px, this.mz - this.pz);
    const aliveBots = this.bots.filter((b) => b.alive).length;

    this.onHudUpdate({
      timeLeft: this.timeLeft,
      durationSeconds: this.roomConfig.durationSeconds,
      health: Math.ceil(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      battery: Math.round(this.battery),
      flashlightOn: this.flashlightOn,
      isCrouching: this.isCrouching,
      isSprinting: this.isSprinting,
      noiseLevel: this.noiseLevel,
      monsterState: this.mState,
      monsterDistance: dist,
      hiddenFromSight: this.isCrouching && this.roomConfig.crouchStealthEnabled,
      activeAlert: this.alertText,
      damageFlash: this.damageFlash,
      aliveBots,
      totalBots: this.bots.length,
      playerStatus: this.playerStatus,
      deathCause: this.deathCause,
      pointerLocked: this.pointerLocked,
      stats: {
        timeSurvived: this.roomConfig.durationSeconds - this.timeLeft,
        timesHidden: this.timesHidden,
        closeCalls: this.closeCalls,
        distanceTraveled: Math.round(this.distanceTraveled),
        hitsTaken: this.hitsTaken,
      },
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    document.removeEventListener('mousemove', this.handleMouseMove);
    window.removeEventListener('mouseup', this.handleMouseUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('webglcontextlost', this.handleContextLost);
    dom.removeEventListener('webglcontextrestored', this.handleContextRestored);

    if (this.pointerLocked) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }

    this.audio.dispose();
    this.textures.dispose();
    this.monsterRig.dispose();
    this.bots.forEach((b) => b.rig.dispose());
    this.staticGeometries.forEach((g) => g.dispose());
    this.staticMaterials.forEach((m) => m.dispose());
    this.envRT?.dispose();
    this.renderer.dispose();

    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}

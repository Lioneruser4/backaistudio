export type MonsterId = 'bacteria' | 'skinstealer' | 'howler';
export type SurvivorId = 'wanderer' | 'scout' | 'medic' | 'technician';
export type AttackMode = 'mixed' | 'strike' | 'lift_slam';
export type MapSize = 'small' | 'medium' | 'large';

export type ControlMode = 'auto' | 'pc' | 'mobile' | 'hybrid';
export type JoystickType = 'fixed' | 'floating';
export type TouchLayout = 'left_joy' | 'right_joy';
export type GraphicsQuality = 'low' | 'medium' | 'high';

export interface MonsterProfile {
  id: MonsterId;
  name: string;
  subtitle: string;
  description: string;
  baseWalkSpeed: number;
  baseChaseSpeed: number;
  footstepIntervalWalk: number;
  footstepIntervalChase: number;
  primaryColor: string;
  accentColor: string;
  preferredAttack: AttackMode;
  dangerRating: string;
  footstepStyle: string;
}

export interface SurvivorProfile {
  id: SurvivorId;
  name: string;
  role: string;
  perkLabel: string;
  suitColor: string;
  visorColor: string;
  speedBonus: number;
  staminaBonus: number;
  noiseMultiplier: number;
  healthBonus: number;
  batteryDrainMultiplier: number;
}

export interface RoomConfig {
  roomName: string;
  roomCode: string;
  playerName: string;
  survivorId: SurvivorId;
  monsterId: MonsterId;
  botSurvivors: number;
  durationSeconds: number;
  monsterSpeedMultiplier: number;
  hearingSensitivity: number;
  visionRange: number;
  attackMode: AttackMode;
  maxHealth: number;
  mapSize: MapSize;
  flickerIntensity: number;
  flashlightEnabled: boolean;
  crouchStealthEnabled: boolean;
}

export interface ControlSettings {
  controlMode: ControlMode;
  mouseSensitivity: number;
  touchLookSensitivity: number;
  invertY: boolean;
  joystickType: JoystickType;
  joystickSize: number;
  buttonScale: number;
  buttonOpacity: number;
  touchLayout: TouchLayout;
  fov: number;
  masterVolume: number;
  graphicsQuality: GraphicsQuality;
}

export type MonsterAIState = 'patrol' | 'investigate' | 'chase' | 'attack' | 'grab_lift';
export type PlayerMatchStatus = 'playing' | 'grabbed' | 'dying' | 'dead' | 'escaped';

export interface MatchStats {
  timeSurvived: number;
  timesHidden: number;
  closeCalls: number;
  distanceTraveled: number;
  hitsTaken: number;
}

export interface HudState {
  timeLeft: number;
  durationSeconds: number;
  health: number;
  maxHealth: number;
  stamina: number;
  battery: number;
  flashlightOn: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  noiseLevel: number;
  monsterState: MonsterAIState;
  monsterDistance: number;
  hiddenFromSight: boolean;
  activeAlert: string | null;
  damageFlash: number;
  aliveBots: number;
  totalBots: number;
  playerStatus: PlayerMatchStatus;
  deathCause: string;
  pointerLocked: boolean;
  stats: MatchStats;
}

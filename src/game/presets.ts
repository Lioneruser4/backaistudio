import {
  ControlSettings,
  MonsterId,
  MonsterProfile,
  RoomConfig,
  SurvivorId,
  SurvivorProfile,
} from '../types/game';

export const MONSTERS: Record<MonsterId, MonsterProfile> = {
  bacteria: {
    id: 'bacteria',
    name: 'Bacteria',
    subtitle: 'Kablo Varlık',
    description:
      'Level 0 koridorlarında devriye gezen bükülmüş siyah kablo iskeletli avcı. Ayak seslerine hızla yönelir ve yakaladığında havaya kaldırıp yere çarpar.',
    baseWalkSpeed: 3.1,
    baseChaseSpeed: 6.3,
    footstepIntervalWalk: 0.56,
    footstepIntervalChase: 0.34,
    primaryColor: '#191815',
    accentColor: '#e2963b',
    preferredAttack: 'mixed',
    dangerRating: 'Yüksek',
    footstepStyle: 'Metalik Tel & Ağır Tokmak',
  },
  skinstealer: {
    id: 'skinstealer',
    name: 'Deri Hırsızı',
    subtitle: 'Taklitçi Gölge',
    description:
      'İri ve kaslı silüetiyle yavaş ama durdurulamaz. Darbesi çok ağırdır; seni yakaladığı an havaya kaldırıp sertçe savurur.',
    baseWalkSpeed: 2.75,
    baseChaseSpeed: 5.85,
    footstepIntervalWalk: 0.64,
    footstepIntervalChase: 0.39,
    primaryColor: '#8d7a65',
    accentColor: '#c94338',
    preferredAttack: 'lift_slam',
    dangerRating: 'Ölümcül',
    footstepStyle: 'Islak Ağır Adım & Kemik Çıtırtısı',
  },
  howler: {
    id: 'howler',
    name: 'Uluyan Gölge',
    subtitle: 'Ses Avcısı',
    description:
      'En ufak koşu veya yürüme sesini çok uzaktan duyar. Çok hızlı kovalar ama yere oturduğunda seni tamamen gözden kaybeder.',
    baseWalkSpeed: 3.45,
    baseChaseSpeed: 6.85,
    footstepIntervalWalk: 0.45,
    footstepIntervalChase: 0.28,
    primaryColor: '#14151a',
    accentColor: '#e8d77a',
    preferredAttack: 'strike',
    dangerRating: 'Çok Hızlı',
    footstepStyle: 'Hızlı Sürünme & Derin Yankı',
  },
};

export const SURVIVORS: Record<SurvivorId, SurvivorProfile> = {
  wanderer: {
    id: 'wanderer',
    name: 'Gezgin',
    role: 'Dengeli Hayatta Kalan',
    perkLabel: 'Dengeli hız ve dayanıklılık',
    suitColor: '#d9b44a',
    visorColor: '#38464d',
    speedBonus: 1.0,
    staminaBonus: 1.0,
    noiseMultiplier: 1.0,
    healthBonus: 0,
    batteryDrainMultiplier: 1.0,
  },
  scout: {
    id: 'scout',
    name: 'İzci',
    role: 'Sessiz & Çevik',
    perkLabel: '+12% hız, -25% ayak sesi gürültüsü',
    suitColor: '#8d9b6e',
    visorColor: '#2c3d38',
    speedBonus: 1.12,
    staminaBonus: 1.15,
    noiseMultiplier: 0.75,
    healthBonus: -10,
    batteryDrainMultiplier: 1.0,
  },
  medic: {
    id: 'medic',
    name: 'Sıhhiyeci',
    role: 'Dayanıklı Kurtarıcı',
    perkLabel: '+35 Maksimum Can',
    suitColor: '#d46a4e',
    visorColor: '#303b45',
    speedBonus: 0.98,
    staminaBonus: 1.0,
    noiseMultiplier: 1.0,
    healthBonus: 35,
    batteryDrainMultiplier: 1.0,
  },
  technician: {
    id: 'technician',
    name: 'Teknisyen',
    role: 'Fener Uzmanı',
    perkLabel: '%50 daha uzun fener pili + yüksek kondisyon',
    suitColor: '#5d849e',
    visorColor: '#f2c96d',
    speedBonus: 1.02,
    staminaBonus: 1.25,
    noiseMultiplier: 0.95,
    healthBonus: 0,
    batteryDrainMultiplier: 0.5,
  },
};

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = 'BR-';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export const DEFAULT_ROOM_CONFIG: RoomConfig = {
  roomName: 'Level 0 Hayatta Kalma',
  roomCode: 'BR-0042',
  playerName: 'Oyuncu 1',
  survivorId: 'wanderer',
  monsterId: 'bacteria',
  botSurvivors: 2,
  durationSeconds: 600, // 10 dakika varsayılan
  monsterSpeedMultiplier: 1.0,
  hearingSensitivity: 1.0,
  visionRange: 20,
  attackMode: 'mixed',
  maxHealth: 100,
  mapSize: 'medium',
  flickerIntensity: 0.55,
  flashlightEnabled: true,
  crouchStealthEnabled: true,
};

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  controlMode: 'auto',
  mouseSensitivity: 1.0,
  touchLookSensitivity: 1.15,
  invertY: false,
  joystickType: 'floating',
  joystickSize: 124,
  buttonScale: 1.0,
  buttonOpacity: 0.78,
  touchLayout: 'left_joy',
  fov: 78,
  masterVolume: 0.8,
  graphicsQuality: 'high',
};

const SETTINGS_STORAGE_KEY = 'backrooms_l0_control_settings_v1';
const ROOM_STORAGE_KEY = 'backrooms_l0_room_config_v1';

export function loadControlSettings(): ControlSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CONTROL_SETTINGS };
    return { ...DEFAULT_CONTROL_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONTROL_SETTINGS };
  }
}

export function saveControlSettings(settings: ControlSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function loadRoomConfig(): RoomConfig {
  try {
    const raw = localStorage.getItem(ROOM_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ROOM_CONFIG, roomCode: generateRoomCode() };
    return { ...DEFAULT_ROOM_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_ROOM_CONFIG, roomCode: generateRoomCode() };
  }
}

export function saveRoomConfig(config: RoomConfig): void {
  try {
    localStorage.setItem(ROOM_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

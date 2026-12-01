import React, { useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Play,
  RefreshCw,
  Settings,
  ShieldAlert,
  Timer,
  Users,
} from 'lucide-react';
import { MONSTERS, SURVIVORS, generateRoomCode } from '../game/presets';
import {
  AttackMode,
  ControlSettings,
  MapSize,
  MonsterId,
  RoomConfig,
  SurvivorId,
} from '../types/game';

interface LobbyScreenProps {
  roomConfig: RoomConfig;
  settings: ControlSettings;
  isFullscreen: boolean;
  onRoomChange: (next: RoomConfig) => void;
  onOpenSettings: () => void;
  onToggleFullscreen: () => void;
  onStartGame: () => void;
}

type LobbyTab = 'monster' | 'survivors' | 'rules';

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  roomConfig,
  isFullscreen,
  onRoomChange,
  onOpenSettings,
  onToggleFullscreen,
  onStartGame,
}) => {
  const [activeTab, setActiveTab] = useState<LobbyTab>('monster');
  const [copied, setCopied] = useState(false);

  const update = <K extends keyof RoomConfig>(key: K, val: RoomConfig[K]) => {
    onRoomChange({ ...roomConfig, [key]: val });
  };

  const handleCopyCode = () => {
    try {
      void navigator.clipboard.writeText(roomConfig.roomCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const selectedMonster = MONSTERS[roomConfig.monsterId];
  const selectedSurvivor = SURVIVORS[roomConfig.survivorId];

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[#0c0b08] text-[#ebe6d0]">
      {/* Top Navigation Bar (Strict 3-Zone Contract) */}
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-[#12100b] px-4 py-3 sm:px-8">
        <span className="font-display text-lg font-bold tracking-wide text-[#f2ebd4] whitespace-nowrap shrink-0 sm:text-xl">
          Backrooms: Level 0
        </span>

        <nav className="hidden items-center gap-6 text-sm font-medium text-[#b5ae96] md:flex">
          <button
            type="button"
            onClick={() => setActiveTab('monster')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'monster' ? 'text-[#d4b84a] underline underline-offset-4' : 'hover:text-white'
            }`}
          >
            Canavar Seçimi
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('survivors')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'survivors' ? 'text-[#d4b84a] underline underline-offset-4' : 'hover:text-white'
            }`}
          >
            Oyuncular
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rules')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'rules' ? 'text-[#d4b84a] underline underline-offset-4' : 'hover:text-white'
            }`}
          >
            Oda Ayarları
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Kontroller & Sens
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleFullscreen}
            title="Tam Ekran (Yatay)"
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#ebe6d0] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#ebe6d0] transition-colors hover:bg-white/10 whitespace-nowrap shrink-0 md:hidden"
          >
            <Settings className="h-4 w-4" />
            <span>Ayarlar</span>
          </button>
          <button
            type="button"
            onClick={onStartGame}
            className="flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#d4b84a] px-4 py-1.5 text-xs font-bold text-[#12110c] transition-colors hover:bg-[#e5ca5e] whitespace-nowrap shrink-0 sm:px-5 sm:text-sm"
          >
            <Play className="h-4 w-4 fill-current" />
            Oyunu Başlat
          </button>
        </div>
      </header>

      {/* Main Scrollable Lobby Content */}
      <main className="custom-scroll flex-1 overflow-y-auto px-4 py-4 sm:px-8 sm:py-6">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Column: Room Summary & Quick Launch (4 cols) */}
          <section className="flex flex-col justify-between gap-4 rounded-xl border border-white/10 bg-[#15130d] p-5 lg:col-span-4">
            <div className="space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#9e9780]">
                  <span>Oda Kurulumu</span>
                  <span aria-hidden="true">·</span>
                  <span>Level 0 Labirenti</span>
                </div>
                <h1 className="font-display mt-1 text-2xl font-bold text-[#f4eed6]">
                  Oda Lobisi
                </h1>
                <p className="mt-1.5 text-xs leading-relaxed text-[#b9b29a]">
                  Ayak sesini gizle, tehlike anında yere oturarak görünmez ol ve süre dolana kadar hayatta kal.
                </p>
              </div>

              <div className="space-y-3 border-t border-white/10 pt-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#b9b29a]">
                    Oda Adı
                  </label>
                  <input
                    type="text"
                    maxLength={28}
                    value={roomConfig.roomName}
                    onChange={(e) => update('roomName', e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-black/45 px-3 py-2 text-sm text-[#f4eed6] outline-none focus:border-[#d4b84a]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#b9b29a]">
                    Kullanıcı Adın
                  </label>
                  <input
                    type="text"
                    maxLength={20}
                    value={roomConfig.playerName}
                    onChange={(e) => update('playerName', e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-black/45 px-3 py-2 text-sm text-[#f4eed6] outline-none focus:border-[#d4b84a]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#b9b29a]">
                    Oda Kodu
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="font-mono-tabular flex-1 rounded-lg border border-white/15 bg-black/45 px-3 py-2 text-sm font-bold tracking-wider text-[#d4b84a]">
                      {roomConfig.roomCode}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      title="Oda Kodunu Kopyala"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#ebe6d0] hover:bg-white/10"
                    >
                      {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => update('roomCode', generateRoomCode())}
                      title="Yeni Kod Üret"
                      className="flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg border border-white/15 bg-white/5 text-[#ebe6d0] hover:bg-white/10"
                    >
                      <RefreshCw className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Active Room Snapshot */}
              <div className="space-y-2 border-t border-white/10 pt-4 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#9e9780]">Seçili Canavar</span>
                  <span className="font-semibold text-[#f2ebd4]">{selectedMonster.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9e9780]">Karakterin</span>
                  <span className="font-semibold text-[#f2ebd4]">{selectedSurvivor.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9e9780]">Hayatta Kalma Süresi</span>
                  <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                    {Math.round(roomConfig.durationSeconds / 60)} Dakika
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9e9780]">Odadaki Oyuncular</span>
                  <span className="font-mono-tabular font-semibold text-[#f2ebd4]">
                    {roomConfig.botSurvivors + 1} Kişi
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={onStartGame}
                className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#d4b84a] px-4 py-3 text-sm font-bold text-[#12110c] transition-colors hover:bg-[#e5ca5e]"
              >
                <Play className="h-4 w-4 fill-current" />
                Odayı Kur ve Oyuna Gir
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-[#ebe6d0] transition-colors hover:bg-white/10"
              >
                <Settings className="h-4 w-4" />
                Hassasiyet, Joystick ve Buton Ayarları
              </button>
            </div>
          </section>

          {/* Right Column: Tabbed Lobby Setup (8 cols) */}
          <section className="flex flex-col rounded-xl border border-white/10 bg-[#15130d] p-5 lg:col-span-8">
            {/* Section Switcher Tabs */}
            <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-lg bg-black/45 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('monster')}
                className={`flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'monster'
                    ? 'bg-[#d4b84a] text-[#12110c]'
                    : 'text-[#cfc8ae] hover:bg-white/5 hover:text-white'
                }`}
              >
                <ShieldAlert className="h-4 w-4" />
                Canavar Seçimi
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('survivors')}
                className={`flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'survivors'
                    ? 'bg-[#d4b84a] text-[#12110c]'
                    : 'text-[#cfc8ae] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Users className="h-4 w-4" />
                Oyuncular & Takım
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('rules')}
                className={`flex min-h-[38px] flex-1 items-center justify-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === 'rules'
                    ? 'bg-[#d4b84a] text-[#12110c]'
                    : 'text-[#cfc8ae] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Timer className="h-4 w-4" />
                Zaman & Oda Ayarları
              </button>
            </div>

            {/* TAB 1: MONSTER SELECTION */}
            {activeTab === 'monster' && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#f4eed6]">
                    Avcı Canavarı Seç
                  </h2>
                  <p className="text-xs text-[#a8a18b]">
                    Her canavarın kendine özel 3D görünümü, ayak sesi yankısı ve saldırı davranışı vardır.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
                  {(Object.keys(MONSTERS) as MonsterId[]).map((mId) => {
                    const m = MONSTERS[mId];
                    const selected = roomConfig.monsterId === mId;
                    return (
                      <button
                        key={mId}
                        type="button"
                        onClick={() => update('monsterId', mId)}
                        className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? 'border-[#d4b84a] bg-[#211d11]'
                            : 'border-white/10 bg-black/35 hover:border-white/25 hover:bg-black/50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-xs text-[#9e9780]">
                            <span>{m.subtitle}</span>
                            <span aria-hidden="true">·</span>
                            <span className={selected ? 'font-semibold text-[#d4b84a]' : ''}>
                              {m.dangerRating}
                            </span>
                          </div>
                          <h3 className="font-display mt-1.5 text-lg font-bold text-[#f5eed6]">
                            {m.name}
                          </h3>
                          <p className="mt-2 text-xs leading-relaxed text-[#bdb69e]">
                            {m.description}
                          </p>
                        </div>

                        <div className="mt-4 space-y-1.5 border-t border-white/10 pt-3 text-[11px] text-[#cfc8ae]">
                          <div className="flex justify-between">
                            <span>Kovalama Hızı</span>
                            <span className="font-mono-tabular font-semibold text-white">
                              {m.baseChaseSpeed.toFixed(1)} m/s
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Ayak Sesi</span>
                            <span className="truncate pl-2 font-medium text-[#e3cb73]">
                              {m.footstepStyle}
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: PLAYERS & SURVIVOR SELECTION */}
            {activeTab === 'survivors' && (
              <div className="space-y-5">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#f4eed6]">
                    Hayatta Kalan Karakteri ve Odadaki Kullanıcılar
                  </h2>
                  <p className="text-xs text-[#a8a18b]">
                    Kendi karakter sınıfını seç ve odada seninle birlikte kaçacak yapay zeka hayatta kalan sayısını belirle.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {(Object.keys(SURVIVORS) as SurvivorId[]).map((sId) => {
                    const s = SURVIVORS[sId];
                    const selected = roomConfig.survivorId === sId;
                    return (
                      <button
                        key={sId}
                        type="button"
                        onClick={() => update('survivorId', sId)}
                        className={`flex flex-col justify-between rounded-xl border p-4 text-left transition-colors ${
                          selected
                            ? 'border-[#d4b84a] bg-[#211d11]'
                            : 'border-white/10 bg-black/35 hover:border-white/25 hover:bg-black/50'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-xs text-[#9e9780]">{s.role}</span>
                            <span
                              style={{ backgroundColor: s.suitColor }}
                              className="h-3 w-3 rounded-sm border border-white/30"
                            />
                          </div>
                          <h3 className="font-display mt-1 text-base font-bold text-[#f4eed6]">
                            {s.name}
                          </h3>
                          <p className="mt-1.5 text-xs text-[#cfc8ae]">{s.perkLabel}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-white/10 bg-black/35 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-[#f4eed6]">
                        Odadaki Diğer Kullanıcılar (AI Takım Arkadaşları)
                      </div>
                      <div className="text-xs text-[#9e9780]">
                        Labirentte seninle birlikte koşarlar ve canavarı oyalayabilirler.
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-lg bg-black/50 p-1">
                      {[0, 1, 2, 3].map((count) => (
                        <button
                          key={count}
                          type="button"
                          onClick={() => update('botSurvivors', count)}
                          className={`min-h-[34px] min-w-[42px] rounded-md px-3 text-xs font-bold transition-colors ${
                            roomConfig.botSurvivors === count
                              ? 'bg-[#d4b84a] text-[#12110c]'
                              : 'text-[#cfc8ae] hover:bg-white/5'
                          }`}
                        >
                          {count === 0 ? 'Tek' : `+${count}`}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: FULL IN-GAME ROOM SETTINGS */}
            {activeTab === 'rules' && (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {/* Left Rules */}
                <div className="space-y-4">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#ebe6d0]">Hayatta Kalma Süresi</span>
                      <span className="font-mono-tabular font-bold text-[#d4b84a]">
                        {Math.round(roomConfig.durationSeconds / 60)} Dakika ({roomConfig.durationSeconds} sn)
                      </span>
                    </div>
                    <div className="mb-2 grid grid-cols-4 gap-1.5 rounded-lg bg-black/40 p-1">
                      {[180, 300, 600, 900].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => update('durationSeconds', sec)}
                          className={`min-h-[34px] rounded-md text-xs font-semibold transition-colors ${
                            roomConfig.durationSeconds === sec
                              ? 'bg-[#d4b84a] text-[#12110c]'
                              : 'text-[#cfc8ae] hover:bg-white/5'
                          }`}
                        >
                          {sec / 60} dk
                        </button>
                      ))}
                    </div>
                    <input
                      type="range"
                      min={60}
                      max={1200}
                      step={60}
                      value={roomConfig.durationSeconds}
                      onChange={(e) => update('durationSeconds', parseInt(e.target.value, 10))}
                      className="w-full accent-[#d4b84a]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#ebe6d0]">
                      Canavar Yakalama & Saldırı Şekli
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                      {(
                        [
                          ['mixed', 'Karışık'],
                          ['strike', 'Direkt Vurma'],
                          ['lift_slam', 'Kaldır & Çarp'],
                        ] as Array<[AttackMode, string]>
                      ).map(([mode, label]) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => update('attackMode', mode)}
                          className={`min-h-[36px] rounded-md px-2 text-xs font-semibold transition-colors ${
                            roomConfig.attackMode === mode
                              ? 'bg-[#d4b84a] text-[#12110c]'
                              : 'text-[#cfc8ae] hover:bg-white/5'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#ebe6d0]">
                      Harita / Labirent Boyutu
                    </label>
                    <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-black/40 p-1">
                      {(
                        [
                          ['small', 'Küçük (19x19)'],
                          ['medium', 'Orta (25x25)'],
                          ['large', 'Geniş (31x31)'],
                        ] as Array<[MapSize, string]>
                      ).map(([sz, label]) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => update('mapSize', sz)}
                          className={`min-h-[36px] rounded-md px-2 text-xs font-semibold transition-colors ${
                            roomConfig.mapSize === sz
                              ? 'bg-[#d4b84a] text-[#12110c]'
                              : 'text-[#cfc8ae] hover:bg-white/5'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-[#cfc8ae]">Başlangıç Canı</span>
                      <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                        {roomConfig.maxHealth} HP
                      </span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={200}
                      step={10}
                      value={roomConfig.maxHealth}
                      onChange={(e) => update('maxHealth', parseInt(e.target.value, 10))}
                      className="w-full accent-[#d4b84a]"
                    />
                  </div>
                </div>

                {/* Right Rules */}
                <div className="space-y-4">
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-[#cfc8ae]">Canavar Hız Çarpanı</span>
                      <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                        {roomConfig.monsterSpeedMultiplier.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.7}
                      max={1.5}
                      step={0.05}
                      value={roomConfig.monsterSpeedMultiplier}
                      onChange={(e) =>
                        update('monsterSpeedMultiplier', parseFloat(e.target.value))
                      }
                      className="w-full accent-[#d4b84a]"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-[#cfc8ae]">Ayak Sesi Duyma Mesafesi</span>
                      <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                        {roomConfig.hearingSensitivity.toFixed(2)}x
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.1}
                      value={roomConfig.hearingSensitivity}
                      onChange={(e) =>
                        update('hearingSensitivity', parseFloat(e.target.value))
                      }
                      className="w-full accent-[#d4b84a]"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="text-[#cfc8ae]">Canavar Görüş Mesafesi</span>
                      <span className="font-mono-tabular font-semibold text-[#d4b84a]">
                        {roomConfig.visionRange} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={12}
                      max={32}
                      step={1}
                      value={roomConfig.visionRange}
                      onChange={(e) => update('visionRange', parseInt(e.target.value, 10))}
                      className="w-full accent-[#d4b84a]"
                    />
                  </div>

                  <div className="space-y-2 pt-1">
                    <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-black/35 px-3.5 py-2.5">
                      <span className="text-xs font-medium text-[#ebe6d0]">
                        Yere Oturunca Canavar Görmesin (Gizlilik)
                      </span>
                      <input
                        type="checkbox"
                        checked={roomConfig.crouchStealthEnabled}
                        onChange={(e) => update('crouchStealthEnabled', e.target.checked)}
                        className="h-4 w-4 accent-[#d4b84a]"
                      />
                    </label>

                    <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 bg-black/35 px-3.5 py-2.5">
                      <span className="text-xs font-medium text-[#ebe6d0]">
                        El Feneri Kullanımı Açık
                      </span>
                      <input
                        type="checkbox"
                        checked={roomConfig.flashlightEnabled}
                        onChange={(e) => update('flashlightEnabled', e.target.checked)}
                        className="h-4 w-4 accent-[#d4b84a]"
                      />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
};

/* eslint-disable @typescript-eslint/no-explicit-any */
import { isValidVehicle, STORAGE_KEYS } from '../config/runtimeConfig';
import { gameStore } from '../state/gameStore';
import type { FleetTuning, TuningStatId, VehicleId } from '../types/game';
import { VEHICLE_ORDER, VEHICLE_SPECS } from '../vehicles/specs';
import {
  createDefaultFleetTuning,
  sanitizeFleetTuning,
  TUNING_MAP
} from '../vehicles/vehicleClasses';

export interface GameDomainCatalog {
  validateNickname(name: string): string | null;
  formatLocalDay(date: Date, tzOffset: number): string;
  getTimezoneOffset(): number;
  getWeekBounds(nowMs: number): { start: number };
  shopList: Array<{ id: string }>;
  shopMap: Map<string, { id: string; price: number; max: number; start?: boolean }>;
  sanitizeItems(items: Record<string, any>): Record<string, number>;
  cosmeticSlots: string[];
  freeCosmetics: string[];
  defaultLoadout: Record<string, any>;
  sanitizeOwned(ids: string[]): Set<string>;
  sanitizeLoadout(raw: Record<string, any>): Record<string, any>;
  sanitizeCrown(raw: any): any;
  cosmeticMap: Map<string, { id: string; slot: string; price: number }>;
  plateSpec: { price: number; max: number; fallback: string };
  normalizePlate(text: string): string;
  plateRegex: RegExp;
  achievementMap: Map<string, any>;
  achievementList: Array<{ id: string; total?: { metric: string; target: number }; retired?: boolean }>;
  achievementReward(id: string): number;
  computeTotalMetric(ach: any, totals: any, run?: any): number;
  attendanceSpec: { base: number; step: number; max: number };
  questMap: Map<string, any>;
  scoreToCoins(score: number): number;
  maxPickedCoins(distance: number): number;
}

export class LocalGameEngine {
  readonly STORAGE_KEY = STORAGE_KEYS.localSave;
  readonly isOnline = false;
  readonly friendsOnline = false;
  readonly sessionVersion = 1;
  readonly region = null;
  readonly rankingCache = new Map<string, any>();
  menuState: any = null;
  readonly activeRuns = new Map<
    string,
    { seed: number; replayVersion: number; revivesUsed: number; startItems: string[] }
  >();
  readonly pendingRuns = { list: () => [], transferOwner: () => {} };
  data: any;
  player: { id: string; nickname: string; tag: string };

  constructor(private readonly catalog: GameDomainCatalog) {
    this.data = this._load();
    this.player = {
      id: this.data.profile.id,
      nickname: this.data.profile.nickname,
      tag: this.data.profile.tag
    };
  }

  private _load(): any {
    const c = this.catalog;
    let saved: any = null;
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {
      // Ignore storage errors
    }

    let initialNick = 'CYBER PILOT';
    try {
      const prev = localStorage.getItem(STORAGE_KEYS.pilotNameLegacy);
      if (prev && !c.validateNickname(prev)) initialNick = prev.trim();
    } catch {
      // Ignore storage errors
    }

    const nowIso = new Date().toISOString();
    const today = c.formatLocalDay(new Date(), c.getTimezoneOffset());
    const shopIds = c.shopList.map((s) => s.id);
    const alias: Record<string, string> = {
      stock: 'wheel_aero',
      tint_clear: 'tint_visor',
      neon_cyan: 'neon_off'
    };
    const defaultQuests = [
      { id: 'day_distance_30000', mode: 'day', metric: 'distance', target: 30000, tier: 'gold', group: 'distance', progress: 0, claimed: false },
      { id: 'day_score_100000', mode: 'day', metric: 'score', target: 100000, tier: 'silver', group: 'score', progress: 0, claimed: false },
      { id: 'day_tricks_20', mode: 'day', metric: 'tricks', target: 20, tier: 'silver', group: 'tricks', progress: 0, claimed: false },
      { id: 'day_nearmisses_20', mode: 'day', metric: 'nearMisses', target: 20, tier: 'silver', group: 'near', progress: 0, claimed: false }
    ];

    const defaults = {
      profile: {
        id: 'pilot_local',
        nickname: initialNick,
        tag: '0001',
        createdAt: nowIso
      },
      wallet: {
        coins: 1500,
        account: true,
        bonusClaimed: true,
        totals: { runs: 0, distance: 0, score: 0 },
        achievements: [] as any[],
        items: { revive: 3, start_revive: 1, coin_double: 1, head_start: 1 } as Record<string, number>,
        shop: [...shopIds],
        welcomeGift: { claimed: false },
        coinHistory: [{ id: 'welcome_init', reason: 'google_bonus', amount: 1500, date: nowIso }],
        cosmetics: {
          slots: [...c.cosmeticSlots],
          owned: [...c.freeCosmetics],
          loadout: { ...c.defaultLoadout, plate: 'RDSTR' },
          vehicleLoadouts: {
            roadster: { ...c.defaultLoadout, plate: 'RDSTR' },
            cybertruck: { ...c.defaultLoadout, plate: 'CYBRTRK' },
            robotaxi: { ...c.defaultLoadout, paint: 'cyber_gold', plate: 'ROBOTXI' }
          },
          robotaxiGoldMigrated: true
        },
        tuning: createDefaultFleetTuning(),
        crown: null as any
      },
      daily: {
        day: today,
        attendance: {
          available: true,
          streak: 1,
          bonus: c.attendanceSpec.base,
          bonusClaimed: false
        },
        quests: defaultQuests,
        granted: 0
      },
      runs: [
        { name: 'STARMAN', score: 32450, distance: 9810, date: new Date(Date.now() - 86400000 * 3).toISOString(), me: false, vehicle: 'roadster', loadout: { ...c.defaultLoadout, paint: 'pearl_white' } },
        { name: 'CYBERBEAST', score: 26800, distance: 7540, date: new Date(Date.now() - 86400000 * 2).toISOString(), me: false, vehicle: 'roadster', loadout: { ...c.defaultLoadout, paint: 'stealth_black' } },
        { name: 'FALCON_HEAVY', score: 18500, distance: 5420, date: new Date(Date.now() - 86400000 * 1).toISOString(), me: false, vehicle: 'roadster', loadout: { ...c.defaultLoadout, paint: 'ultra_red' } },
        { name: 'NEO_HAWK', score: 12200, distance: 3600, date: nowIso, me: false, vehicle: 'roadster', loadout: { ...c.defaultLoadout, paint: 'cyber_teal' } }
      ]
    };

    if (!saved || typeof saved !== 'object') return defaults;

    const savedProfile = saved.profile && typeof saved.profile === 'object' ? saved.profile : {};
    let tag = typeof savedProfile.tag === 'string' ? savedProfile.tag.trim() : '0001';
    if (tag === '#001') tag = '0001';
    else if (tag.startsWith('#')) tag = tag.slice(1) || '0001';
    if (!tag) tag = '0001';
    const profile = {
      id: typeof savedProfile.id === 'string' && savedProfile.id ? savedProfile.id : defaults.profile.id,
      nickname: typeof savedProfile.nickname === 'string' && savedProfile.nickname.trim() ? savedProfile.nickname.trim() : defaults.profile.nickname,
      tag,
      createdAt: typeof savedProfile.createdAt === 'string' && savedProfile.createdAt ? savedProfile.createdAt : nowIso
    };

    const sw = saved.wallet && typeof saved.wallet === 'object' ? saved.wallet : {};
    let items: Record<string, number>;
    if (sw.items && typeof sw.items === 'object') {
      if ('boost' in sw.items && !('start_revive' in sw.items)) {
        items = c.sanitizeItems({
          revive: sw.items.revive ?? 3,
          start_revive: 1,
          coin_double: 1,
          head_start: 1
        });
      } else {
        items = c.sanitizeItems(sw.items);
      }
    } else {
      items = { ...defaults.wallet.items };
    }

    const sc = sw.cosmetics && typeof sw.cosmetics === 'object' ? sw.cosmetics : {};
    const rawOwned = Array.isArray(sc.owned)
      ? sc.owned.filter((id: string) => id !== 'plate_default').map((id: string) => alias[id] || id)
      : [];
    const owned = Array.from(c.sanitizeOwned(rawOwned));

    const rawLoadout = sc.loadout && typeof sc.loadout === 'object' ? { ...sc.loadout } : {};
    for (const k of Object.keys(rawLoadout)) {
      if (typeof rawLoadout[k] === 'string' && alias[rawLoadout[k]]) {
        rawLoadout[k] = alias[rawLoadout[k]];
      }
    }
    const baseLoadout = c.sanitizeLoadout(rawLoadout);
    const activeVeh: VehicleId = gameStore.activeVehicle || 'roadster';
    const rawVehLoadouts =
      sc.vehicleLoadouts && typeof sc.vehicleLoadouts === 'object' ? sc.vehicleLoadouts : {};
    const robotaxiGoldMigrated = !!sc.robotaxiGoldMigrated;
    const vehicleLoadouts = {} as Record<VehicleId, Record<string, any>>;
    for (const v of VEHICLE_ORDER) {
      const src = rawVehLoadouts[v];
      if (src && typeof src === 'object') {
        const cloned = { ...src };
        for (const k of Object.keys(cloned)) {
          if (typeof cloned[k] === 'string' && alias[cloned[k]]) {
            cloned[k] = alias[cloned[k]];
          }
        }
        if (v === 'robotaxi' && !robotaxiGoldMigrated && cloned.paint === 'pearl_white') {
          cloned.paint = 'cyber_gold';
        }
        vehicleLoadouts[v] = c.sanitizeLoadout(cloned);
      } else {
        vehicleLoadouts[v] = c.sanitizeLoadout({
          ...baseLoadout,
          ...(v === 'robotaxi' && baseLoadout.paint === 'pearl_white' ? { paint: 'cyber_gold' } : {}),
          plate:
            v === activeVeh
              ? baseLoadout.plate
              : baseLoadout.plate === 'RDSTR'
                ? VEHICLE_SPECS[v].defaultPlate
                : baseLoadout.plate
        });
      }
    }
    const loadout = c.sanitizeLoadout({
      ...vehicleLoadouts[activeVeh],
      ...(baseLoadout.crown ? { crown: baseLoadout.crown } : {})
    });
    const tuning: FleetTuning = sanitizeFleetTuning(sw.tuning);

    const welcomeGift =
      sw.welcomeGift && typeof sw.welcomeGift.claimed === 'boolean'
        ? { claimed: sw.welcomeGift.claimed }
        : { claimed: false };

    const coinHistory = Array.isArray(sw.coinHistory)
      ? sw.coinHistory.filter((e: any) => e && typeof e === 'object')
      : [{ id: 'welcome_init', reason: 'google_bonus', amount: 1500, date: profile.createdAt }];

    const achievements = Array.isArray(sw.achievements)
      ? sw.achievements
          .filter((a: any) => a && typeof a.id === 'string' && c.achievementMap.has(a.id))
          .map((a: any) => ({
            id: a.id,
            unlockedAt: a.unlockedAt || profile.createdAt,
            claimedAt: a.claimedAt || null
          }))
      : [];

    const wallet = {
      coins: Number.isSafeInteger(Number(sw.coins)) && Number(sw.coins) >= 0 ? Number(sw.coins) : defaults.wallet.coins,
      account: true,
      bonusClaimed: sw.bonusClaimed !== false,
      totals: {
        runs: Math.max(0, Number(sw.totals?.runs) || 0),
        distance: Math.max(0, Number(sw.totals?.distance) || 0),
        score: Math.max(0, Number(sw.totals?.score) || 0)
      },
      achievements,
      items,
      shop: [...shopIds],
      welcomeGift,
      coinHistory,
      cosmetics: {
        slots: [...c.cosmeticSlots],
        owned,
        loadout,
        vehicleLoadouts,
        robotaxiGoldMigrated: true
      },
      tuning,
      crown: sw.crown ? c.sanitizeCrown(sw.crown) : null
    };

    const sd = saved.daily && typeof saved.daily === 'object' ? saved.daily : {};
    const sa = sd.attendance && typeof sd.attendance === 'object' ? sd.attendance : {};
    const streak = Math.max(1, Number(sa.streak) || 1);
    const bonus = Math.min(c.attendanceSpec.max, c.attendanceSpec.base + (streak - 1) * c.attendanceSpec.step);
    const migratedQuests = Array.isArray(sd.quests)
      ? sd.quests
          .filter((q: any) => q && c.questMap.has(q.id))
          .map((q: any) => ({
            ...c.questMap.get(q.id),
            progress: Math.max(0, Number(q.progress) || 0),
            claimed: !!q.claimed
          }))
      : [];
    const daily = {
      day: typeof sd.day === 'string' && sd.day ? sd.day : today,
      attendance: {
        available: sa.available !== false,
        streak,
        bonus,
        bonusClaimed: !!sa.bonusClaimed
      },
      quests: migratedQuests.length ? migratedQuests : defaultQuests,
      granted: Math.max(0, Number(sd.granted) || 0)
    };

    const runs = Array.isArray(saved.runs)
      ? saved.runs.map((r: any) => ({
          ...r,
          score: Number(r.score) || 0,
          distance: Number(r.distance) || 0,
          me: !!r.me,
          vehicle: r.vehicle || 'roadster',
          loadout: c.sanitizeLoadout(r.loadout)
        }))
      : defaults.runs;

    return { profile, wallet, daily, runs };
  }

  save(): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage errors
    }
  }

  private _recordCoin(reason: string, amount: number, ref: string | null = null, date = new Date().toISOString()): void {
    if (!Array.isArray(this.data.wallet.coinHistory)) this.data.wallet.coinHistory = [];
    const entry: Record<string, any> = {
      id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      reason,
      amount,
      date
    };
    if (ref) entry.ref = ref;
    this.data.wallet.coinHistory.push(entry);
    if (this.data.wallet.coinHistory.length > 200) {
      this.data.wallet.coinHistory = this.data.wallet.coinHistory.slice(-200);
    }
  }

  private _getOrCreateRun(runId?: string) {
    const key = String(runId || 'default');
    let run = this.activeRuns.get(key);
    if (!run) {
      run = { seed: 0, replayVersion: 4, revivesUsed: 0, startItems: [] };
      this.activeRuns.set(key, run);
    }
    return run;
  }

  resetSession(): void {
    this.invalidateRankings();
    this.invalidateMenu();
  }

  getPlayer() {
    return this.player;
  }

  async ready() {
    return this.player;
  }

  async setNickname(name: string) {
    const err = this.catalog.validateNickname(name);
    if (err) throw Error(err);
    const trimmed = String(name).trim();
    this.player.nickname = trimmed;
    this.data.profile.nickname = trimmed;
    for (const r of this.data.runs) {
      if (r.me) r.name = trimmed;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.pilotNameLegacy, trimmed);
    } catch {
      // Ignore storage errors
    }
    this.save();
    this.invalidateRankings();
    return this.player;
  }

  async getWallet() {
    return this.data.wallet;
  }

  async getDaily() {
    const c = this.catalog;
    const today = c.formatLocalDay(new Date(), c.getTimezoneOffset());
    const prevDay = this.data.daily.day;
    if (prevDay !== today) {
      const toDayMs = (s: string) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
        return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
      };
      const diff = Math.round((toDayMs(today) - toDayMs(prevDay)) / 86400000);
      const nextStreak = diff === 1 ? (Number(this.data.daily.attendance?.streak) || 0) + 1 : 1;
      const bonus = Math.min(c.attendanceSpec.max, c.attendanceSpec.base + (nextStreak - 1) * c.attendanceSpec.step);
      this.data.daily.day = today;
      this.data.daily.attendance = {
        available: true,
        streak: nextStreak,
        bonus,
        bonusClaimed: false
      };
      this.data.daily.quests.forEach((q: any) => {
        q.progress = 0;
        q.claimed = false;
      });
      this.save();
    }
    return this.data.daily;
  }

  async getMenuState() {
    const wallet = await this.getWallet();
    const daily = await this.getDaily();
    return {
      wallet,
      daily,
      store: { status: 'open', packs: [] },
      player: this.player
    };
  }

  async startRun() {
    const seed = Math.floor(Math.random() * 1000000);
    const runId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.activeRuns.set(runId, { seed, replayVersion: 4, revivesUsed: 0, startItems: [] });
    return {
      seed,
      replayVersion: 4,
      runId,
      checkpointToken: `cp_${Date.now()}`
    };
  }

  async resumeRun(runId: string) {
    const run = this._getOrCreateRun(runId);
    return { ok: true, runId, ...run };
  }

  async accountCheckpoint() {
    return { checkpoint: `cp_${Date.now()}` };
  }

  async retryPending() {
    return [];
  }

  async useRevive(runId: string, index: number) {
    const run = this._getOrCreateRun(runId);
    const idx = Number(index);
    if (!Number.isInteger(idx) || idx < 1) throw Error('invalid_revive');
    if (idx <= run.revivesUsed) {
      return { ok: true, used: run.revivesUsed, items: { ...this.data.wallet.items } };
    }
    if ((this.data.wallet.items.revive || 0) <= 0) {
      throw Error('insufficient_items');
    }
    this.data.wallet.items.revive -= 1;
    run.revivesUsed = idx;
    this.save();
    this.invalidateMenu();
    return { ok: true, used: idx, items: { ...this.data.wallet.items } };
  }

  async useStartItem(runId: string, item: string) {
    const spec = this.catalog.shopMap.get(item);
    if (!spec?.start) throw Error('invalid_item');
    const run = this._getOrCreateRun(runId);
    if (run.startItems.includes(item)) {
      return { ok: true, used: [...run.startItems], items: { ...this.data.wallet.items } };
    }
    if ((this.data.wallet.items[item] || 0) <= 0) {
      throw Error('insufficient_items');
    }
    this.data.wallet.items[item] -= 1;
    run.startItems.push(item);
    this.save();
    this.invalidateMenu();
    return { ok: true, used: [...run.startItems], items: { ...this.data.wallet.items } };
  }

  async buyItem(item: string) {
    const spec = this.catalog.shopMap.get(item);
    if (!spec) throw Error('invalid_item');
    const cur = this.data.wallet.items[item] || 0;
    if (cur >= spec.max) throw Error('item_limit');
    if (this.data.wallet.coins < spec.price) throw Error('insufficient_coins');
    this.data.wallet.coins -= spec.price;
    this.data.wallet.items[item] = cur + 1;
    this._recordCoin('spend', -spec.price, item);
    this.save();
    this.invalidateMenu();
    return { ok: true, coins: this.data.wallet.coins, items: { ...this.data.wallet.items } };
  }

  async claimWelcomeGift() {
    if (this.data.wallet.welcomeGift?.claimed) {
      return {
        ok: true,
        coins: this.data.wallet.coins,
        items: { ...this.data.wallet.items },
        welcomeGift: { claimed: true },
        granted: 0
      };
    }
    const maxRevive = this.catalog.shopMap.get('revive')?.max ?? 99;
    if ((this.data.wallet.items.revive || 0) >= maxRevive) {
      throw Error('item_limit');
    }
    this.data.wallet.items.revive = (this.data.wallet.items.revive || 0) + 1;
    this.data.wallet.welcomeGift = { claimed: true };
    this.save();
    this.invalidateMenu();
    return {
      ok: true,
      coins: this.data.wallet.coins,
      items: { ...this.data.wallet.items },
      welcomeGift: { claimed: true },
      granted: 1
    };
  }

  async buyCosmetic(id: string) {
    const item = this.catalog.cosmeticMap.get(id);
    if (!item) throw Error('invalid_cosmetic');
    const owned: string[] = this.data.wallet.cosmetics.owned;
    if (item.price === 0 || owned.includes(id)) throw Error('already_owned');
    if (this.data.wallet.coins < item.price) throw Error('insufficient_coins');
    this.data.wallet.coins -= item.price;
    owned.push(id);
    this._recordCoin('spend', -item.price, id);
    this.save();
    this.invalidateMenu();
    return { ok: true, coins: this.data.wallet.coins, cosmetics: this.data.wallet.cosmetics };
  }

  async equipCosmetic(id: string) {
    const item = this.catalog.cosmeticMap.get(id);
    if (!item) throw Error('invalid_cosmetic');
    const owned: string[] = this.data.wallet.cosmetics.owned;
    if (item.price !== 0 && !owned.includes(id)) throw Error('not_owned');
    const activeVeh: VehicleId = gameStore.activeVehicle || 'roadster';
    const vehLoadouts = (this.data.wallet.cosmetics.vehicleLoadouts ||= {});
    const isSharedSlot = item.slot === 'stage' || item.slot === 'poster' || item.slot === 'namecolor';
    if (isSharedSlot) {
      for (const v of VEHICLE_ORDER) {
        vehLoadouts[v] = this.catalog.sanitizeLoadout({
          ...(vehLoadouts[v] || this.data.wallet.cosmetics.loadout),
          [item.slot]: item.id
        });
      }
    } else {
      vehLoadouts[activeVeh] = this.catalog.sanitizeLoadout({
        ...(vehLoadouts[activeVeh] || this.data.wallet.cosmetics.loadout),
        [item.slot]: item.id
      });
    }
    this.data.wallet.cosmetics.loadout[item.slot] = item.id;
    this.save();
    this.invalidateMenu();
    this.invalidateRankings();
    return { ok: true, loadout: this.data.wallet.cosmetics.loadout, cosmetics: this.data.wallet.cosmetics };
  }

  async setPlate(text: string) {
    const c = this.catalog;
    const norm = c.normalizePlate(text);
    if (!c.plateRegex.test(norm)) throw Error('invalid_plate');
    if (norm === this.data.wallet.cosmetics.loadout.plate) throw Error('plate_unchanged');
    if (this.data.wallet.coins < c.plateSpec.price) throw Error('insufficient_coins');
    const activeVeh: VehicleId = gameStore.activeVehicle || 'roadster';
    this.data.wallet.coins -= c.plateSpec.price;
    this.data.wallet.cosmetics.loadout.plate = norm;
    const vehLoadouts = (this.data.wallet.cosmetics.vehicleLoadouts ||= {});
    vehLoadouts[activeVeh] = this.catalog.sanitizeLoadout({
      ...(vehLoadouts[activeVeh] || this.data.wallet.cosmetics.loadout),
      plate: norm
    });
    this._recordCoin('spend', -c.plateSpec.price, 'plate');
    this.save();
    this.invalidateMenu();
    this.invalidateRankings();
    return { ok: true, text: norm, coins: this.data.wallet.coins, cosmetics: this.data.wallet.cosmetics };
  }

  async switchVehicleLoadout(vehicleRaw: string) {
    const veh: VehicleId = isValidVehicle(vehicleRaw) ? vehicleRaw : 'roadster';
    const vehLoadouts = (this.data.wallet.cosmetics.vehicleLoadouts ||= {});
    const currentSpace = {
      stage: this.data.wallet.cosmetics.loadout?.stage,
      poster: this.data.wallet.cosmetics.loadout?.poster,
      namecolor: this.data.wallet.cosmetics.loadout?.namecolor,
      crown: this.data.wallet.cosmetics.loadout?.crown
    };
    const nextLoadout = this.catalog.sanitizeLoadout({
      ...(vehLoadouts[veh] || this.data.wallet.cosmetics.loadout),
      ...currentSpace
    });
    vehLoadouts[veh] = nextLoadout;
    this.data.wallet.cosmetics.loadout = nextLoadout;
    this.save();
    this.invalidateMenu();
    return { ok: true, vehicle: veh, loadout: nextLoadout, cosmetics: this.data.wallet.cosmetics, tuning: this.data.wallet.tuning };
  }

  async upgradeTuning(vehicleRaw: string, statRaw: string) {
    const veh: VehicleId = isValidVehicle(vehicleRaw) ? vehicleRaw : 'roadster';
    const stat = statRaw as TuningStatId;
    const spec = TUNING_MAP[stat];
    if (!spec) throw Error('invalid_tuning_stat');
    const fleet: FleetTuning = (this.data.wallet.tuning = sanitizeFleetTuning(this.data.wallet.tuning));
    const curLevel = fleet[veh][stat] ?? 0;
    if (curLevel >= spec.maxLevel) throw Error('tuning_maxed');
    const price = spec.prices[curLevel];
    if (this.data.wallet.coins < price) throw Error('insufficient_coins');
    this.data.wallet.coins -= price;
    fleet[veh][stat] = curLevel + 1;
    this._recordCoin('spend', -price, `tune_${veh}_${stat}_lv${curLevel + 1}`);
    this.save();
    this.invalidateMenu();
    gameStore.setFleetTuning(fleet);
    return {
      ok: true,
      vehicle: veh,
      stat,
      level: curLevel + 1,
      coins: this.data.wallet.coins,
      tuning: fleet
    };
  }

  async claimAchievements(ids: string[]) {
    const c = this.catalog;
    const now = new Date().toISOString();
    const claimed: string[] = [];
    const seen = new Set<string>();
    let reward = 0;
    for (const id of ids || []) {
      if (!c.achievementMap.has(id) || seen.has(id)) continue;
      seen.add(id);
      const ach = this.data.wallet.achievements.find((a: any) => a.id === id);
      if (ach && !ach.claimedAt) {
        ach.claimedAt = now;
        claimed.push(id);
        reward += c.achievementReward(id);
      }
    }
    if (reward > 0) {
      this.data.wallet.coins += reward;
      this._recordCoin('achievement', reward, null, now);
    }
    this.save();
    this.invalidateMenu();
    return { ok: true, coins: this.data.wallet.coins, claimed, reward, achievements: this.data.wallet.achievements };
  }

  async claimDaily(kind: string, id?: string) {
    await this.getDaily();
    const now = new Date().toISOString();
    if (kind === 'streak' || kind === 'attendance') {
      const att = this.data.daily.attendance;
      if (!att?.available || !(att.bonus > 0)) throw Error('nothing_to_claim');
      if (att.bonusClaimed) throw Error('already_claimed');
      att.bonusClaimed = true;
      const reward = att.bonus;
      this.data.wallet.coins += reward;
      this._recordCoin('attendance_streak', reward, null, now);
      this.save();
      this.invalidateMenu();
      return { ...this.data.daily, coins: this.data.wallet.coins, reward };
    }
    if (kind === 'quest') {
      const q = this.data.daily.quests.find((x: any) => x.id === id);
      if (!q) throw Error('nothing_to_claim');
      if (q.claimed) throw Error('already_claimed');
      if (q.progress < q.target) throw Error('quest_incomplete');
      q.claimed = true;
      const reward = 50;
      this.data.wallet.coins += reward;
      this._recordCoin('quest', reward, id ?? null, now);
      this.save();
      this.invalidateMenu();
      return { ...this.data.daily, coins: this.data.wallet.coins, reward };
    }
    throw Error('nothing_to_claim');
  }

  async crown(op: string) {
    const crown = this.data.wallet.crown;
    if (crown && typeof crown === 'object') {
      if (op === 'seen') crown.seen = crown.rank;
      else if (op === 'hide') crown.hidden = true;
      else if (op === 'show') crown.hidden = false;
      this.save();
    }
    return { crown: this.data.wallet.crown || null, loadout: this.data.wallet.cosmetics.loadout };
  }

  async getFriends() {
    return { code: null, limit: 100, incoming: [], outgoing: [], friends: [] };
  }

  async write(action: string, payload: Record<string, any> = {}) {
    if (action === 'start') return this.startRun();
    if (action === 'resume-run') return this.resumeRun(payload.runId);
    if (action === 'nickname') {
      const p = await this.setNickname(payload.name);
      return { player: p };
    }
    if (action === 'buy-item') return this.buyItem(payload.item);
    if (action === 'use-revive') return this.useRevive(payload.runId, payload.index);
    if (action === 'use-start-item') return this.useStartItem(payload.runId, payload.item);
    if (action === 'buy-cosmetic') return this.buyCosmetic(payload.id);
    if (action === 'equip-cosmetic') return this.equipCosmetic(payload.id);
    if (action === 'set-plate') return this.setPlate(payload.text);
    if (action === 'switch-vehicle-loadout') return this.switchVehicleLoadout(payload.vehicle);
    if (action === 'upgrade-tuning') return this.upgradeTuning(payload.vehicle, payload.stat);
    if (action === 'claim-welcome-gift') return this.claimWelcomeGift();
    if (action === 'claim-achievements') return this.claimAchievements(payload.ids);
    if (action === 'claim-daily') return this.claimDaily(payload.kind, payload.id);
    if (action === 'crown') return this.crown(payload.op);
    if (action === 'menu-state') return this.getMenuState();
    if (action === 'wallet') return this.getWallet();
    if (action === 'daily') return this.getDaily();
    if (action === 'coin-history') return this.getHistory('coins', payload.cursor);
    if (action === 'run-history') return this.getHistory('runs', payload.cursor);
    if (action === 'friends') return this.getFriends();
    if (action === 'submit') return this.submit(payload);
    return { ok: true };
  }

  async submit({
    runId,
    score = 0,
    distance = 0,
    duration = 0,
    maxCombo = 0,
    achievements = [],
    stats = {},
    startItems = []
  }: Record<string, any>) {
    const c = this.catalog;
    await this.getDaily();
    const now = new Date().toISOString();
    const activeRun = runId ? this.activeRuns.get(runId) : null;
    const effectiveStartItems = [
      ...new Set([
        ...(activeRun?.startItems || []),
        ...(Array.isArray(startItems) ? startItems : [])
      ])
    ];

    const safeScore = Math.max(0, Math.round(Number(score) || 0));
    const safeDist = Math.max(0, Math.round(Number(distance) || 0));
    const safeDur = Math.max(0, Number(duration) || 0);
    const safeCombo = Math.max(0, Math.round(Number(maxCombo) || 0));
    const safeStats = stats && typeof stats === 'object' ? stats : {};

    const scoreCoins = c.scoreToCoins(safeScore);
    const pickedCoins = Math.min(Math.max(0, Math.floor(Number(safeStats.coins) || 0)), c.maxPickedCoins(safeDist));
    const bonusCoins = Math.min(5000, Math.max(0, Math.floor(Number(safeStats.contractCoins) || 0)));
    const mult = effectiveStartItems.includes('coin_double') ? 2 : 1;
    const earnedCoins = (scoreCoins + pickedCoins + bonusCoins) * mult;

    if (earnedCoins > 0) {
      this.data.wallet.coins += earnedCoins;
      this._recordCoin('run', earnedCoins, null, now);
    }

    this.data.wallet.totals.runs += 1;
    this.data.wallet.totals.distance += safeDist;
    this.data.wallet.totals.score += safeScore;

    const dayAdd: Record<string, number> = {
      runs: 1,
      distance: safeDist,
      score: safeScore,
      tricks: Math.max(0, Number(safeStats.tricks) || 0),
      nearMisses: Math.max(0, Number(safeStats.nearMisses) || 0),
      cleared: Math.max(0, Number(safeStats.cleared) || 0),
      semis: Math.max(0, Number(safeStats.semis) || 0),
      shieldSaves: Math.max(0, Number(safeStats.shieldSaves) || 0),
      stars: Math.max(0, Number(safeStats.stars) || 0),
      rockets: Math.max(0, Number(safeStats.rockets) || 0),
      time: Math.round(safeDur)
    };
    const runMax: Record<string, number> = {
      distance: safeDist,
      score: safeScore,
      combo: safeCombo,
      time: Math.round(safeDur),
      airTricks: Math.max(0, Number(safeStats.maxAirTricks) || 0),
      landedTricks: Math.max(0, Number(safeStats.maxLandedTricks) || 0),
      airClears: Math.max(0, Number(safeStats.maxAirClears) || 0),
      boost: Math.max(0, Number(safeStats.maxBoost) || 0),
      hover: Math.max(0, Number(safeStats.maxHover) || 0),
      smash: Math.max(0, Number(safeStats.maxSmash) || 0),
      shockwave: Math.max(0, Number(safeStats.maxShockwave) || 0)
    };

    for (const q of this.data.daily.quests) {
      if (q.claimed) continue;
      if (q.mode === 'day' && Object.hasOwn(dayAdd, q.metric)) {
        q.progress = (Number(q.progress) || 0) + dayAdd[q.metric];
      } else if (q.mode === 'run' && Object.hasOwn(runMax, q.metric)) {
        q.progress = Math.max(Number(q.progress) || 0, runMax[q.metric]);
      }
    }

    const newlyUnlocked: string[] = [];
    for (const achId of achievements || []) {
      if (c.achievementMap.has(achId) && !this.data.wallet.achievements.some((a: any) => a.id === achId)) {
        this.data.wallet.achievements.push({ id: achId, unlockedAt: now, claimedAt: null });
        newlyUnlocked.push(achId);
      }
    }
    for (const m of c.achievementList) {
      if (!m.total || m.retired) continue;
      if (
        c.computeTotalMetric(m, this.data.wallet.totals) >= m.total.target &&
        !this.data.wallet.achievements.some((a: any) => a.id === m.id)
      ) {
        this.data.wallet.achievements.push({ id: m.id, unlockedAt: now, claimedAt: null });
        newlyUnlocked.push(m.id);
      }
    }

    const prevBestRun =
      this.data.runs.filter((r: any) => r.me).sort((a: any, b: any) => b.score - a.score)[0] || null;
    const prevBest = prevBestRun ? Number(prevBestRun.score) : 0;

    const currentVeh = gameStore.activeVehicle || 'roadster';
    const newRun = {
      id: runId || `run_${now}`,
      name: this.player.nickname,
      score: safeScore,
      distance: safeDist,
      date: now,
      me: true,
      vehicle: currentVeh,
      loadout: c.sanitizeLoadout(this.data.wallet.cosmetics.loadout)
    };
    this.data.runs.push(newRun);

    const byScore = [...this.data.runs].sort((a: any, b: any) => b.score - a.score);
    const byDist = [...this.data.runs].sort((a: any, b: any) => b.distance - a.distance);
    const myRecent = this.data.runs
      .filter((r: any) => r.me)
      .sort((a: any, b: any) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 50);
    const keepSet = new Set([...byScore.slice(0, 50), ...byDist.slice(0, 50), ...myRecent, newRun]);
    this.data.runs = byScore.filter((r: any) => keepSet.has(r));

    const rank = this.data.runs.indexOf(newRun) + 1;
    const total = this.data.runs.length;
    const isBest = safeScore > prevBest;
    const best = Math.max(safeScore, prevBest);
    const aboveRun = rank > 1 ? this.data.runs[rank - 2] : null;
    const above = aboveRun
      ? { rank: rank - 1, name: aboveRun.me ? this.player.nickname : aboveRun.name, score: Number(aboveRun.score) }
      : null;
    const gap = above ? Math.max(0, above.score - safeScore) : 0;
    const percentile = total ? Math.max(0.1, (rank / total) * 100) : 100;

    if (runId) this.activeRuns.delete(runId);
    this.invalidateRankings();
    this.invalidateMenu();
    this.save();

    return {
      rank,
      total,
      percentile,
      isBest,
      prevBest,
      best,
      above,
      gap,
      rewards: {
        earned: earnedCoins,
        coins: this.data.wallet.coins,
        unlocked: newlyUnlocked
      },
      daily: {
        ...this.data.daily,
        coins: this.data.wallet.coins
      },
      crown: null
    };
  }

  private _filterRuns(scope = 'all', area = 'global', metric = 'score') {
    if (!['all', 'weekly'].includes(scope) || !['score', 'distance'].includes(metric)) return [];
    if (area === 'friends') return [];
    let list = [...this.data.runs];
    if (scope === 'weekly') {
      const weekStart = this.catalog.getWeekBounds(Date.now()).start;
      list = list.filter((r: any) => Date.parse(r.date) >= weekStart);
    }
    list.sort((a: any, b: any) => (metric === 'distance' ? b.distance - a.distance : b.score - a.score));
    return list;
  }

  async getTop(scope = 'all', limit = 100, area = 'global', metric = 'score') {
    const sorted = this._filterRuns(scope, area, metric);
    return sorted.slice(0, Math.max(1, limit)).map((r: any, i: number) => ({
      rank: i + 1,
      name: r.me ? this.player.nickname : r.name,
      tag: r.me ? this.player.tag : null,
      score: Number(r.score),
      distance: Number(r.distance),
      date: r.date,
      me: !!r.me,
      vehicle: r.vehicle || 'roadster',
      loadout: this.catalog.sanitizeLoadout(r.loadout)
    }));
  }

  async getMyBest(metric = 'score') {
    if (!['score', 'distance'].includes(metric)) return null;
    const sorted = this._filterRuns('all', 'global', metric);
    const idx = sorted.findIndex((r: any) => !!r.me);
    if (idx < 0) return null;
    const best = sorted[idx];
    return {
      rank: idx + 1,
      name: this.player.nickname,
      tag: this.player.tag,
      score: Number(best.score),
      distance: Number(best.distance),
      date: best.date,
      me: true,
      vehicle: best.vehicle || 'roadster',
      loadout: this.catalog.sanitizeLoadout(best.loadout || this.data.wallet.cosmetics.loadout)
    };
  }

  async getMyPosition(scope = 'all', area = 'global', metric = 'score') {
    const sorted = this._filterRuns(scope, area, metric);
    const idx = sorted.findIndex((r: any) => !!r.me);
    if (idx < 0) return null;
    const best = sorted[idx];
    return {
      rank: idx + 1,
      total: sorted.length,
      name: this.player.nickname,
      tag: this.player.tag,
      score: Number(best.score),
      distance: Number(best.distance),
      date: best.date,
      me: true,
      vehicle: best.vehicle || 'roadster',
      loadout: this.catalog.sanitizeLoadout(best.loadout || this.data.wallet.cosmetics.loadout)
    };
  }

  async getHistory(kind = 'runs', _cursor: string | null = null) {
    if (kind === 'coins') {
      return {
        entries: [...(this.data.wallet.coinHistory || [])].reverse().slice(0, 50),
        nextCursor: null
      };
    }
    const entries = this.data.runs
      .filter((r: any) => r.me)
      .sort((a: any, b: any) => Date.parse(b.date) - Date.parse(a.date))
      .slice(0, 50)
      .map((r: any) => ({
        id: r.id || `run_${r.date}`,
        score: Number(r.score),
        distance: Number(r.distance),
        date: r.date,
        vehicle: r.vehicle || 'roadster'
      }));
    return { entries, nextCursor: null };
  }

  invalidateRankings(): void {
    this.rankingCache.clear();
  }

  invalidateMenu(): void {
    this.menuState = null;
  }

  invalidateFriends(): void {}
}

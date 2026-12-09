/* eslint-disable @typescript-eslint/no-explicit-any */

export interface LocalAuthEngineOptions {
  leaderboard: any;
  enabled?: boolean;
  clientId?: string;
  canPrompt?: () => boolean;
  onUpdate?: (auth: LocalAuthEngine) => void;
  onChange?: (auth: LocalAuthEngine) => void;
}

export class LocalAuthEngine {
  readonly lb: any;
  readonly enabled = true;
  readonly session = { user: { id: 'pilot_local', is_anonymous: false } };
  readonly busy = false;
  readonly checked = true;
  readonly error = '';
  readonly userId = 'pilot_local';
  readonly transfer = null;
  readonly settlements = { take: () => null, add: () => {} };
  readonly onUpdate: (auth: LocalAuthEngine) => void;
  readonly onChange: (auth: LocalAuthEngine) => void;
  readonly canPrompt = () => false;
  readonly oneTap = { start: () => {}, cancel: () => {} };

  constructor({
    leaderboard,
    onUpdate = () => {},
    onChange = () => {}
  }: LocalAuthEngineOptions) {
    this.lb = leaderboard;
    this.onUpdate = onUpdate;
    this.onChange = onChange;
  }

  get signedIn(): boolean {
    return true;
  }

  get needsMerge(): boolean {
    return false;
  }

  takeSettlement(): null {
    return null;
  }

  emit(): void {
    this.onUpdate(this);
  }

  cancelPrompt(): void {}

  async start(): Promise<void> {
    this.emit();
  }

  async sync(): Promise<void> {
    this.emit();
  }

  async reconcile(): Promise<void> {
    this.emit();
  }

  async prepareTransfer(): Promise<null> {
    return null;
  }

  async signInToken(): Promise<boolean> {
    return true;
  }

  async login(): Promise<void> {}

  async logout(): Promise<void> {}

  async retryMerge(): Promise<boolean> {
    return true;
  }
}

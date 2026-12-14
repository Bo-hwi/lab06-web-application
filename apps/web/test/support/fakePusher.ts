import { vi } from 'vitest';

export class FakeChannel {
  private handlers = new Map<string, (payload: unknown) => void>();

  bind = vi.fn((event: string, callback: (payload: unknown) => void) => {
    this.handlers.set(event, callback);
  });

  unbind_all = vi.fn(() => {
    this.handlers.clear();
  });

  emit(event: string, payload: unknown) {
    this.handlers.get(event)?.(payload);
  }
}

export class FakePusher {
  static instances: FakePusher[] = [];

  channel = new FakeChannel();
  subscribe = vi.fn(() => this.channel);
  unsubscribe = vi.fn();
  disconnect = vi.fn();

  constructor(
    readonly key: string,
    readonly options: unknown,
  ) {
    FakePusher.instances.push(this);
  }

  static latest(): FakePusher {
    const instance = FakePusher.instances.at(-1);
    if (!instance) throw new Error('Pusher was never constructed');
    return instance;
  }
}
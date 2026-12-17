import { MoveLimiter } from './move-limiter';

describe('MoveLimiter', () => {
  it('lets a burst through up to the limit, then drops', () => {
    const limiter = new MoveLimiter(3, () => 0);

    expect([1, 2, 3, 4].map(() => limiter.take())).toEqual([
      true,
      true,
      true,
      false,
    ]);
  });

  it('refills over time, never above the limit', () => {
    let now = 0;
    const limiter = new MoveLimiter(2, () => now);
    limiter.take();
    limiter.take();

    now = 500; // half a second: one move back
    expect(limiter.take()).toBe(true);
    expect(limiter.take()).toBe(false);

    now = 60_000; // a long pause still gives only 2
    expect([limiter.take(), limiter.take(), limiter.take()]).toEqual([
      true,
      true,
      false,
    ]);
  });
});

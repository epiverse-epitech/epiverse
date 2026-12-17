import { MAX_COORDINATE, readPosition } from './campus-maps';

describe('readPosition', () => {
  it('reads a position in tiles, decimals allowed', () => {
    expect(readPosition({ x: 2.5, y: 0, direction: 'left', extra: 1 })).toEqual(
      { x: 2.5, y: 0, direction: 'left' },
    );
  });

  it.each([
    null,
    'x',
    { x: -0.1, y: 1, direction: 'up' },
    { x: 1, y: MAX_COORDINATE + 1, direction: 'up' },
    { x: Number.NaN, y: 1, direction: 'up' },
    { x: Infinity, y: 1, direction: 'up' },
    { x: '1', y: 1, direction: 'up' },
    { x: 1, y: 1, direction: 'north' },
    { x: 1, y: 1 },
  ])('refuses %p', (body) => {
    expect(readPosition(body)).toBeNull();
  });
});

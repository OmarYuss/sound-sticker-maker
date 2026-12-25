import { expect, test } from 'vitest';
import { CENTERED, pan, toPixels, toSquare, zoomTo } from './crop';

const reel = { width: 1080, height: 1920 };

test('starts with the largest centered square', () => {
  expect(toPixels(reel, CENTERED)).toEqual({ left: 0, top: 420, width: 1080, height: 1080 });
});

test('dragging down shows more of the top', () => {
  expect(toPixels(reel, pan(reel, CENTERED, 0, 0.1)).top).toBe(312);
});

test('dragging stops at the edges', () => {
  expect(toPixels(reel, pan(reel, CENTERED, 5, 5))).toMatchObject({ left: 0, top: 0 });
  expect(toPixels(reel, pan(reel, CENTERED, -5, -5))).toMatchObject({ left: 0, top: 840 });
});

test('zoom keeps the center in place', () => {
  const zoomed = toSquare(reel, zoomTo(reel, CENTERED, 2));
  expect(zoomed.side).toBe(540);
  expect(zoomed.left + zoomed.side / 2).toBeCloseTo(540);
  expect(zoomed.top + zoomed.side / 2).toBeCloseTo(960);
});

test('zoom is limited and zooming out stays inside the frame', () => {
  const corner = pan(reel, zoomTo(reel, CENTERED, 99), 9, 9);
  expect(corner.zoom).toBe(4);
  expect(toPixels(reel, zoomTo(reel, corner, 1))).toMatchObject({ left: 0, top: 0 });
});

test('pixel crop never leaves an odd sized frame', () => {
  const size = { width: 641, height: 359 };
  const box = toPixels(size, pan(size, zoomTo(size, CENTERED, 1.7), -9, -9));
  expect(box.left + box.width).toBeLessThanOrEqual(641);
  expect(box.top + box.height).toBeLessThanOrEqual(359);
});

test('zoom keeps the pinched point in place', () => {
  const focus = { x: 0.25, y: 0.75 };
  const before = toSquare(reel, CENTERED);
  const after = toSquare(reel, zoomTo(reel, CENTERED, 2, focus));
  expect(after.left + after.side * focus.x).toBeCloseTo(before.left + before.side * focus.x);
  expect(after.top + after.side * focus.y).toBeCloseTo(before.top + before.side * focus.y);
});

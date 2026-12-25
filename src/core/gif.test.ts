import { GifWriter } from 'omggif';
import { expect, test } from 'vitest';
import { GifAnimation } from './gif';

const RED = [255, 0, 0, 255];
const BLUE = [0, 0, 255, 255];
const CLEAR = [0, 0, 0, 0];

function twoByOne(disposal: number): GifAnimation {
  const bytes: number[] = [];
  const writer = new GifWriter(bytes, 2, 1, { palette: [0xff0000, 0x0000ff] });
  writer.addFrame(0, 0, 2, 1, [0, 0], { delay: 50 });
  writer.addFrame(0, 0, 1, 1, [1], { delay: 50, disposal });
  writer.addFrame(1, 0, 1, 1, [1], { delay: 100 });
  return new GifAnimation(Uint8Array.from(bytes.slice(0, writer.end())));
}
const at = (gif: GifAnimation, time: number) => {
  gif.seek(time);
  return [[...gif.pixels.slice(0, 4)], [...gif.pixels.slice(4, 8)]];
};

test('adds up delays and draws partial frames on top', () => {
  const gif = twoByOne(1);
  expect(gif.duration).toBe(2);
  expect(at(gif, 0)).toEqual([RED, RED]);
  expect(at(gif, 0.6)).toEqual([BLUE, RED]);
  expect(at(gif, 1.5)).toEqual([BLUE, BLUE]);
});

test('clears or restores the area when a frame asks for it', () => {
  expect(at(twoByOne(2), 1.5)).toEqual([CLEAR, BLUE]);
  expect(at(twoByOne(3), 1.5)).toEqual([RED, BLUE]);
});

test('loops and can go backwards', () => {
  const gif = twoByOne(1);
  expect(at(gif, 1.5)).toEqual([BLUE, BLUE]);
  expect(at(gif, 2.1)).toEqual([RED, RED]);
  expect(at(gif, 4.6)).toEqual([BLUE, RED]);
  expect(gif.seek(4.7)).toBe(false);
});

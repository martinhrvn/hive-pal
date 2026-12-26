import { describe, expect, it } from 'vitest';
import { DEFAULT_BOX_COLOR, isLightBoxColor } from './box-display';

describe('isLightBoxColor', () => {
  it.each(['#ffffff', '#f59e0b', '#FFC46B'])('%s is light', color => {
    expect(isLightBoxColor(color)).toBe(true);
  });

  it.each(['#000000', '#3b82f6', DEFAULT_BOX_COLOR])('%s is not', color => {
    expect(isLightBoxColor(color)).toBe(false);
  });

  it('treats anything but a hex colour as not light', () => {
    expect(isLightBoxColor('white')).toBe(false);
  });
});

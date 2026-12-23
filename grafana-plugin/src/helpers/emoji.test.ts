import { emojifyText } from './emoji';

describe('emojifyText', () => {
  it('replaces shortcodes with unicode emojis and keeps the rest of the text', () => {
    expect(emojifyText(':fire: Prod alerts')).toBe('🔥 Prod alerts');
  });

  it('returns plain text untouched', () => {
    expect(emojifyText('Grafana Alerting')).toBe('Grafana Alerting');
  });

  it('handles empty values', () => {
    expect(emojifyText('')).toBe('');
    expect(emojifyText(undefined)).toBe('');
  });
});

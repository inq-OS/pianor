import { describe, expect, it } from 'vitest';
import { personName } from './personName';

describe('the name of somebody of the island', () => {
  it('ft_1_37 a wanderer has a name, and keeps one in a saved list after becoming a character of the island', () => {
    expect(personName('technician')).toBe('Lamp technician');
    expect(personName('scholar')).toBe('Tartu student');
    expect(personName('nobody-known')).toBe('nobody-known');
  });
});

import { describe, expect, it } from 'vitest';
import { EMPTY_APPROVALS, decisionOf, parseApprovals, serializeApprovals, withDecision } from './approvals';

describe('piece approvals on this device (ft_0_11 rule 5)', () => {
  it('ft_0_11.AC4 an approval is kept and read back, and Not yet takes it away again', () => {
    const approved = withDecision(EMPTY_APPROVALS, 'fern-path', 'approved');
    expect(decisionOf(parseApprovals(serializeApprovals(approved)), 'fern-path')).toBe('approved');
    const back = withDecision(approved, 'fern-path', 'notYet');
    expect(decisionOf(back, 'fern-path')).toBe('notYet');
    expect(back.approved).toEqual([]);
  });

  it('a piece with no decision has none, and a piece is listed once', () => {
    expect(decisionOf(EMPTY_APPROVALS, 'x')).toBeNull();
    const twice = withDecision(withDecision(EMPTY_APPROVALS, 'x', 'approved'), 'x', 'approved');
    expect(twice.approved).toEqual(['x']);
  });

  it('a missing, broken or unknown-version record approves nothing', () => {
    for (const text of [null, '{', '[]', '{"schemaVersion":2,"approved":["x"],"notYet":[]}', '{"schemaVersion":1,"approved":[3],"notYet":[]}']) {
      expect(parseApprovals(text)).toEqual(EMPTY_APPROVALS);
    }
  });
});

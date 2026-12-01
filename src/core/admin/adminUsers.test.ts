import { describe, expect, it } from 'vitest';
import { askFor, isCritical, playerActions, type PlayerRow } from './adminUsers';

const row = (over: Partial<PlayerRow> = {}): PlayerRow => ({ id: 'a', name: 'ANNA', active: false, powerUser: null, locked: null, ...over });

describe('the admin user table (ft_1_07.AC15)', () => {
  it('ft_1_07.AC15 every action that changes or adds a player asks first; export does not', () => {
    for (const action of ['import', 'rename', 'delete', 'powerUser', 'resetPassword'] as const) expect(isCritical(action)).toBe(true);
    expect(isCritical('export')).toBe(false);
  });

  it('ft_1_07.AC15 a picked player offers export, rename and delete; the last player cannot be deleted', () => {
    expect(playerActions(row(), 2).map((a) => [a.action, a.enabled])).toEqual([['export', true], ['rename', true], ['delete', true]]);
    expect(playerActions(row(), 1).find((a) => a.action === 'delete')?.enabled).toBe(false);
  });

  it('ft_1_07.AC15 the power user tick is offered only where power users exist, on every player', () => {
    expect(playerActions(row({ powerUser: null }), 2).some((a) => a.action === 'powerUser')).toBe(false);
    expect(playerActions(row({ powerUser: false }), 2).find((a) => a.action === 'powerUser')?.enabled).toBe(true);
    expect(playerActions(row({ powerUser: true }), 2).find((a) => a.action === 'powerUser')?.enabled).toBe(true);
  });

  it('ft_1_07.AC15 the password reset is offered only where profile passwords exist, and works only on a player who has one', () => {
    expect(playerActions(row({ locked: null }), 2).some((a) => a.action === 'resetPassword')).toBe(false);
    expect(playerActions(row({ locked: false }), 2).find((a) => a.action === 'resetPassword')?.enabled).toBe(false);
    expect(playerActions(row({ locked: true }), 2).find((a) => a.action === 'resetPassword')?.enabled).toBe(true);
  });

  it('ft_1_07.AC15 each question names the player and what will happen', () => {
    expect(askFor('delete', row())).toEqual({ key: 'admin.askDelete', params: { name: 'ANNA' } });
    expect(askFor('rename', row())).toEqual({ key: 'admin.askRename', params: { name: 'ANNA' } });
    expect(askFor('resetPassword', row())).toEqual({ key: 'admin.askResetPassword', params: { name: 'ANNA' } });
    expect(askFor('powerUser', row({ powerUser: false }))).toEqual({ key: 'admin.askPowerOn', params: { name: 'ANNA' } });
    expect(askFor('powerUser', row({ powerUser: true }))).toEqual({ key: 'admin.askPowerOff', params: { name: 'ANNA' } });
    expect(askFor('import', null)).toEqual({ key: 'admin.askImport', params: {} });
  });
});

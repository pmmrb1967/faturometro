import { describe, expect, it } from 'vitest';
import { stripState, type StripItem } from '../../domain/alert-level';
import { stripText } from './strip-text';

const item = (key: string, level: StripItem['level']): StripItem => ({
  key,
  level,
  message: `msg ${key}`,
  createdAt: '',
});

function textOf(items: StripItem[]) {
  const state = stripState(items);
  return stripText(state, state.rotating[0]);
}

describe('stripText', () => {
  it('says all is well, on phones too, when there are no alerts', () => {
    expect(textOf([])).toEqual({
      summary: 'Está tudo em dia',
      message: '',
      compact: 'Está tudo em dia',
      label: 'Está tudo em dia',
    });
  });

  it('counts the info alerts when there are only those', () => {
    expect(textOf([item('a', 'info'), item('b', 'info')])).toEqual({
      summary: 'Está tudo em dia',
      message: '2 avisos para saberes',
      compact: '2 avisos para saberes',
      label: 'Está tudo em dia, 2 avisos para saberes',
    });
  });

  it('shows the alert being rotated', () => {
    expect(textOf([item('u', 'urgent'), item('i', 'info')])).toEqual({
      summary: '1 urgente',
      message: 'msg u',
      compact: 'msg u',
      label: '1 urgente, msg u',
    });
  });

  it('drops the final full stop of the alert from the spoken name', () => {
    const state = stripState([{ ...item('u', 'urgent'), message: 'Água: paga a fatura.' }]);
    expect(stripText(state, state.rotating[0]).label).toBe('1 urgente, Água: paga a fatura');
  });
});

import { describe, it, expect } from 'vitest';
import { splitRedactions } from '../../src/lib/redact';

describe('splitRedactions', () => {
  it('splits text into plain and redacted runs', () => {
    expect(splitRedactions('order of ███. No')).toEqual([
      { redacted: false, text: 'order of ' },
      { redacted: true, text: '███' },
      { redacted: false, text: '. No' },
    ]);
  });
  it('returns one plain run when nothing is redacted', () => {
    expect(splitRedactions('clean')).toEqual([{ redacted: false, text: 'clean' }]);
  });
});

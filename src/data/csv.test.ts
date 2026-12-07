import { parseCsv } from './csv';

describe('parseCsv', () => {
  it('parses a header and rows into records', () => {
    expect(parseCsv('a,b\n1,2\n3,4\n')).toEqual([
      { a: '1', b: '2' },
      { a: '3', b: '4' },
    ]);
  });

  it('handles quoted fields with commas, quotes and newlines', () => {
    const text = 'id,note\nx,"one, two"\ny,"say ""hi"""\nz,"line1\nline2"\n';
    expect(parseCsv(text)).toEqual([
      { id: 'x', note: 'one, two' },
      { id: 'y', note: 'say "hi"' },
      { id: 'z', note: 'line1\nline2' },
    ]);
  });

  it('accepts CRLF line endings and a missing final newline', () => {
    expect(parseCsv('a,b\r\n1,2\r\n3,4')).toEqual([
      { a: '1', b: '2' },
      { a: '3', b: '4' },
    ]);
  });

  it('keeps empty fields as empty strings', () => {
    expect(parseCsv('a,b,c\n1,,3\n')).toEqual([{ a: '1', b: '', c: '3' }]);
  });

  it('keeps UTF-8 text intact', () => {
    expect(parseCsv('ja\n網走レークビュースキー場\n')).toEqual([{ ja: '網走レークビュースキー場' }]);
  });

  it('throws when a row has the wrong number of fields', () => {
    expect(() => parseCsv('a,b\n1,2,3\n')).toThrow(/line 2/);
  });

  it('throws on an unterminated quote', () => {
    expect(() => parseCsv('a\n"oops\n')).toThrow(/quote/);
  });
});

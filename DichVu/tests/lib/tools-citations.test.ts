import { describe, it, expect, vi, afterEach } from 'vitest';
import { formatCitation, sortCitationsAlphabetically, lookupDoiMetadata, lookupIsbnMetadata, type CitationInput } from '../../src/lib/tools/citation-formatter';

const base: CitationInput = { sourceType: 'article', authors: [{ lastName: 'Nguyễn', firstName: 'Văn An' }, { lastName: 'Trần', firstName: 'Bình' }, { lastName: 'Lê', firstName: 'Chi' }], year: '2025', title: 'Nghiên cứu', containerTitle: 'Tạp chí' };
afterEach(() => vi.unstubAllGlobals());
describe('citation formatter', () => {
  it('formats Vietnamese and English in-text citations for author counts and missing years', () => {
    expect(formatCitation({ ...base, authors: base.authors.slice(0, 1) }, 'apa7-vi').inTextParenthetical).toBe('(Nguyễn, 2025)');
    expect(formatCitation({ ...base, authors: base.authors.slice(0, 2) }, 'apa7-vi').inTextNarrative).toBe('Nguyễn và Trần (2025)');
    expect(formatCitation(base, 'apa7-vi').inTextParenthetical).toBe('(Nguyễn và ctv., 2025)');
    expect(formatCitation({ ...base, year: ' ' }, 'apa7-en').inTextNarrative).toBe('Nguyễn et al. (n.d.)');
    expect(formatCitation({ ...base, authors: base.authors.slice(0, 2) }, 'apa7-en').inTextParenthetical).toBe('(Nguyễn & Trần, 2025)');
    expect(formatCitation({ ...base, year: '' }, 'apa7-vi').inTextParenthetical).toContain('k.n.');
    expect(formatCitation(base, 'harvard').inTextParenthetical).toBe('(Nguyễn et al. 2025)');
  });
  it('formats IEEE and preserves Vietnamese name order', () => {
    expect(formatCitation(base, 'ieee', 4).inTextParenthetical).toBe('[4]');
    expect(formatCitation(base, 'ieee', 4).referencePlain).toMatch(/^\[4\]/);
    expect(formatCitation(base, 'moet-vn').referencePlain).toContain('Nguyễn Văn An');
  });
  it('escapes user HTML and italicizes the container', () => {
    const result = formatCitation({ ...base, title: '<script>&', containerTitle: 'Tạp chí & khoa học' }, 'apa7-vi');
    expect(result.referenceHtml).toContain('&lt;script&gt;&amp;');
    expect(result.referenceHtml).toContain('<em>Tạp chí &amp; khoa học</em>');
    expect(result.referenceHtml).not.toContain('<script>');
  });
  it('returns a sorted copy', () => {
    const items = ['Trần', 'An', 'Nguyễn'].map(sortKey => ({ formatted: { ...formatCitation(base, 'apa7-vi'), sortKey } }));
    expect(sortCitationsAlphabetically(items).map(x => x.formatted.sortKey)).toEqual(['An', 'Nguyễn', 'Trần']);
    expect(items[0].formatted.sortKey).toBe('Trần');
  });
  it('maps metadata and handles lookup failures', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => ({ message: { title: ['Title'], author: [{ family: 'Nguyễn', given: 'An' }], issued: { 'date-parts': [[2024]] }, type: 'journal-article' } }) }).mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    expect(await lookupDoiMetadata('https://doi.org/10.1234/test')).toMatchObject({ title: 'Title', year: '2024', authors: [{ lastName: 'Nguyễn', firstName: 'An' }] });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.crossref.org/works/10.1234%2Ftest');
    expect(await lookupIsbnMetadata('978-1-234')).toBeNull();
  });
});

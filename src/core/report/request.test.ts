import { describe, expect, it } from 'vitest';
import { mailAddress, parseContact, serializeContact } from './contact';
import { ISSUE_KINDS, issueRequestUrl, letterUrl, MAX_REQUEST_TEXT, MAX_REQUEST_TITLE } from './request';

const where = { page: 'http://127.0.0.1:4173/', devServer: false, language: 'et', browser: 'Mozilla/5.0 Chrome/141.0.0.0 Safari/537.36', window: { width: 1536, height: 864 } };

describe("the teacher's requests (ft_1_26.AC6)", () => {
  it('ft_1_26.AC6 an issue kind opens the new-issue page with its title, label and her words; only a bug says where', () => {
    const urls = ISSUE_KINDS.map((kind) => new URL(issueRequestUrl(kind, { title: ' A louder click ', text: 'It is hard to hear.\nSee & listen' }, where)));
    expect(urls.map((u) => u.origin + u.pathname)).toEqual(Array(3).fill('https://github.com/inq-OS/pianor/issues/new'));
    expect(urls.map((u) => [u.searchParams.get('title'), u.searchParams.get('labels')])).toEqual([['Bug: A louder click', 'bug'], ['Improvement: A louder click', 'enhancement'], ['Feature: A louder click', 'enhancement']]);
    const bodies = urls.map((u) => u.searchParams.get('body')!);
    for (const body of bodies) expect(body.startsWith('It is hard to hear.\nSee & listen\n')).toBe(true);
    expect(bodies.map((b) => b.includes('- Browser: Chrome 141'))).toEqual([true, false, false]);
  });

  it('stays a link a browser opens at its longest, in letters that encode long', () => {
    expect(issueRequestUrl('bug', { title: 'õ'.repeat(MAX_REQUEST_TITLE), text: 'õ'.repeat(MAX_REQUEST_TEXT) }, where).length).toBeLessThan(8000);
  });

  it('ft_1_26.AC6 a contact is a letter to the kept address, with nothing of hers read as another field', () => {
    const url = letterUrl('dev@example.org', { title: 'Hello & welcome', text: 'One\nTwo?cc=x@example.org' });
    expect(url).toBe('mailto:dev@example.org?subject=Hello%20%26%20welcome&body=One%0D%0ATwo%3Fcc%3Dx%40example.org');
    expect(mailAddress(' dev@example.org ')).toBe('dev@example.org');
    for (const bad of ['', 'dev', 'dev@example', 'a@example.org,b@example.org', 'dev@example.org?cc=x@example.org', 'two words@example.org']) expect(mailAddress(bad)).toBeNull();
  });

  it('ft_1_26.AC6 the address comes back as kept, and a broken record is none', () => {
    expect(parseContact(serializeContact('dev@example.org'))).toBe('dev@example.org');
    for (const bad of [null, '', 'null', '{"schemaVersion":2,"address":"dev@example.org"}', '{"schemaVersion":1,"address":"dev"}']) expect(parseContact(bad)).toBeNull();
  });
});

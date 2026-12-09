// Read-only source discovery. Candidate facts are NOT automatically verified.
import 'dotenv/config';
import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import { load } from 'cheerio';
import { officialUrl } from '../server/catalogue.js';
const db = new PrismaClient(), clean = s => (s || '').replace(/\s+/g, ' ').trim();
const providers = ['UiTM', 'UPSI', 'UTHM', 'UTM'];
const sources = new Map();
function add(url, programmeId, provider) {
  try { const u = new URL(url); u.hash = ''; if (!officialUrl(u.href)) return;
    if (!sources.has(u.href)) sources.set(u.href, { url: u.href, provider, programmeIds: [] });
    if (programmeId && !sources.get(u.href).programmeIds.includes(programmeId)) sources.get(u.href).programmeIds.push(programmeId);
  } catch { /* Non-URL catalogue identities are matched via their source list. */ }
}
try {
  const ps = await db.degreeProgramme.findMany({ where: { OR: [{ provider: { code: { in: providers } } }, { university: { universityCode: { in: providers } } }] }, include: { provider: true, university: true, offerings: { include: { source: true, requirements: true } } }, orderBy: { id: 'asc' } });
  for (const p of ps) { const provider = p.provider?.code || p.university?.universityCode;
    add(p.catalogueMetadata?.sourceIdentity, p.id, provider);
    for (const o of p.offerings) {
      add(o.source.url, p.id, provider);
      for (const r of o.requirements) add(r.sourceUrl, p.id, provider);
    }
    // Include reviewed field/identity evidence, not just the initial directory.
    const walk = value => {
      if (typeof value === 'string' && value.startsWith('https://')) add(value, p.id, provider);
      else if (value && typeof value === 'object') Object.values(value).forEach(walk);
    };
    walk(p.catalogueMetadata);
  }
  for (const [provider, url] of [
    ['UPSI','https://kemasukan.upsi.edu.my/wp-content/uploads/2026/01/pamplet_2026.pdf'],
    ['UPSI','https://kemasukan.upsi.edu.my/wp-content/uploads/2026/03/Slide_Jerayawara_2026.pdf'],
    ['UTHM','https://amo.uthm.edu.my/images/UPKP/2026/BUKU%20-%20Syarat%20Kemasukan%20Penuh%20V3_.pdf'],
    ['UTM','https://admission.utm.my/wp-content/uploads/sites/461/2026/08/28072026-BUKU-SYARAT-KEMASUKAN-UG-LOCAL-20262027.pdf'],
    ['UiTM','https://pengambilan.uitm.edu.my/index.php/e-aplikasi/e-syarat']
  ]) add(url, null, provider);
  const entries = [...sources.values()], results = [];
  let cursor = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (cursor < entries.length) {
      const s = entries[cursor++];
      try {
        const r = await fetch(s.url, { signal: AbortSignal.timeout(18000) });
        if (!r.ok) throw Error('HTTP ' + r.status);
        const bytes = Buffer.from(await r.arrayBuffer()), sha256 = createHash('sha256').update(bytes).digest('hex');
        if (s.url.toLowerCase().includes('.pdf')) {
          if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw Error('Expected PDF; source returned non-PDF content');
          results.push({ ...s, status: 'PDF_AVAILABLE_REQUIRES_PAGE_REVIEW', sha256, bytes: bytes.length }); continue;
        }
        const $ = load(bytes.toString()), headings = $('h1,h2,h3,h4').map((i, e) => clean($(e).text())).get();
        if (headings.some(h => /checking your access|verify you are human|access denied/i.test(h))) {
          results.push({ ...s, status: 'ACCESS_CHALLENGE', finalUrl: r.url, reason: 'Official site returned an access-check page, not programme information. No bypass attempted.' }); continue;
        }
        const relevant = $('li').filter((i,e) => !$(e).find('li').length).map((i, e) => clean($(e).text())).get().filter(v => /^(Duration|Campus|Mode)\s/i.test(v));
        const facts = {};
        for (const [label, key] of [['Duration', 'duration'], ['Campus', 'campus'], ['Mode', 'studyMode']]) {
          const values = [...new Set(relevant.filter(v => new RegExp('^' + label + '\\s', 'i').test(v)).map(v => v.replace(new RegExp('^' + label + '\\s+', 'i'), '')))];
          if (values.length === 1) facts[key] = values[0];
        }
        const detailLinks = $('a[href]').map((i, e) => { const title = clean($(e).text()); if (!/syarat|requirement|diploma|bachelor|sarjana|asasi|foundation/i.test(title)) return null; try { const u = new URL($(e).attr('href'), s.url); return officialUrl(u.href) ? { title: title.slice(0, 300), url: u.href } : null; } catch { return null; } }).get();
        const identityMatches = ps.filter(p => s.programmeIds.includes(p.id) && headings.some(h => [p.name, p.nameBm, p.nameEn].some(n => n && clean(n).toLowerCase() === h.toLowerCase()))).map(p => p.id);
        results.push({ ...s, status: 'READ_CANDIDATES_NOT_VERIFIED', finalUrl: r.url, sha256, title: clean($('title').text()), headings, candidateFacts: facts, identityMatches, detailLinks });
      } catch (e) { results.push({ ...s, status: 'UNAVAILABLE', reason: e.name === 'TimeoutError' ? 'Timeout' : e.message }); }
    }
  }));
  results.sort((a,b) => a.url.localeCompare(b.url));
  const report = { checkedAt: new Date().toISOString(), databaseWrites: 0, totalProgrammes: ps.length, sources: results,
    programmes: ps.map(p => ({ programmeId: p.id, provider: p.provider?.code || p.university?.universityCode, name: p.name,
      sourceChecks: results.filter(s => s.programmeIds.includes(p.id)).map(s => ({ url: s.url, status: s.status })),
      reviewStatus: 'SOURCE_CHECK_ONLY_NOT_FULL_OFFICIAL_CONTENT_VERIFICATION' })) };
  await fs.writeFile('docs/all-university-source-review.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ sources: results.length, statuses: Object.fromEntries(Object.entries(Object.groupBy(results, r => r.status)).map(([k,v]) => [k,v.length])), candidates: results.filter(r => r.identityMatches?.length && Object.keys(r.candidateFacts).length).map(r => ({ ids: r.identityMatches, facts: r.candidateFacts, url: r.url })) }, null, 2));
} finally { await db.$disconnect(); }

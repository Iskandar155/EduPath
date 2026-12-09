// Read-only reviewed batch. Does not approve, write to MySQL, or infer admissions.
import 'dotenv/config';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { PrismaClient } from '@prisma/client';
import { offeringInclude } from '../server/catalogue.js';
import { previewCourseDetails, publicCourse } from '../server/courseDetails.js';
import { isApproved } from '../server/catalogueApproval.js';
import { durationInYears } from '../src/studentProgramme.js';
const db = new PrismaClient(), verifiedAt = new Date().toISOString(), records = [], held = [];
const digest = b => createHash('sha256').update(b).digest('hex');
const clean = s => (s || '').replace(/\s+/g, ' ').trim();
async function page(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) }); assert.ok(r.ok);
  const bytes = Buffer.from(await r.arrayBuffer()), $ = load(bytes.toString());
  $('script,style,nav,footer').remove();
  return { $, text: clean($('body').text()), hash: digest(bytes), title: clean($('title').text()) };
}
function row(o, facts, source, basis, evidence) {
  if (!Object.keys(facts).length) return;
  records.push({ offeringId: o.id, provider: o.programme.provider.code, programmeName: o.programme.name, facts,
    provenance: { sourceUrl: source.url, sourceTitle: source.title.slice(0,300), sourceHash: source.hash,
      verifiedAt, academicSession: o.academicSession, sessionBasis: basis, evidence, status: 'VERIFIED' } });
}
try {
  const all = await db.programmeOffering.findMany({ include: offeringInclude, orderBy: { id: 'asc' } });
  const research = JSON.parse(await fs.readFile('docs/all-university-source-review.json','utf8'));
  // Reviewed explicit Duration / Campus values and exact programme headings.
  // Three lifecycle/award conflicts remain held even if a page has facts.
  for (const s of research.sources.filter(s => s.provider === 'UTHM' && s.identityMatches?.length === 1)) {
    const id = s.identityMatches[0];
    if ([332,341,361].includes(id)) { held.push({ programmeId: id, reason: 'Directory/book lifecycle or award-name conflict; no facts auto-applied.' }); continue; }
    for (const o of all.filter(o => o.programmeId === id && o.programme.level === 'BACHELOR_DEGREE')) {
      const current = publicCourse(o), facts = {}, value = s.candidateFacts.duration;
      const years = durationInYears({ provenance: { duration: { status: 'VERIFIED' } }, facts: { duration: value } });
      if (years && !current.facts.duration) facts.duration = value;
      if (s.candidateFacts.campus && !current.facts.campus) facts.campus = s.candidateFacts.campus;
      if (Object.keys(facts).length) row(o, facts, { url:s.url, title:s.title, hash:s.sha256 }, 'UNDATED_OFFICIAL_POLICY',
        `Exact programme heading matched. Explicit local-student quick-info values: ${JSON.stringify(facts)}. Source identifies Full-Time study. No current session or complete entry requirements are inferred; existing offering session is retained.`);
    }
  }
  // UTM full-time list, visually reviewed PDF pages 14-15. Existing distinct
  // AI Johor Bahru offering is not reassigned from the Kuala Lumpur list row.
  const index = JSON.parse(await fs.readFile('docs/utm-enrichment-preview.json','utf8'));
  const pdfHash = digest(await fs.readFile('tmp/pdfs/utm-requirements.pdf'));
  assert.equal(pdfHash,'ceb56062f2fefa4200153e107e656cacf6af5601f86b8d2e701f1e527d086fc4');
  assert.equal(research.sources.find(s => s.url === index.source)?.sha256, pdfHash, 'Live PDF differs from reviewed PDF');
  for (let i = 0; i < index.rows.length; i++) {
    const p = index.rows[i], campus = i < 51 ? 'UTM Johor Bahru' : 'UTM Kuala Lumpur';
    assert.equal(Number(p.sourceIdentity.match(/programme-(\d+)$/)?.[1]), i + 1);
    for (const o of all.filter(o => o.programme.provider?.code === 'UTM' && o.programme.officialCode === p.proposedOfficialCode && o.managingUnit === 'Perdana' && o.studyMode === 'Full-time' && o.academicSession === '2026/2027')) {
      assert.equal(o.programme.name, p.officialName);
      if (publicCourse(o).facts.campus) continue;
      row(o, { campus }, { url:index.source, title:'UTM undergraduate programme list 2026/2027, PDF pages 14–15', hash:pdfHash }, 'EXPLICIT_SESSION', `Programme list row ${i+1}, code ${p.proposedOfficialCode}, campus heading ${campus}; full-time session 2026/2027. No duration or admission thresholds inferred.`);
    }
  }
  // Each UPSI duration was read on its own faculty programme page. Footer
  // addresses are deliberately NOT imported as programme campus information.
  for (const id of [302,303,314,315,316,317,318]) {
    const s = research.sources.find(s => s.programmeIds.includes(id) && /\/(?:bachelor-of-)/.test(s.url));
    assert.ok(s); const live = await page(s.url);
    assert.match(live.text, /DURATION\s+4\s+years\s*\(Full[- ]Time\)/i);
    for (const o of all.filter(o => o.programmeId === id)) {
      if (publicCourse(o).facts.duration) continue;
      row(o, { duration:'4 years' }, { url:s.url,title:live.title,hash:live.hash }, 'UNDATED_OFFICIAL_POLICY',
        'Programme-specific faculty page explicitly states Duration 4 years (Full-Time). Existing source-identity link reviewed. No campus or current intake/session inferred.');
    }
  }
  const uitmUrl = 'https://acis.uitm.edu.my/index.php/component/content/article/74-pra-diploma-pengajian-islam-2?catid=23';
  const acis = await page(uitmUrl); assert.match(acis.text, /IC130/); assert.match(acis.text, /Kampus yang menawarkan:\s*UiTM\s*Shah\s*Alam/i);
  for (const o of all.filter(o => o.programme.provider?.code === 'UiTM' && o.programme.officialCode === 'IC130')) {
    if (!publicCourse(o).facts.campus) row(o, { campus:'UiTM Shah Alam' }, { url:uitmUrl,title:'UiTM ACIS Diploma in Islamic Education (IC130)',hash:acis.hash }, 'UNDATED_OFFICIAL_POLICY',
      'Programme-specific campus line names UiTM Shah Alam from October 2023. No current-session confirmation is inferred; existing session/approval remain separately assessed.');
  }
  const manifest = { version:1, records }, preview = await previewCourseDetails(db,manifest);
  const retainedApprovals = all.filter(o => records.some(r => r.offeringId === o.id) && isApproved(o)).map(o => o.id);
  const report = { generatedAt:verifiedAt,databaseWrites:0,manifest,preview,retainedApprovals,held,
    note:'Explicit approval required. Add only missing campus/duration facts. No names, IDs, academic sessions, requirements or student history change. Only already-approved affected offerings may be revalidated atomically; pending offerings stay pending.' };
  await fs.writeFile('docs/four-university-facts-preview.json',JSON.stringify(report,null,2));
  console.log(JSON.stringify({ previewHash:preview.previewHash, counts:preview.counts, byProvider:Object.fromEntries(['UiTM','UPSI','UTHM','UTM'].map(p => [p,records.filter(r=>r.provider===p).length])), retainedApprovals:retainedApprovals.length, held },null,2));
} finally { await db.$disconnect(); }

// Separate AI-assisted demonstration. Never writes the source/template/model.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { Workbook, SpreadsheetFile, FileBlob } from '@oai/artifact-tool';

const here = path.dirname(fileURLToPath(import.meta.url));
const ml = path.dirname(here);
const output = path.join(here, 'outputs', 'ai-assisted-five-profiles-2026-12-05');
const source = path.join(ml, 'dataset/EduPath_100_Profiles_Unlabelled.csv');
const original = path.join(here, 'outputs/dataset-review-2026-12-04/EduPath_Dataset_Review.xlsx');
const target = path.join(output, 'EduPath_Five_Profiles_AI_Demonstration.xlsx');
const examples = JSON.parse(await fs.readFile(path.join(here, 'five_profile_examples.json'), 'utf8'));
const marker = 'ILLUSTRATIVE AI-ASSISTED EXAMPLE — NOT AN INDEPENDENT HUMAN REVIEW';
const fields = ['Computing', 'ICT', 'Business', 'Accounting', 'Engineering'];
const subjects = ['mathematics', 'science', 'english', 'bahasa_melayu', 'history'];
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
try { await fs.access(target); throw new Error('Demonstration already exists; do not overwrite it.'); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
const oldManifest = JSON.parse(await fs.readFile(path.join(here, 'outputs/dataset-review-2026-12-04/manifest.json'), 'utf8'));
const protectedPaths = [...new Set([source, original, path.join(ml, 'future_labelling_rubric.txt'),
  ...Object.keys(oldManifest.original_files_sha256_after).map(relative => path.join(ml, relative))])];
async function hashes() {
  return Object.fromEntries(await Promise.all(protectedPaths.map(async p => [path.relative(ml, p).replaceAll('\\', '/'), digest(await fs.readFile(p))])));
}
const before = await hashes();
const sourceBook = await Workbook.fromCSV((await fs.readFile(source, 'utf8')).replace(/^\uFEFF/, ''), { sheetName: 'Source' });
const matrix = sourceBook.worksheets.getItemAt(0).getUsedRange().values;
const rows = matrix.slice(1).filter(row => row[0]).map(row => Object.fromEntries(matrix[0].map((key, i) => [key, row[i] ?? ''])));
assert.equal(rows.length, 100);
const profiles = rows.slice(0, 5);
assert.deepEqual(profiles.map(p => p.profile_id), examples.profiles.map(p => p.profile_id));
assert.ok(profiles.every(p => p.target_field === '' && p.reviewer_id === '' && p.data_origin === 'SYNTHETIC_DEMO_NOT_REAL'));
const template = await SpreadsheetFile.importXlsx(await FileBlob.load(original));
const evidenceRows = profiles.map(p => [p.profile_id, ...subjects.map(s => p[s]), ...fields.map(f => Number(p['interest_' + f.toLowerCase()])), p.data_origin]);
assert.deepEqual(template.worksheets.getItem('Evidence').getRange('A8:L12').values, evidenceRows);
// Inspect existing section names/columns, not simulated labels or model predictions.
const caseHead = template.worksheets.getItem('Case Review').getRange('A7:H7').values[0];
const fieldHead = template.worksheets.getItem('Field Review').getRange('A7:H7').values[0];
const resolutionHead = template.worksheets.getItem('Resolution').getRange('A7:L7').values[0];
const evidenceHead = template.worksheets.getItem('Evidence').getRange('A7:L7').values[0];
const workbook = Workbook.create();
const sheets = Object.fromEntries(['Case Review', 'Field Review', 'Resolution', 'Evidence', 'How to Use'].map(name => [name, workbook.worksheets.add(name)]));
const navy = '#17365D', grey = '#EDF2F7', amber = '#FFF5D6';
const letter = i => String.fromCharCode(65 + i);
function table(name, headings, values, widths, height) {
  const sheet = sheets[name], end = letter(headings.length - 1), last = values.length + 7;
  sheet.showGridLines = false;
  sheet.getRange(`A1:${end}${last}`).format.font = { name: 'Arial', size: 10, color: '#172B4D' };
  sheet.getRange(`A1:${end}${last}`).format.rowHeight = 24;
  widths.forEach((width, i) => { sheet.getRange(`${letter(i)}1:${letter(i)}${last}`).format.columnWidth = width; });
  sheet.getRange('A2').values = [[name + ' — AI demonstration']];
  sheet.getRange('A2').format.font = { name: 'Arial', size: 15, bold: true, color: navy };
  sheet.getRange('A5').values = [[marker]];
  sheet.getRange('A6').values = [['Source facts are separate from AI interpretations. No reviewer, approval, proposed field or final target is assigned.']];
  sheet.getRange(`A7:${end}${last}`).values = [headings, ...values];
  sheet.tables.add(`A7:${end}${last}`, true, name.replaceAll(' ', '') + 'Demo');
  sheet.getRange(`A7:${end}7`).format = { fill: navy, font: { name: 'Arial', size: 10, bold: true, color: '#FFFFFF' },
    wrapText: true, rowHeight: 38, horizontalAlignment: 'center', verticalAlignment: 'center' };
  sheet.getRange(`A8:${end}${last}`).format.wrapText = true;
  sheet.getRange(`A8:${end}${last}`).format.verticalAlignment = 'top';
  sheet.getRange(`A8:${end}${last}`).format.rowHeight = height;
  sheet.getRange(`A8:A${last}`).format.fill = grey;
  sheet.freezePanes.freezeRows(7);
  sheet.freezePanes.freezeColumns(1);
  return sheet;
}
const ai = text => 'AI illustration: ' + text;
table('Case Review', [...caseHead, 'Explanation provenance'], examples.profiles.map(p => [
  p.profile_id, ai(p.academic_strengths), ai(p.preparation_needs), ai(p.interest_interpretation),
  ai(p.uncertainty + ' ' + examples.common_uncertainty),
  ai('Fields to explore (not labels): ' + p.fields_to_explore.join(', ') + '. ' + p.rationale),
  '', '', marker,
]), [15, 48, 50, 50, 65, 75, 24, 23, 34], 220);
sheets['Case Review'].getRange('A4:H4').values = [['Reviewer ID', '', '', 'Review date', '', '', 'Rubric revision', '']];
sheets['Case Review'].getRange('B8:F12').format.fill = amber;
for (const cell of ['B4', 'E4', 'H4']) sheets['Case Review'].getRange(cell).format.fill = '#FFFFFF';
sheets['Case Review'].getRange('I8:I12').format.fill = '#FDE9D9';

const fieldRows = [];
for (const p of examples.profiles) {
  assert.deepEqual(Object.keys(p.fields), fields);
  const facts = profiles.find(row => row.profile_id === p.profile_id);
  for (const field of fields) {
    const [evidence, state, interest, support, preparation] = p.fields[field];
    assert.ok(['mixed', 'needs_preparation', 'insufficient'].includes(state));
    // Categories illustrate a draft entry, not a calibrated human judgement.
    fieldRows.push([p.profile_id, field, ai(evidence), 'AI example: ' + state,
      Number(facts['interest_' + field.toLowerCase()]), ai(interest), 'AI example: ' + support,
      ai(preparation), marker]);
  }
}
table('Field Review', [...fieldHead, 'Explanation provenance'], fieldRows,
      [15, 20, 45, 26, 20, 55, 26, 55, 34], 140);
sheets['Field Review'].getRange('C8:D32').format.fill = amber;
sheets['Field Review'].getRange('F8:H32').format.fill = amber;
sheets['Field Review'].getRange('I8:I32').format.fill = '#FDE9D9';
sheets['Field Review'].getRange('E8:E32').setNumberFormat('0');
sheets['Field Review'].getRange('E8:E32').format.fill = grey;
sheets['Field Review'].getRange('A6').values = [['AI example categories are provisional teaching entries, not approved readiness ratings. Humans must agree rubric anchors before using real dropdowns.']];
table('Resolution', resolutionHead, profiles.map(p => [p.profile_id, '', '', '', '', '', '', '', '', '', '', '']),
      [15, 30, 30, 24, 30, 25, 38, 38, 40, 22, 20, 22], 36);
sheets.Resolution.getRange('A6').values = [['Intentionally blank: no human reviewer references, approvals, supported-field decision, resolution or final target label.']];
table('Evidence', evidenceHead, evidenceRows, [15, 16, 14, 14, 17, 14, 16, 14, 16, 17, 17, 34], 36);
sheets.Evidence.getRange('A8:L12').format.fill = grey;
sheets.Evidence.getRange('G8:K12').setNumberFormat('0');
sheets.Evidence.getRange('A5').values = [['SOURCE FACTS: original unlabelled synthetic dataset, DEMO-001 to DEMO-005. No source value was changed.']];
sheets.Evidence.getRange('A6').values = [['B–F: academic grades. G–K: raw Career Assessment totals (3–15). Source dates and practical skill evidence were not supplied.']];

const workflow = [
  ['Status', marker + '. No explanations or qualitative categories constitute independent human review or approval.'],
  ['Reading the examples', 'Start with Evidence. Case Review gives one whole-profile explanation; Field Review shows all five fields per profile. All generated text is prefixed AI illustration or AI example.'],
  ['Relevant fields', 'The exploration lists are discussion options, not target labels or admission decisions. Field Review uses possible broadly to avoid unsupported exclusions; it does not mean all fields are equally aligned. Case Review explains relative priorities.'],
  ['Draft categories', 'Insufficient means field-specific evidence or calibrated anchors are missing, not poor grades. Mixed and needs_preparation are illustrative draft entries, not numerical thresholds or expert ratings.'],
  ['No automatic winner', 'No formula selects a field. Highest expressed interest is only one evidence source. DEMO-005 has ICT 13 and a secondary Accounting/Engineering tie at 11, with Mathematics D requiring separate discussion.'],
  ['What stays blank', 'Reviewer IDs, actual review dates, rubric approval/revision entries, review status, proposed-field cells, human review references and every Resolution decision/final target remain blank.'],
  ['Future independent review', 'Agree the target definition and qualitative grade anchors with qualified reviewers. Provide two reviewers separate original evidence packets, without these AI notes, simulated labels or model predictions. Record actual identities, dates and independent reasons.'],
  ['Resolve uncertainty', 'Compare both evidence streams, not only chosen fields. Retain ties/multiple options or defer when needed. Document disagreement and a genuine adjudication; never invent a second reviewer or copy AI text as independent evidence.'],
  ['Training-label gate', 'A unique final field needs a justified, documented human consensus/adjudication with academic and interest rationale. It must belong to the supported set. Unresolved/deferred cases retain blank targets and are reported separately, not forced into a class.'],
  ['Data lineage', 'Only a separately approved conversion may create a new reviewed dataset. Preserve source hashes, original reviews, rubric revision, exclusions and synthetic origin. Exclude AI examples, reviewer metadata, rationales and outcomes from predictors.'],
  ['Independent evaluation', 'DEMO-001 to DEMO-005 are now AI-example-exposed. Keep them out of later blinded independent agreement/test evaluation if used for calibration. None of these synthetic cases validates real-student outcomes.'],
  ['No deployment', 'The original CSV, review workbook, prototype and MySQL are untouched. No model is trained, retrained or integrated. Use review_workflow/README.txt for the fuller conversion requirements.'],
];
const guide = sheets['How to Use'];
guide.showGridLines = false;
guide.getRange('A1:B18').format.font = { name: 'Arial', size: 11, color: '#172B4D' };
guide.getRange('A1:A18').format.columnWidth = 28;
guide.getRange('B1:B18').format.columnWidth = 105;
guide.getRange('A2').values = [['Five-profile demonstration']];
guide.getRange('A2').format.font = { name: 'Arial', size: 16, bold: true, color: navy };
guide.getRange('A4:B15').values = workflow;
guide.getRange('A4:B15').format.wrapText = true;
guide.getRange('A4:B15').format.verticalAlignment = 'top';
guide.getRange('A4:B15').format.rowHeight = 68;
guide.getRange('A4:A15').format.fill = grey;

workbook.recalculate();
assert.deepEqual(sheets.Evidence.getRange('A8:L12').values, evidenceRows);
assert.ok(sheets['Case Review'].getRange('G8:H12').values.flat().every(v => v === '' || v === null));
assert.ok(sheets.Resolution.getRange('B8:L12').values.flat().every(v => v === '' || v === null));
await fs.mkdir(output, { recursive: true });
const views = [['Case Review', 'A1:D9', 'case-left'], ['Case Review', 'E7:I9', 'case-right'],
               ['Field Review', 'A1:E10', 'field-left'], ['Field Review', 'F7:I10', 'field-right'],
               ['Resolution', 'A1:F9', 'resolution'], ['Evidence', 'A1:L12', 'evidence'],
               ['How to Use', 'A1:B15', 'guide'], ['Field Review', 'A28:E32', 'field-demo005']];
for (const [name, range, filename] of views) {
  const preview = await workbook.render({ sheetName: name, range, scale: 1.2, format: 'png' });
  await fs.writeFile(path.join(output, filename + '.png'), new Uint8Array(await preview.arrayBuffer()));
}
await (await SpreadsheetFile.exportXlsx(workbook)).save(target);
const lines = ['EDUPATH: FIVE AI-ASSISTED LABELLING EXAMPLES', marker,
  'No independent human reviews, reviewer identities, approvals or final labels are supplied.', '',
  examples.rubric_status, examples.common_uncertainty, ''];
const records = [];
for (const [i, p] of examples.profiles.entries()) {
  const facts = profiles[i];
  const academic = Object.fromEntries(subjects.map(s => [s, facts[s]]));
  const scores = Object.fromEntries(fields.map(f => [f, Number(facts['interest_' + f.toLowerCase()])]));
  const ordered = [...fields].sort((a, b) => scores[b] - scores[a]);
  const leading = fields.filter(f => scores[f] === Math.max(...Object.values(scores)));
  lines.push(p.profile_id + ' — ' + marker,
    'ACADEMIC SOURCE: ' + subjects.map(s => `${s}=${facts[s]}`).join('; '),
    'INTEREST SOURCE: ' + fields.map(f => `${f}=${scores[f]}`).join('; '),
    'Strongest expressed interest (source ranking only): ' + leading.join(', ') + '.',
    'CASE REVIEW');
  for (const key of ['academic_strengths', 'preparation_needs', 'interest_interpretation', 'uncertainty', 'rationale']) {
    lines.push(key + ': ' + ai(p[key]));
  }
  lines.push('Fields to explore, not labels: ' + p.fields_to_explore.join(', '),
    'Reviewer ID / approval / proposed field / final field: BLANK', 'FIELD REVIEW');
  for (const field of fields) {
    const [evidence, state, interest, support, preparation] = p.fields[field];
    lines.push(field + ' — ' + marker, 'Subject evidence: ' + ai(evidence),
      'Academic evidence state (draft AI example): ' + state,
      'Recorded interest total: ' + scores[field], 'Interest reasoning: ' + ai(interest),
      'Support status (draft AI example): ' + support, 'Preparation / missing evidence: ' + ai(preparation));
  }
  lines.push('');
  records.push({ ...p, provenance: examples.provenance, academic_source: academic, interest_source: scores,
    leading_expressed_interests: leading, interest_order_descending: ordered,
    reviewer_id: null, review_status: null, approval: null, proposed_field: null, final_target_field: null,
    training_eligible: false, independent_review: false });
}
lines.push('HOW THESE COULD LATER SUPPORT HUMAN LABELLING');
for (const [title, description] of workflow) lines.push(title + ': ' + description);
await fs.writeFile(path.join(output, 'Five_Profile_Demonstration.txt'), lines.join('\n\n') + '\n');
await fs.writeFile(path.join(output, 'demonstration.json'), JSON.stringify({
  provenance: examples.provenance, common_uncertainty: examples.common_uncertainty,
  profiles: records, ai_example_exposed_profile_ids: profiles.map(p => p.profile_id),
  labels_generated: 0, human_reviews_created: 0, models_retrained: false,
}, null, 2));
const after = await hashes();
assert.deepEqual(after, before, 'A protected original file changed');
await fs.writeFile(path.join(output, 'manifest.json'), JSON.stringify({
  status: examples.provenance, protected_files_before: before, protected_files_after: after,
  workbook_sha256: digest(await fs.readFile(target)), profiles: 5, field_examples: 25,
  final_labels: 0, reviewer_ids: 0, approvals: 0, independent_human_reviews: 0,
  mysql_accessed: false, model_training: false,
}, null, 2));
console.log(`Created separate AI demonstration: ${target}`);

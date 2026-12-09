// Run with bundled Node. node_modules must point to bundled artifact-tool packages.
// Outputs are new review templates only; no simulation labels or models imported.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { Workbook, SpreadsheetFile, FileBlob } from '@oai/artifact-tool';

const here = path.dirname(fileURLToPath(import.meta.url));
const ml = path.dirname(here);
const output = path.join(here, 'outputs', 'dataset-review-2026-12-04');
const workbookPath = path.join(output, 'EduPath_Dataset_Review.xlsx');
if (process.argv.includes('--inspect-saved')) {
  const saved = await SpreadsheetFile.importXlsx(await FileBlob.load(workbookPath));
  for (const [name, range] of [['Case Review', 'E1:H11'], ['Field Review', 'F1:H12'], ['Resolution', 'G1:L11']]) {
    const blob = await saved.render({ sheetName: name, range, scale: 1.4, format: 'png' });
    await fs.writeFile(path.join(output, `${name.replaceAll(' ', '-')}-right-preview.png`), new Uint8Array(await blob.arrayBuffer()));
  }
  console.log('Saved workbook inspected without changing the XLSX.');
  process.exit(0);
}
try { await fs.access(workbookPath); throw new Error('Workbook already exists. Preserve reviewed copies; use a new output path.'); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function protectedHashes(dir = ml) {
  let entries = {};
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (['.venv', '__pycache__', 'review_workflow'].includes(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) Object.assign(entries, await protectedHashes(full));
    else if (entry.isFile()) entries[path.relative(ml, full).replaceAll('\\', '/')] = hash(await fs.readFile(full));
  }
  return entries;
}
const before = await protectedHashes();
const sourceBytes = await fs.readFile(path.join(ml, 'dataset', 'EduPath_100_Profiles_Unlabelled.csv'));
const imported = await Workbook.fromCSV(sourceBytes.toString('utf8').replace(/^\uFEFF/, ''), { sheetName: 'Original' });
const sourceMatrix = imported.worksheets.getItemAt(0).getUsedRange().values;
const sourceColumns = sourceMatrix[0];
const profiles = sourceMatrix.slice(1).filter(row => row[0]).map(row => Object.fromEntries(sourceColumns.map((name, i) => [name, row[i] ?? ''])));
assert.equal(profiles.length, 100);
assert.equal(new Set(profiles.map(row => row.profile_id)).size, 100);
assert.ok(profiles.every(row => !row.target_field && row.data_origin === 'SYNTHETIC_DEMO_NOT_REAL'));
const fields = ['Computing', 'ICT', 'Business', 'Accounting', 'Engineering'];
const subjects = ['mathematics', 'science', 'english', 'bahasa_melayu', 'history'];
const interests = fields.map(field => `interest_${field.toLowerCase()}`);
const exampleIds = ['DEMO-006', 'DEMO-014', 'DEMO-017'];
const workbook = Workbook.create();
const sheets = Object.fromEntries(['Case Review', 'Field Review', 'Resolution', 'Evidence', 'Examples'].map(name => [name, workbook.worksheets.add(name)]));
const col = index => { let n = index + 1, s = ''; while (n) { n--; s = String.fromCharCode(65 + n % 26) + s; n = Math.floor(n / 26); } return s; };
const navy = '#17365D', grey = '#EDF2F7', yellow = '#FFF5D6';

function base(sheet, endColumn, lastRow, title, widths) {
  sheet.showGridLines = false;
  const range = sheet.getRange(`A1:${endColumn}${lastRow}`);
  range.format.font = { name: 'Arial', size: 10, color: '#172B4D' };
  range.format.rowHeight = 24;
  range.format.verticalAlignment = 'center';
  sheet.getRange('A2').values = [[title]];
  sheet.getRange('A2').format.font = { name: 'Arial', size: 15, bold: true, color: navy };
  sheet.getRange(`A3:${endColumn}3`).format.borders = { bottom: { style: 'thin', color: '#B8C8DB' } };
  widths.forEach((width, i) => { sheet.getRange(`${col(i)}1:${col(i)}${lastRow}`).format.columnWidth = width; });
}
function table(sheet, headings, rows, name, widths) {
  const last = 7 + rows.length, end = col(headings.length - 1);
  base(sheet, end, last, sheet.name, widths);
  sheet.getRange(`A7:${end}${last}`).values = [headings, ...rows];
  const t = sheet.tables.add(`A7:${end}${last}`, true, name);
  t.showFilterButton = true;
  sheet.getRange(`A7:${end}7`).format = { fill: navy, font: { name: 'Arial', size: 10, bold: true, color: '#FFFFFF' }, wrapText: true, rowHeight: 34 };
  sheet.getRange(`A8:${end}${last}`).format.wrapText = true;
  sheet.getRange(`A8:${end}${last}`).format.rowHeight = 40;
  sheet.getRange(`A8:A${last}`).format.fill = grey;
  sheet.freezePanes.freezeRows(7);
  sheet.freezePanes.freezeColumns(1);
  return last;
}
function dropdown(sheet, range, values) {
  sheet.getRange(range).dataValidation = { rule: { type: 'list', values } };
}
function note(sheet, cell, text) {
  sheet.getRange(cell).values = [[text]];
  sheet.getRange(cell).format.font = { name: 'Arial', size: 10, color: '#52657D' };
}

const cases = sheets['Case Review'];
table(cases, ['Profile ID', 'Academic strengths', 'Preparation needs', 'Interest interpretation',
              'Uncertainty or ties', 'Reviewer rationale', 'Proposed field (optional)', 'Review status'],
      profiles.map(p => [p.profile_id, '', '', '', '', '', '', 'pending']), 'CaseReviews',
      [15, 34, 34, 34, 34, 38, 24, 25]);
cases.tabColor = navy;
cases.getRange('A4:H4').values = [['Reviewer ID', '', '', 'Review date', '', '', 'Rubric revision', '']];
for (const cell of ['B4', 'E4', 'H4']) cases.getRange(cell).format.fill = yellow;
cases.getRange('E4').setNumberFormat('yyyy-mm-dd');
cases.getRange('B8:H107').format.fill = yellow;
note(cases, 'A5', 'One named copy per reviewer/date batch. Complete Field Review too. Do not view the other reviewer’s copy first.');
note(cases, 'A6', 'SYNTHETIC profiles. Yellow = human input. Evidence is separate. Final labels belong only in Resolution after review.');
dropdown(cases, 'G8:G107', fields);
dropdown(cases, 'H8:H107', ['pending', 'in_progress', 'independently_reviewed', 'deferred']);

const fieldSheet = sheets['Field Review'];
table(fieldSheet, ['Profile ID', 'Field', 'Relevant subject / grade evidence', 'Academic evidence state',
                   'Interest total (source)', 'Interest evidence rationale', 'Field support status', 'Preparation / missing evidence'],
      profiles.flatMap(p => fields.map(field => [p.profile_id, field, '', '', null, '', '', ''])),
      'FieldReviews', [15, 20, 38, 26, 20, 38, 26, 38]);
fieldSheet.getRange('B8:B507').format.fill = grey;
for (const range of ['C8:D507', 'F8:H507']) fieldSheet.getRange(range).format.fill = yellow;
fieldSheet.getRange('E8:E507').format.fill = '#EAF3FA';
fieldSheet.getRange('E8:E507').setNumberFormat('0');
for (let i = 0; i < 500; i++) {
  const row = 8 + i;
  // Exact lookups remain correct if either table is sorted. No label is calculated.
  fieldSheet.getRange(`E${row}`).formulas = [[`=VLOOKUP(A${row},'Evidence'!$A$8:$L$107,MATCH(B${row},'Evidence'!$G$7:$K$7,0)+6,FALSE)`]];
}
dropdown(fieldSheet, 'D8:D507', ['supported', 'mixed', 'needs_preparation', 'insufficient']);
dropdown(fieldSheet, 'G8:G507', ['supported', 'possible', 'not_supported_yet', 'insufficient']);
note(fieldSheet, 'A4', 'Filter Profile ID to review all five fields. Enter actual subjects and grades; do not invent a field mapping.');
note(fieldSheet, 'A5', 'Interest total is a raw 3–15 source score, not aptitude or probability. Name ties and comparisons in the rationale.');
note(fieldSheet, 'A6', 'Support may be multiple or uncertain. “Not supported yet” is not a permanent exclusion. Draft rubric needs review.');

const resolution = sheets.Resolution;
table(resolution, ['Profile ID', 'Review A ref', 'Review B ref', 'Resolution status', 'Supported fields',
                   'Final reviewed field', 'Academic rationale', 'Interest rationale', 'Uncertainty / resolution reason',
                   'Resolved by', 'Resolution date', 'Rubric revision'],
      profiles.map(p => [p.profile_id, '', '', 'pending', '', '', '', '', '', '', '', '']), 'Resolutions',
      [15, 32, 32, 24, 32, 25, 38, 38, 42, 22, 20, 22]);
resolution.getRange('B8:L107').format.fill = yellow;
resolution.getRange('K8:K107').setNumberFormat('yyyy-mm-dd');
dropdown(resolution, 'D8:D107', ['pending', 'consensus', 'adjudicated', 'unresolved', 'deferred']);
dropdown(resolution, 'F8:F107', fields);
note(resolution, 'A4', 'Coordinator only: reference two distinct independent reviewers’ immutable files, IDs and dates.');
note(resolution, 'A5', 'Supported fields: exact names separated by semicolons. A final field requires both evidence rationales and a justified resolution.');
note(resolution, 'A6', 'Pending, deferred or unresolved cases keep the final field BLANK. No formula or status alone approves a label.');

const evidence = sheets.Evidence;
const evidenceRows = profiles.map(p => [p.profile_id, ...subjects.map(s => p[s]), ...interests.map(s => Number(p[s])), p.data_origin]);
table(evidence, ['Profile ID', 'Mathematics', 'Science', 'English', 'Bahasa Melayu', 'History', ...fields, 'Data origin'],
      evidenceRows, 'EvidenceSnapshot', [15, 16, 14, 14, 17, 14, 16, 14, 16, 17, 17, 34]);
evidence.getRange('A8:L107').format.fill = grey;
evidence.getRange('G8:K107').setNumberFormat('0');
note(evidence, 'A4', 'Source: EduPath_100_Profiles_Unlabelled.csv. Immutable snapshot; all profiles are synthetic, not real students.');
note(evidence, 'A5', 'B–F = recorded academic grades. G–K = career-interest totals (3–15). Assessment and grade dates were not supplied.');
note(evidence, 'A6', 'No simulated targets, predictions or reviewer decisions are shown. Do not edit source values; report suspected errors separately.');

const examples = sheets.Examples;
base(examples, 'B', 35, 'Illustrative review examples', [28, 125]);
note(examples, 'A4', 'Discussion prompts only. NOT expert-reviewed decisions. No final labels are assigned.');
note(examples, 'A5', 'Example-exposed profiles: do not use as blinded independent evaluation cases after calibration.');
const examplesInfo = [
  ['DEMO-006', 'Evidence can agree',
   'Mathematics A and Science A+ provide recorded academic evidence to discuss alongside Computing interest 15. Neither alone assigns a field.',
   'Ask how the grades support preparation. Computing versus ICT still needs careful review; practical computing skills are not recorded.',
   'Discuss relevant problem-solving practice and collect missing evidence. Final reviewed field stays blank.'],
  ['DEMO-014', 'Interest and preparation can differ',
   'Accounting interest is 14, while Mathematics is C. Record the actual grade without inventing an entry threshold or declaring the pathway unsuitable.',
   'Discuss quantitative preparation and the student’s interest separately. No evidence of accounting knowledge or attention to detail is supplied.',
   'Identify topics needing support and seek context. High interest does not automatically produce an Accounting label. Final field stays blank.'],
  ['DEMO-017', 'Ties and uncertainty',
   'ICT and Accounting both score 15. Mathematics B+ and English A+ are separate evidence, not an automatic tie-breaker.',
   'The current five general subjects do not establish which tied field should win. Preserve both options or defer while requesting relevant evidence.',
   'Document what further evidence would distinguish the options. Do not hash, randomise or use a fixed field order to assign a final label.'],
];
for (let i = 0; i < examplesInfo.length; i++) {
  const [id, title, interpretation, uncertainty, preparation] = examplesInfo[i];
  const p = profiles.find(row => row.profile_id === id);
  const start = 7 + 9 * i;
  examples.getRange(`A${start}:B${start + 6}`).values = [
    [id, title], ['Academic source', subjects.map(s => `${s}: ${p[s]}`).join('; ')],
    ['Interest source', fields.map((f, j) => `${f}: ${p[interests[j]]}`).join('; ')],
    ['Illustrative reasoning', interpretation], ['Uncertainty', uncertainty],
    ['Preparation prompt', preparation], ['Final reviewed field', 'Not assigned — example only'],
  ];
  examples.getRange(`A${start}:B${start}`).format = { fill: navy, font: { name: 'Arial', size: 10, bold: true, color: '#FFFFFF' } };
  examples.getRange(`A${start + 1}:B${start + 6}`).format.wrapText = true;
  examples.getRange(`A${start + 1}:B${start + 6}`).format.rowHeight = 48;
}

// Verify calculations and the blank-review contract before publishing.
workbook.recalculate();
assert.deepEqual(evidence.getRange('A8:L107').values, evidenceRows);
const expectedScores = profiles.flatMap(p => interests.map(f => Number(p[f])));
assert.deepEqual(fieldSheet.getRange('E8:E507').values.flat(), expectedScores);
assert.ok(cases.getRange('G8:G107').values.flat().every(v => v === '' || v === null));
assert.ok(resolution.getRange('F8:F107').values.flat().every(v => v === '' || v === null));
// Perturb an ID in memory: the source total must follow the key; restore before saving.
fieldSheet.getRange('A8').values = [[profiles[1].profile_id]];
workbook.recalculate();
assert.equal(fieldSheet.getRange('E8').values[0][0], Number(profiles[1].interest_computing));
fieldSheet.getRange('A8').values = [[profiles[0].profile_id]];
workbook.recalculate();
assert.deepEqual(fieldSheet.getRange('E8:E507').values.flat(), expectedScores);
const inspection = await workbook.inspect({ kind: 'match', searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A|#NUM!|#NULL!',
  options: { useRegex: true, maxResults: 30 }, summary: 'Formula error scan' });
await fs.mkdir(output, { recursive: true });
await fs.writeFile(path.join(output, 'formula-inspection.json'), JSON.stringify(inspection, null, 2));
for (const [name, range] of [['Case Review', 'A1:D11'], ['Field Review', 'A1:E12'],
                            ['Resolution', 'A1:F11'], ['Evidence', 'A1:L11'], ['Examples', 'A1:B31']]) {
  const blob = await workbook.render({ sheetName: name, range, scale: 1.4, format: 'png' });
  await fs.writeFile(path.join(output, `${name.replaceAll(' ', '-')}-preview.png`), new Uint8Array(await blob.arrayBuffer()));
}
const exported = await SpreadsheetFile.exportXlsx(workbook);
await exported.save(workbookPath);
const after = await protectedHashes();
assert.deepEqual(after, before, 'Original project ML files changed');
await fs.writeFile(path.join(output, 'manifest.json'), JSON.stringify({
  template_status: 'BLANK_HUMAN_REVIEW_TEMPLATE_NOT_APPROVED', source_sha256: hash(sourceBytes),
  profiles: 100, field_review_rows: 500, generated_final_labels: 0, generated_reviewer_identities: 0,
  fields, example_exposed_profiles: exampleIds, example_status: 'ILLUSTRATIVE_NOT_REVIEWED_NOT_FOR_BLINDED_EVALUATION',
  lookup_test: 'ID changed in memory, score followed exact lookup, then restored',
  original_files_sha256_before: before, original_files_sha256_after: after,
  workbook_sha256: hash(await fs.readFile(workbookPath)),
  live_changes: false, retraining_performed: false,
}, null, 2));
console.log(`Created ${workbookPath}; 100 profiles, 500 blank field reviews, zero final labels.`);

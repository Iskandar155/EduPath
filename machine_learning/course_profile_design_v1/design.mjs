// Phase 4D.1 DESIGN ONLY. No model, database, scoring or production imports.
import {createHash} from 'node:crypto';
export const VERSION='course-profile-design-v1';
export const FIELDS=['COMPUTING','ICT','BUSINESS_STUDIES','ACCOUNTING','ENGINEERING'];
export const SUBJECTS=['MATH','SCI','BI','BM','HIST'];
export const EMPHASIS=['NOT_EMPHASISED','SUPPORTING','CENTRAL'];
export const TOPICS=[
 ['SOFTWARE_SYSTEMS','Software and application development','Pembangunan perisian dan aplikasi'],
 ['DATA_ANALYTICS','Data management and analysis','Pengurusan dan analisis data'],
 ['NETWORKS_SECURITY','Networks and information security','Rangkaian dan keselamatan maklumat'],
 ['DIGITAL_MEDIA','Graphics, multimedia and games','Grafik, multimedia dan permainan'],
 ['INFORMATION_SYSTEMS','Organisational information systems','Sistem maklumat organisasi'],
 ['IT_OPERATIONS','IT deployment and user support','Pelaksanaan IT dan sokongan pengguna'],
 ['MARKETS_COMMUNICATION','Markets, marketing and communication','Pasaran, pemasaran dan komunikasi'],
 ['ORGANISATIONS_OPERATIONS','Organisation and operations','Organisasi dan operasi'],
 ['FINANCE_INVESTMENT','Finance and investment','Kewangan dan pelaburan'],
 ['ACCOUNTING_REPORTING','Accounting and reporting','Perakaunan dan pelaporan'],
 ['ACCOUNTING_SYSTEMS','Accounting information systems','Sistem maklumat perakaunan'],
 ['MECHANICS_STRUCTURES','Mechanics and structures','Mekanik dan struktur'],
 ['ELECTRICAL_AUTOMATION','Electrical systems and automation','Sistem elektrik dan automasi'],
 ['CHEMICAL_PROCESSES','Chemical and process systems','Sistem kimia dan proses'],
 ['BIOLOGICAL_APPLICATIONS','Biological applications','Aplikasi biologi'],
 ['SPATIAL_DESIGN','Spatial and geometric design','Reka bentuk ruang dan geometri']
].map(([id,en,bm])=>({id,en,bm}));
export const sha=data=>createHash('sha256').update(data).digest('hex');
const nullableString={type:['string','null']};
const refs={type:'array',items:{type:'string',minLength:1},uniqueItems:true};
const assertion=(values)=>({type:'object',additionalProperties:false,
 required:['value','basis','sourceRefs','assumptionRef','rationale'],properties:{
 value:{enum:[...values,null]},basis:{enum:['SUPPORTED_ATTRIBUTE','RESEARCH_ASSUMPTION','UNKNOWN']},
 sourceRefs:refs,assumptionRef:nullableString,rationale:nullableString},
 allOf:[
 {if:{properties:{basis:{const:'UNKNOWN'}}},then:{properties:{value:{const:null},sourceRefs:{maxItems:0},assumptionRef:{const:null}}}},
 {if:{properties:{basis:{const:'SUPPORTED_ATTRIBUTE'}}},then:{properties:{value:{enum:values},sourceRefs:{minItems:1},assumptionRef:{const:null},rationale:{type:'string',minLength:1}}}},
 {if:{properties:{basis:{const:'RESEARCH_ASSUMPTION'}}},then:{properties:{value:{enum:values},assumptionRef:{type:'string',minLength:1},rationale:{type:'string',minLength:1}}}}
 ]});
export const profileSchema={
 '$schema':'https://json-schema.org/draft/2020-12/schema',
 '$id':'urn:edupath:research:course-profile-design:1',title:'Proposed research course profile; NOT a production inference contract',
 type:'object',additionalProperties:false,
 required:['version','status','identity','candidateTopics','topicProfile','subjectPreparation','sources','researchAssumptions','curation','targetLabel'],
 properties:{version:{const:VERSION},status:{enum:['UNREVIEWED','DRAFT_RESEARCH','RESEARCH_FROZEN']},
 identity:{type:'object',additionalProperties:false,required:['programmeId','officialCode','name','university','field','level','snapshotSha256','offerings'],properties:{
 programmeId:{type:'integer',minimum:1},officialCode:nullableString,name:{type:'string',minLength:1},
 university:{enum:['UiTM','UTM','UTHM','UPSI']},field:{enum:FIELDS},level:{enum:['DIPLOMA','BACHELOR_DEGREE']},
 snapshotSha256:{type:'string',pattern:'^[a-f0-9]{64}$'},offerings:{type:'array',minItems:1,items:{type:'object',additionalProperties:false,
 required:['offeringId','campus','academicSession','applicability','evidenceRefs'],properties:{
 offeringId:{type:'integer',minimum:1},campus:nullableString,academicSession:nullableString,
 applicability:{enum:['UNKNOWN','RESEARCH_ASSUMED','DOCUMENTED']},evidenceRefs:refs}}}}},
 candidateTopics:{type:'array',uniqueItems:true,items:{type:'string',enum:TOPICS.map(t=>t.id)},description:'Name-derived leads only; NEVER directly exported as predictors.'},
 topicProfile:{type:'object',additionalProperties:false,required:TOPICS.map(t=>t.id),properties:Object.fromEntries(TOPICS.map(t=>[t.id,assertion(['NOT_EMPHASISED','SUPPORTING','CENTRAL'])]))},
 subjectPreparation:{type:'object',additionalProperties:false,required:SUBJECTS,properties:Object.fromEntries(SUBJECTS.map(s=>[s,assertion(EMPHASIS)]))},
 sources:{type:'array',items:{type:'object',additionalProperties:false,required:['id','kind','reference','locator','status'],properties:{id:{type:'string',minLength:1},kind:{enum:['CATALOGUE_ATTRIBUTE','CURRICULUM','FORM3_CURRICULUM']},reference:{type:'string',minLength:1},locator:{type:'string',minLength:1},status:{enum:['CATALOGUE_RECORDED','CONTENT_INSPECTED','NOT_INSPECTED']}}}},
 researchAssumptions:{type:'array',items:{type:'object',additionalProperties:false,required:['id','claim','basis','limitations','authorRef'],properties:{id:{type:'string',minLength:1},claim:{type:'string',minLength:1},basis:{type:'string',minLength:1},limitations:{type:'string',minLength:1},authorRef:nullableString}}},
 curation:{type:'object',additionalProperties:false,required:['authorRef','reviewStatus','revisionNote'],properties:{authorRef:nullableString,reviewStatus:{enum:['NOT_REVIEWED','RESEARCHER_CURATED']},revisionNote:nullableString}},
 targetLabel:{const:null,description:'A course profile is not a student-course training label. Labels belong in a separate pair-review file.'}}
};
const unknown=()=>({value:null,basis:'UNKNOWN',sourceRefs:[],assumptionRef:null,rationale:null});
export function template(course){return {
 version:VERSION,status:'UNREVIEWED',identity:{programmeId:course.programmeId,officialCode:course.officialCode,
 name:course.name,university:course.university.code,field:course.field,level:course.level,snapshotSha256:sha(JSON.stringify(course)),
 offerings:course.offerings.map(o=>({offeringId:o.offeringId,campus:o.facts.campus,academicSession:o.academicSession,
 applicability:'UNKNOWN',evidenceRefs:[]}))},candidateTopics:[],
 topicProfile:Object.fromEntries(TOPICS.map(t=>[t.id,unknown()])),subjectPreparation:Object.fromEntries(SUBJECTS.map(s=>[s,unknown()])),
 sources:[],researchAssumptions:[],curation:{authorRef:null,reviewStatus:'NOT_REVIEWED',revisionNote:null},targetLabel:null};}

// Design examples only: exact catalogue identities with manually noted NAME leads.
// Never classifier features, never fabricated curriculum statements or final labels.
export const pilotLeads=[
 [414,376,['DATA_ANALYTICS']], [417,379,['BIOLOGICAL_APPLICATIONS','DATA_ANALYTICS']], [416,378,['DIGITAL_MEDIA']],
 [187,1873,['INFORMATION_SYSTEMS']], [363,325,['INFORMATION_SYSTEMS']],
 [167,1822,['FINANCE_INVESTMENT']], [165,1812,['MARKETS_COMMUNICATION']], [169,1836,['ORGANISATIONS_OPERATIONS']],
 [40,639,['ACCOUNTING_REPORTING']], [41,1558,['ACCOUNTING_SYSTEMS']], [390,685,['ACCOUNTING_REPORTING']],
 [319,281,['MECHANICS_STRUCTURES']], [320,282,['ELECTRICAL_AUTOMATION']], [321,283,['MECHANICS_STRUCTURES']]
];
export function pilot(courses){return pilotLeads.map(([id,offeringId,candidateTopics])=>{
 const c=courses.find(c=>c.programmeId===id);if(!c?.offerings.some(o=>o.offeringId===offeringId))throw Error('Pilot identity changed');
 return {programmeId:id,offeringId,officialCode:c.officialCode,name:c.name,field:c.field,level:c.level,
  candidateTopics,basis:'NAME_LEAD_FOR_MANUAL_CURATION_ONLY',academicEmphasis:null,targetLabel:null,
  limitation:'Not a verified module profile or academic suitability mapping. Exact campus applicability remains to be documented or explicitly assumed for research.'};});}
export function summarise(courses,attributes){return FIELDS.map(field=>{
 const items=courses.filter(c=>c.field===field),a=attributes.filter(a=>a.visible&&a.field===field);
 return {field,programmes:items.length,diplomas:items.filter(c=>c.level==='DIPLOMA').length,degrees:items.filter(c=>c.level==='BACHELOR_DEGREE').length,
 withDescription:new Set(a.filter(a=>a.description?.value).map(a=>a.programmeId)).size,
 withStructure:new Set(a.filter(a=>a.structure?.value).map(a=>a.programmeId)).size,
 withCategories:new Set(a.filter(a=>a.categories?.length).map(a=>a.programmeId)).size};});}

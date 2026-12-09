import { CATEGORY_NAMES } from './assessment.js';
import {ACTIVE_STUDENT_FIELDS,STUDENT_FIELDS,scopeName} from './studentScope.js';
export const ROADMAP_VERSION='academic-roadmap-v1';
export const ROADMAP_FIELDS=ACTIVE_STUDENT_FIELDS;
export const POST_SPM_LEVELS=['CERTIFICATE','PRE_DIPLOMA','DIPLOMA','FOUNDATION','MATRICULATION','STPM'];
export const DEGREE_ROUTES=['STPM','MATRICULATION','FOUNDATION','DIPLOMA'];
export const FIELD_SUBJECTS={
 TECHNOLOGY:['MATH','CS','BI'], ENGINEERING:['MATH','SCI','DT'], HEALTH_SCIENCE:['SCI','MATH','BI'],
 BUSINESS:['MATH','BI','BM'], CREATIVE:['PSV','MUZ','BI'], EDUCATION_SOCIAL:['BM','BI','HIST','GEO']
 ,COMPUTING:['MATH','CS','BI'],ICT:['MATH','CS','BI'],BUSINESS_STUDIES:['MATH','BI','BM'],ACCOUNTING:['MATH','BI','BM']
};
export const FIELD_PROGRAMMES={
 TECHNOLOGY:['Computing & IT','Information Technology','Computer Science','Software Engineering','Cybersecurity','Data Science'],
 ENGINEERING:['Engineering','Engineering Technology','Mechatronics'],
 HEALTH_SCIENCE:['Health Sciences','Medicine','Nursing','Biomedical Science','Pharmacy','Biotechnology'],
 BUSINESS:['Business & Management','Accounting','Finance','Economics'],
 CREATIVE:['Arts & Design','Design','Creative Arts'], EDUCATION_SOCIAL:['Education','Social Sciences','Psychology','Communication']
};
// Curated educational mappings of the EXISTING package IDs, not invented
// school offerings. Subjects always come from the current database record.
export const PACKAGE_FIELDS={SP001:['ENGINEERING','HEALTH_SCIENCE','TECHNOLOGY'],SP003:['ENGINEERING','TECHNOLOGY'],
 SP004:['BUSINESS'],SP002:['EDUCATION_SOCIAL','CREATIVE'],SP005:['EDUCATION_SOCIAL']};
export const PACKAGE_POLICY_URL='https://www.moe.gov.my/spi-kpm-bilangan-6-tahun-2019';
export const fieldName=(field,language)=>STUDENT_FIELDS[field]?scopeName(field,language):CATEGORY_NAMES[field]?.[language] || (language==='bm'?'Penerokaan bersama kaunselor':'Explore with a counsellor');
const unique=xs=>[...new Set(xs)];
export function compareRoadmaps(recommended,interest) {
 const shared=(a,b)=>unique(a.filter(x=>b.includes(x)));
 const different=(a,b)=>unique(a.filter(x=>!b.includes(x)));
 const ids=(r,key)=>r[key].map(x=>x.programmeId??x.id??x.name);
 const subjects=r=>unique(r.packages.flatMap(p=>p.subjects));
 const routes=r=>unique(r.degrees.flatMap(p=>p.acceptedRoutes));
 return { sameField:recommended.field===interest.field,
  sharedSubjects:shared(subjects(recommended),subjects(interest)),extraInterestSubjects:different(subjects(interest),subjects(recommended)),
  sharedRoutes:shared(routes(recommended),routes(interest)),extraInterestRoutes:different(routes(interest),routes(recommended)),
  sharedPackages:shared(ids(recommended,'packages'),ids(interest,'packages')),
  sharedPostSpm:shared(ids(recommended,'postSpm'),ids(interest,'postSpm')),
  sharedDegrees:shared(ids(recommended,'degrees'),ids(interest,'degrees')),
  sharedCareers:shared(recommended.careers.map(c=>c.name),interest.careers.map(c=>c.name)),
  extraInterestTargets:interest.targets.filter(t=>!recommended.targets.some(r=>r.subject===t.subject&&r.minimum===t.minimum&&r.qualification===t.qualification)) };
}

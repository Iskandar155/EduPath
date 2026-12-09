import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const subjects = [
  ['BM', 'Bahasa Melayu'], ['BI', 'English'], ['MATH', 'Mathematics'], ['SCI', 'Science'], ['HIST', 'History'],
  ['GEO', 'Geography'], ['ISL', 'Islamic Education / Moral Education'], ['DT', 'Design and Technology'],
  ['CS', 'Computer Science'], ['ADDMATH', 'Additional Mathematics']
];

async function main() {
  if (!process.argv.includes('--approved')) throw new Error('Reference seeding requires explicit approval. After review run: npm run prisma:seed -- --approved');
  await prisma.subject.createMany({ data: subjects.filter(([code]) => code !== 'ADDMATH').map(([code, name]) => ({ code, name, category: ['SCI', 'MATH', 'CS'].includes(code) ? 'STEM' : 'Core' })), skipDuplicates: true });
  await prisma.subjectPackage.createMany({ data: [
    { packageId: 'SP001', name: 'Science Stream', description: 'For students interested in Science and related fields.', formLevel: 'Form 4 – Form 5', subjects: ['Mathematics', 'Additional Mathematics', 'Science', 'Computer Science', 'English'] },
    { packageId: 'SP002', name: 'Arts Stream', description: 'For students interested in Arts and Humanities.', formLevel: 'Form 4 – Form 5', subjects: ['Bahasa Melayu', 'English', 'History', 'Geography'], status: 'ACTIVE' },
    { packageId: 'SP003', name: 'Technical Stream', description: 'For students interested in Technical and Vocational fields.', formLevel: 'Form 4 – Form 5', subjects: ['Mathematics', 'Science', 'Design and Technology', 'Computer Science'] },
    { packageId: 'SP004', name: 'Accounting Stream', description: 'For students interested in Accounting and Business.', formLevel: 'Form 4 – Form 5', subjects: ['Mathematics', 'English', 'Business', 'Accounting'] },
    { packageId: 'SP005', name: 'Islamic Studies Stream', description: 'For students interested in Islamic Education and related studies.', formLevel: 'Form 4 – Form 5', subjects: ['Bahasa Melayu', 'Islamic Education', 'History'], status: 'INACTIVE' }
  ], skipDuplicates: true });
  await prisma.educationPathway.createMany({ data: [
    { pathwayId: 'PW001', name: 'STPM', type: 'Pre-University', description: 'Sijil Tinggi Persekolahan Malaysia (STPM)' },
    { pathwayId: 'PW002', name: 'Matriculation', type: 'Pre-University', description: 'Matriculation Programme (KPM)' },
    { pathwayId: 'PW003', name: 'Foundation', type: 'Pre-University', description: 'Foundation / Asasi Programme' },
    { pathwayId: 'PW004', name: 'Diploma', type: 'Vocational', description: 'Diploma Programmes (IPTA/IPTS/Polytechnic)' },
    { pathwayId: 'PW005', name: 'A-Level', type: 'Pre-University', description: 'Cambridge A-Level' },
    { pathwayId: 'PW006', name: 'Unified Examination Certificate (UEC)', type: 'Pre-University', description: 'Sijil Peperiksaan Bersatu (UEC)', status: 'INACTIVE' }
  ], skipDuplicates: true });
  const universityData = [
    ['UiTM', 'Universiti Teknologi MARA', 'Selangor', 'Shah Alam', 'https://www.uitm.edu.my', '1956', 'UiTM is a comprehensive public university that offers a wide range of undergraduate and postgraduate programmes in various fields. It is one of the largest institutions of higher learning in Malaysia.'],
    ['UTM', 'Universiti Teknologi Malaysia', 'Johor', 'Johor Bahru', 'https://www.utm.my', '1904', 'UTM is a leading innovation-driven entrepreneurial research university in engineering, science and technology.'],
    ['UTHM', 'Universiti Tun Hussein Onn Malaysia', 'Johor', 'Batu Pahat', 'https://www.uthm.edu.my', '2000', 'UTHM focuses on technology, engineering and professional education for national development.'],
    ['UPSI', 'Universiti Pendidikan Sultan Idris', 'Perak', 'Tanjong Malim', 'https://www.upsi.edu.my', '1922', 'UPSI is Malaysia’s premier university for education, humanities and social sciences.']
  ];
  for (const [universityCode, name, state, location, website, established, about] of universityData) await prisma.university.upsert({ where: { universityCode }, update: {}, create: { universityCode, name, state, location, website, established, about, entryRequirements: [], careerOpportunities: [] } });
  const assessmentChoices = [{ label: 'Reading books or articles', area: 'Research' }, { label: 'Doing experiments or science activities', area: 'Science' }, { label: 'Drawing, painting or creative activities', area: 'Arts' }, { label: 'Using computers or technology', area: 'Technology' }, { label: 'Helping people or working in a team', area: 'People' }, { label: 'Sports or outdoor activities', area: 'Outdoors' }];
  const assessmentQuestions = [
    ['Personal Interests', 'Which of the following activities do you enjoy the most?'],
    ['Personal Interests', 'What type of challenge do you feel most motivated to solve?'],
    ['Activities I Enjoy', 'Which school activity would you choose in your free time?'],
    ['Activities I Enjoy', 'What kind of project do you enjoy working on most?'],
    ['Subjects I Like', 'Which subjects do you find the most interesting?'],
    ['Subjects I Like', 'Which subject gives you the strongest feeling of achievement?'],
    ['Work Values', 'What matters most to you in a future career?'],
    ['Work Values', 'Which work environment appeals to you most?'],
    ['Preferences', 'How do you prefer to learn new skills?'],
    ['Preferences', 'Which future path sounds most exciting to you?']
  ];
  for (const [index, [section, question]] of assessmentQuestions.entries()) {
    if (!await prisma.careerQuestion.findFirst({ where: { question } })) await prisma.careerQuestion.create({ data: { section, sectionOrder: index + 1, question, choices: assessmentChoices } });
  }
  console.log('Missing reference records added. Existing records, accounts, passwords and student data preserved. No programmes seeded; add verified programme/university mappings through the admin interface.');
}
main().catch((error) => { console.error(error.message === 'Reference seeding requires explicit approval. After review run: npm run prisma:seed -- --approved' ? error.message : 'Reference seed failed: ' + (error.code || error.name)); process.exitCode = 1; }).finally(() => prisma.$disconnect());

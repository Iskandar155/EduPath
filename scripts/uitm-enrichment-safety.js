import {hash,offeringInclude} from '../server/catalogue.js';
import {protectedState} from './catalogue-audit-lib.js';
export async function uitmProtectedState(db){
 const preserved={
  otherProgrammes:await db.degreeProgramme.findMany({where:{NOT:{provider:{code:'UiTM'}}},orderBy:{id:'asc'}}),
  otherOfferings:await db.programmeOffering.findMany({where:{programme:{NOT:{provider:{code:'UiTM'}}}},include:offeringInclude,orderBy:{id:'asc'}}),
  universities:await db.university.findMany({orderBy:{id:'asc'}}),providers:await db.educationProvider.findMany({orderBy:{id:'asc'}}),
  pathways:await db.educationPathway.findMany({orderBy:{id:'asc'}}),packages:await db.subjectPackage.findMany({orderBy:{id:'asc'}}),links:await db.pathwayProgrammeRelation.findMany({orderBy:{id:'asc'}})
 };
 return {hash:hash(preserved),student:await protectedState(db)};
}

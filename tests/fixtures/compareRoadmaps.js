// Synthetic UI test data only. Never imported by the application or written to MySQL.
import {compareRoadmaps} from '../../shared/roadmap.js';
const grade=(subject,minimum)=>({type:'GRADE',qualification:'SPM',subject,minimum});
const all=(...children)=>({type:'ALL',children});
const rules=all(grade('Mathematics','B'),grade('English','C'),{type:'ANY',label:'Science alternatives',children:[grade('Physics','B'),grade('Chemistry','C')]},{type:'AT_LEAST',count:2,children:[grade('History','Pass'),grade('Art','C'),grade('Music','C')]},{type:'CREDITS',qualification:'SPM',count:3,minimum:'Credit',exclude:['History']});
function course(id,field,index,degree=false){
 const requirement={id:id*10,offeringId:id,qualificationRoute:degree?'STPM':'SPM',scope:'PROGRAMME_SPECIFIC',conditions:index===2?{officialText:'Recorded text-only alternative condition.',additional:['Interview required']}:{rules:index===0?structuredClone(rules):all(grade('Mathematics','C'),grade('English','B')),additional:['Interview required']}};
 const name=(degree?'Degree':'Diploma')+' '+field+' '+(index+1);
 return {id,programmeId:id,name,level:degree?'BACHELOR_DEGREE':'DIPLOMA',provider:'UTM',providerName:'Test University',acceptedRoutes:degree?['STPM','DIPLOMA']:['SPM'],careers:['Career '+index],course:{id,programme:{id,name,level:degree?'BACHELOR_DEGREE':'DIPLOMA',university:{universityCode:'UTM',name:'Test University'}},facts:{campus:'Test campus',duration:'3 years'},requirements:[requirement]}};
}
function plan(field,mode,base){return {field,mode,packages:Array.from({length:3},(_,i)=>({id:base+i,name:'Package '+field+' '+i,subjects:['Mathematics',field==='ENGINEERING'?'Physics':'Art'],fields:[field],academicBasis:[]})),postSpm:Array.from({length:3},(_,i)=>course(base+10+i,field,i)),degrees:Array.from({length:3},(_,i)=>course(base+20+i,field,i,true)),careers:Array.from({length:3},(_,i)=>({name:'Career '+i,from:[base+20+i],sources:[]})),targets:[],connections:[],qualificationGateways:[],unavailableLevels:[],missingCurrentSubjects:[],ranking:{method:'Synthetic ranking for UI tests'}};}
export function comparisonFixture(){
 const recommended=plan('ENGINEERING','RECOMMENDED',100),interest=plan('CREATIVE','INTEREST',200);
 return {revision:'fixture-1',recommended,interest,comparison:compareRoadmaps(recommended,interest),academics:[{id:1,subject:{name:'Mathematics',code:'MATH'},grade:'B'},{id:2,subject:{name:'Science',code:'SCI'},grade:'A'},{id:3,subject:{name:'English',code:'BI'},grade:'C'}],prediction:{status:'CLASSIFIED',field:'ENGINEERING',version:'UI fixture',features:{},path:[],missingSubjects:[]}};
}

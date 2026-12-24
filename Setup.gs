/**
 * ORBIT People OS v1.4.2 fresh-install setup.
 * 1) Edit COMPANY_NAME / HR_NAME / HR_EMAIL below.
 * 2) Optionally set INITIAL_PASSWORD (10+ chars). Leave empty to generate one;
 *    the generated password is returned once by ORBIT_setup() and is not stored
 *    as a shared initial password.
 * 3) Run ORBIT_setup() once, then deploy as a web app.
 * Gemini: add GEMINI_API_KEY in Project Settings > Script Properties.
 */
var ORBIT_SETUP_DEFAULTS={
  COMPANY_NAME:'ORBIT Demo Company',
  HR_NAME:'ORBIT HR 관리자',
  HR_EMAIL:'admin@orbit.local',
  INITIAL_PASSWORD:''
};
function ORBIT_setup(){
  const P=PropertiesService.getScriptProperties(),C=ORBIT_SETUP_DEFAULTS;
  const isNewDb=!P.getProperty('DB_SPREADSHEET_ID');
  const initialPassword=isNewDb ? (String(C.INITIAL_PASSWORD||'').trim()||generateSecureTempPassword_()) : '';
  if(isNewDb)assertPassword_(initialPassword);
  P.setProperty('ORBIT_COMPANY_NAME',C.COMPANY_NAME);
  P.setProperty('ORBIT_HR_EMAIL',normalizeEmail_(C.HR_EMAIL));
  P.deleteProperty('INITIAL_TEMP_PASSWORD');
  P.deleteProperty('ORBIT_BIG5_ADMIN_PASSWORD');
  P.deleteProperty('ORBIT_LEAD_ADMIN_PASSWORD');
  P.deleteProperty('ADMIN_ACCESS_KEY');
  let dbUrl='';
  if(isNewDb){
    const ss=createDatabase_(); dbUrl=ss.getUrl();
    const company={id:'ORG-COMPANY',name:C.COMPANY_NAME,type:'COMPANY',parentId:'',leaderUserId:'',active:true};
    const div={id:'ORG-DIV-PEOPLE',name:'People & Organization',type:'DIVISION',parentId:company.id,leaderUserId:'',active:true};
    const team={id:'ORG-TEAM-PEOPLE',name:'People팀',type:'TEAM',parentId:div.id,leaderUserId:'',active:true};
    const unassigned={id:'ORG-TEAM-UNASSIGNED',name:'미배정',type:'TEAM',parentId:div.id,leaderUserId:'',active:true};
    saveRecords_('Orgs',[company,div,team,unassigned]);
    const hr={id:'USR-HR',employeeNo:'HR001',name:C.HR_NAME,email:normalizeEmail_(C.HR_EMAIL),grade:'HR',title:'HR Admin',orgId:team.id,positionRole:'EMPLOYEE',systemRoles:['HR_ADMIN'],permissionOverrides:{allow:[],deny:[]},managerId:'',active:true,locked:false,evaluationEligible:false,hireDate:new Date().toISOString().slice(0,10),leftAt:'',lastRehireAt:'',terminationReason:'',createdAt:new Date().toISOString()};
    setPassword_(hr,initialPassword,true);
    saveRecords_('Users',[hr]);
    seedDefaultTemplates_();
  }else{
    dbUrl=SpreadsheetApp.openById(P.getProperty('DB_SPREADSHEET_ID')).getUrl();
  }
  orbitApplyBig5RuntimeConfig_();
  const b5=ORBIT_BIG5.setupProject();
  orbitApplyLeadershipRuntimeConfig_();
  const lead=ORBIT_LEAD.setup();
  try{
    const ss=ORBIT_LEAD.getOrCreateSpreadsheet_(),sh=ORBIT_LEAD.ensureSettingsSheet_(ss);
    ORBIT_LEAD.setSetting_(sh,'COMPANY_NAME',C.COMPANY_NAME);
    ORBIT_LEAD.setSetting_(sh,'SURVEY_TITLE','리더십 스타일 진단');
    ORBIT_LEAD.setSetting_(sh,'ADMIN_EMAILS',C.HR_EMAIL);
    ORBIT_LEAD.setSetting_(sh,'NOTIFY_EMAILS',C.HR_EMAIL);
  }catch(e){}
  atsSheet_();
  const upgrades={v120:ORBIT_upgrade_v120(),v130:ORBIT_upgrade_v130(),v141:ORBIT_upgrade_v141()};
  P.setProperty('ORBIT_VERSION','1.4.2');
  const url=ScriptApp.getService().getUrl();
  Logger.log('ORBIT DB: '+dbUrl);
  Logger.log('People Portal: '+url+'?app=people');
  Logger.log('HR Admin: '+url+'?app=admin');
  Logger.log('초기 HR 계정: '+C.HR_EMAIL);
  if(isNewDb)Logger.log('초기 HR 임시비밀번호는 ORBIT_setup() 반환값에서 한 번만 확인하세요. 로그인 후 즉시 변경하세요.');
  const result={ok:true,version:'1.4.2',newDatabase:isNewDb,dbUrl:dbUrl,big5:b5,leadership:lead,upgrades:upgrades,peopleUrl:url+'?app=people',adminUrl:url+'?app=admin',initialHrEmail:C.HR_EMAIL,geminiConfigured:!!String(P.getProperty('GEMINI_API_KEY')||'').trim()};
  if(isNewDb)result.initialHrTempPassword=initialPassword;
  return result;
}
function ORBIT_selfTest_v142(){
  const report={ok:true,version:'1.4.2',checks:[],at:new Date().toISOString()};
  function check(name,fn){try{const d=fn();report.checks.push({name:name,ok:true,detail:d===undefined?'OK':d});}catch(e){report.ok=false;report.checks.push({name:name,ok:false,error:e&&e.message?e.message:String(e)});}}
  check('Database',()=>{const id=dbId_();SpreadsheetApp.openById(id);return id.slice(0,8)+'…';});
  check('Core tables',()=>{const ss=SpreadsheetApp.openById(dbId_()),missing=DB_TABLES.filter(n=>!ss.getSheetByName(n));if(missing.length)throw new Error('누락 시트: '+missing.join(', '));return DB_TABLES.length+' tables';});
  check('ATS record storage',()=>{const sh=atsSheet_();return sh.getName()+' / rows '+(sh.getLastRow()-1);});
  check('Onboarding sheets',()=>{const ss=SpreadsheetApp.openById(dbId_()),missing=ORBIT_ONBOARDING_TABLES.filter(n=>!ss.getSheetByName(n));if(missing.length)throw new Error('누락 시트: '+missing.join(', '));return ORBIT_ONBOARDING_TABLES.length+' sheets';});
  check('Active HR account',()=>{const s=orbitReadTables_(['Users','Orgs']),hrs=(s.Users||[]).filter(u=>u.active!==false&&!u.locked&&orbitIsAdminUser_(u));if(!hrs.length)throw new Error('활성 HR Admin 계정이 없습니다.');return hrs.map(u=>u.email);});
  check('Legacy direct submit blocked',()=>{let blocked=0;try{big5_submitSurvey({});}catch(e){blocked++;}try{lead_submitSurvey({});}catch(e){blocked++;}if(blocked!==2)throw new Error('레거시 직접 제출이 차단되지 않았습니다.');return 'blocked';});
  check('Gemini server key',()=>{return PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY')?'configured':'not configured (ATS AI analysis disabled)';});
  check('Templates',()=>{['Orbit_People','Orbit_Admin','Orbit_People_Core','Orbit_Assets','Orbit_V13_Chrome','ATS','Onboarding_Admin','Big5_Index','Big5_Admin','Leadership_Index','Leadership_Admin','Align_Performance','Align_HR','Align_Styles','Align_Scripts'].forEach(n=>HtmlService.createTemplateFromFile(n));return '15 templates';});
  Logger.log(JSON.stringify(report,null,2));
  return report;
}
function ORBIT_seedDemoUsers(){
  if(PropertiesService.getScriptProperties().getProperty('ORBIT_ALLOW_DEMO_SEED')!=='true'){
    throw new Error('데모 계정 생성은 비활성화되어 있습니다. 테스트 환경에서만 Script Properties에 ORBIT_ALLOW_DEMO_SEED=true를 설정하세요.');
  }
  const s=loadTables_(['Users','Orgs']);
  const company=s.Orgs.find(o=>o.type==='COMPANY'),div=s.Orgs.find(o=>o.type==='DIVISION'),team=s.Orgs.find(o=>o.type==='TEAM');
  if(!company||!div||!team)throw new Error('ORBIT_setup()을 먼저 실행하세요.');
  const defs=[
    ['USR-CEO','E0001','김대표','ceo@orbit.local','대표','대표이사',company.id,'CEO',''],
    ['USR-HEAD','E0100','박본부','head@orbit.local','상무','본부장',div.id,'DIVISION_HEAD','USR-CEO'],
    ['USR-MGR','E0110','이팀장','manager@orbit.local','팀장','팀장',team.id,'MANAGER','USR-HEAD'],
    ['USR-EMP','E0111','김지은','employee@orbit.local','대리','프로젝트 매니저',team.id,'EMPLOYEE','USR-MGR']
  ];
  const issued=[];
  const recs=defs.map(d=>{
    const rec={id:d[0],employeeNo:d[1],name:d[2],email:d[3],grade:d[4],title:d[5],orgId:d[6],positionRole:d[7],systemRoles:[],permissionOverrides:{allow:[],deny:[]},managerId:d[8],active:true,locked:false,evaluationEligible:true,hireDate:new Date().toISOString().slice(0,10),leftAt:'',lastRehireAt:'',terminationReason:'',createdAt:new Date().toISOString()};
    const pw=generateSecureTempPassword_(); setPassword_(rec,pw,true);
    issued.push({name:rec.name,email:rec.email,role:rec.positionRole,password:pw});
    return rec;
  });
  saveRecords_('Users',recs);
  company.leaderUserId='USR-CEO';div.leaderUserId='USR-HEAD';team.leaderUserId='USR-MGR';
  saveRecords_('Orgs',[company,div,team]);
  return issued;
}

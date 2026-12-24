/**
 * ORBIT People OS v1.4 - shared policy, permissions, privacy, history and upgrade helpers.
 * This file is additive: existing ATS / Big5 / Leadership / Align engines remain intact.
 */
var ORBIT_V120 = {
  VERSION:'1.4.2',
  CORE_CACHE_KEY:'ORBIT_CORE_STATE_V142',
  CORE_CACHE_TTL:45,
  PRIVACY_PROPERTY:'ORBIT_DIAGNOSIS_PRIVACY_JSON'
};

var ORBIT_PERMISSION_CATALOG = [
  {id:'ACCESS_PEOPLE_PORTAL',label:'People Portal 사용'},
  {id:'VIEW_SELF_PROFILE',label:'내 프로필 조회'},
  {id:'VIEW_SELF_DIAGNOSIS',label:'내 진단 결과 조회'},
  {id:'VIEW_SELF_PERFORMANCE',label:'내 성과 조회'},
  {id:'VIEW_TEAM',label:'팀/직속 하위 구성원 조회'},
  {id:'APPROVE_KPI',label:'팀 KPI 승인'},
  {id:'REVIEW_EMPLOYEE',label:'직속 구성원 평가'},
  {id:'VIEW_DIVISION',label:'본부/하위조직 조회'},
  {id:'VIEW_ENTERPRISE',label:'전사 요약 조회'},
  {id:'ACCESS_HR_ADMIN',label:'HR Admin 접근'},
  {id:'MANAGE_PEOPLE',label:'People/조직 관리'},
  {id:'MANAGE_RECRUIT',label:'채용/ATS 관리'},
  {id:'MANAGE_ONBOARDING',label:'온보딩 Workflow 관리'},
  {id:'REVIEW_ONBOARDING',label:'시용평가/본채용 심사 처리'},
  {id:'MANAGE_DIAGNOSIS',label:'진단 운영 관리'},
  {id:'VIEW_DIAGNOSIS_DETAIL',label:'개인 진단 상세 조회'},
  {id:'MANAGE_PERFORMANCE',label:'성과관리 운영'},
  {id:'MANAGE_COMPENSATION',label:'보상 관리'},
  {id:'MANAGE_ROLES',label:'Role/Permission 관리'},
  {id:'SYSTEM_ADMIN',label:'시스템 관리'}
];

var ORBIT_ROLE_PERMISSION_MAP = {
  EMPLOYEE:['ACCESS_PEOPLE_PORTAL','VIEW_SELF_PROFILE','VIEW_SELF_DIAGNOSIS','VIEW_SELF_PERFORMANCE'],
  MANAGER:['ACCESS_PEOPLE_PORTAL','VIEW_SELF_PROFILE','VIEW_SELF_DIAGNOSIS','VIEW_SELF_PERFORMANCE','VIEW_TEAM','APPROVE_KPI','REVIEW_EMPLOYEE','REVIEW_ONBOARDING'],
  DIVISION_HEAD:['ACCESS_PEOPLE_PORTAL','VIEW_SELF_PROFILE','VIEW_SELF_DIAGNOSIS','VIEW_SELF_PERFORMANCE','VIEW_TEAM','APPROVE_KPI','REVIEW_EMPLOYEE','REVIEW_ONBOARDING','VIEW_DIVISION'],
  CEO:['ACCESS_PEOPLE_PORTAL','VIEW_SELF_PROFILE','VIEW_SELF_DIAGNOSIS','VIEW_SELF_PERFORMANCE','VIEW_TEAM','VIEW_DIVISION','VIEW_ENTERPRISE','REVIEW_ONBOARDING'],
  HR:['ACCESS_HR_ADMIN','MANAGE_PEOPLE','MANAGE_RECRUIT','MANAGE_ONBOARDING','MANAGE_DIAGNOSIS','MANAGE_PERFORMANCE'],
  HR_ADMIN:['ACCESS_HR_ADMIN','MANAGE_PEOPLE','MANAGE_RECRUIT','MANAGE_ONBOARDING','REVIEW_ONBOARDING','MANAGE_DIAGNOSIS','VIEW_DIAGNOSIS_DETAIL','MANAGE_PERFORMANCE','MANAGE_COMPENSATION','MANAGE_ROLES'],
  SYSTEM_ADMIN:['ACCESS_HR_ADMIN','MANAGE_PEOPLE','MANAGE_RECRUIT','MANAGE_ONBOARDING','REVIEW_ONBOARDING','MANAGE_DIAGNOSIS','VIEW_DIAGNOSIS_DETAIL','MANAGE_PERFORMANCE','MANAGE_COMPENSATION','MANAGE_ROLES','SYSTEM_ADMIN']
};

function orbitPermissionsForUser_(u){
  u=u||{};
  const out={};
  (ORBIT_ROLE_PERMISSION_MAP[u.positionRole]||ORBIT_ROLE_PERMISSION_MAP.EMPLOYEE).forEach(x=>out[x]=true);
  (u.systemRoles||[]).forEach(r=>(ORBIT_ROLE_PERMISSION_MAP[r]||[]).forEach(x=>out[x]=true));
  const ov=u.permissionOverrides||{};
  (ov.allow||[]).forEach(x=>out[x]=true);
  (ov.deny||[]).forEach(x=>delete out[x]);
  return Object.keys(out).sort();
}
function orbitHasPermission_(u,p){ return orbitPermissionsForUser_(u).indexOf(p)>=0; }
function orbitIsAdminUser_(u){ return orbitHasPermission_(u,'ACCESS_HR_ADMIN'); }
function orbitCanManagePeople_(u){ return orbitHasPermission_(u,'MANAGE_PEOPLE'); }
function orbitCanManageRoles_(u){ return orbitHasPermission_(u,'MANAGE_ROLES')||orbitHasPermission_(u,'SYSTEM_ADMIN'); }
function orbitSystemRoleLabel_(r){return {HR:'HR',HR_ADMIN:'HR Admin',SYSTEM_ADMIN:'System Admin'}[r]||r;}

function orbitInvalidateCoreCache_(){
  try{
    const cache=CacheService.getScriptCache();
    cache.removeAll([ORBIT_V120.CORE_CACHE_KEY,'ORBIT_CORE_STATE_V110','ORBIT_ADMIN_DASHBOARD_V120']);
  }catch(e){}
}
function orbitReadTables_(names){
  names=(names||[]).filter(Boolean);
  const state={}; if(!names.length)return state;
  const needCore=names.indexOf('Users')>=0&&names.indexOf('Orgs')>=0;
  if(needCore){
    try{
      const cached=CacheService.getScriptCache().get(ORBIT_V120.CORE_CACHE_KEY);
      if(cached){const c=JSON.parse(cached);state.Users=c.Users||[];state.Orgs=c.Orgs||[];}
    }catch(e){}
  }
  const missing=names.filter(n=>state[n]===undefined);
  if(missing.length){
    const ss=SpreadsheetApp.openById(dbId_());
    missing.forEach(name=>{
      const sh=ss.getSheetByName(name); if(!sh){state[name]=[];return;}
      const last=sh.getLastRow(); if(last<2){state[name]=[];return;}
      const vals=sh.getRange(2,1,last-1,3).getValues();
      state[name]=vals.filter(r=>r[0]).map(r=>{try{return JSON.parse(r[2]);}catch(e){return null;}}).filter(Boolean);
    });
    if(needCore&&state.Users&&state.Orgs){
      try{const raw=JSON.stringify({Users:state.Users,Orgs:state.Orgs}); if(raw.length<90000)CacheService.getScriptCache().put(ORBIT_V120.CORE_CACHE_KEY,raw,ORBIT_V120.CORE_CACHE_TTL);}catch(e){}
    }
  }
  return state;
}

function orbitDefaultPrivacyPolicy_(){
  return {
    BIG5:{SELF:'FULL',MANAGER:'SUMMARY',DIVISION_HEAD:'STATUS',CEO:'STATUS',HR:'DETAIL'},
    LEADERSHIP:{SELF:'FULL',MANAGER:'SUMMARY',DIVISION_HEAD:'STATUS',CEO:'STATUS',HR:'DETAIL'}
  };
}
function orbitPrivacyPolicy_(){
  const p=PropertiesService.getScriptProperties();
  const raw=p.getProperty(ORBIT_V120.PRIVACY_PROPERTY);
  if(raw){try{return Object.assign(orbitDefaultPrivacyPolicy_(),JSON.parse(raw));}catch(e){}}
  const d=orbitDefaultPrivacyPolicy_(); p.setProperty(ORBIT_V120.PRIVACY_PROPERTY,JSON.stringify(d)); return d;
}
function orbitPrivacyLevel_(viewer,target,module,state){
  module=String(module||'').toUpperCase();
  if(!viewer||!target)return 'NONE';
  if(viewer.id===target.id)return 'FULL';
  const policy=(orbitPrivacyPolicy_()[module]||{});
  if(orbitHasPermission_(viewer,'VIEW_DIAGNOSIS_DETAIL'))return policy.HR||'DETAIL';
  if(viewer.positionRole==='CEO')return policy.CEO||'STATUS';
  const ids=(typeof subordinateIds_==='function')?subordinateIds_(state,viewer.id):[];
  if(ids.indexOf(target.id)<0)return 'NONE';
  if(viewer.positionRole==='DIVISION_HEAD')return policy.DIVISION_HEAD||'STATUS';
  if(viewer.positionRole==='MANAGER')return policy.MANAGER||'SUMMARY';
  return 'NONE';
}
function orbitRedactBig5_(r,level){
  if(!r)return null; level=level||'NONE';
  if(level==='NONE')return null;
  if(level==='STATUS'||level==='AGGREGATE')return {completed:true,submittedAt:r.submittedAt||''};
  if(level==='SUMMARY'){
    const s=r.scores||{}, entries=Object.keys(s).map(k=>({k,v:Number(s[k])})).filter(x=>Number.isFinite(x.v)).sort((a,b)=>b.v-a.v);
    return {completed:true,submittedAt:r.submittedAt||'',profile:r.profile||'',topFactors:entries.slice(0,2).map(x=>x.k)};
  }
  return r;
}
function orbitRedactLeadership_(r,level){
  if(!r)return null; level=level||'NONE';
  if(level==='NONE')return null;
  if(level==='STATUS'||level==='AGGREGATE')return {completed:true,timestamp:r.timestamp||''};
  if(level==='SUMMARY')return {completed:true,timestamp:r.timestamp||'',dominant:r.dominant||'',backup:r.backup||'',profile:r.profile||''};
  return r;
}

function orbitHistorySheet_(name){
  const allowed=['EmployeeHistory','OrgHistory']; if(allowed.indexOf(name)<0)throw new Error('History sheet not allowed');
  const ss=SpreadsheetApp.openById(dbId_()); let sh=ss.getSheetByName(name);
  if(!sh){sh=ss.insertSheet(name);sh.getRange(1,1,1,9).setValues([['id','at','effectiveDate','entityId','changeType','actorId','actorName','before_json','after_json']]);sh.getRange(1,1,1,9).setFontWeight('bold');sh.setFrozenRows(1);}
  return sh;
}
function orbitAppendHistory_(sheetName,actor,entityId,changeType,before,after,effectiveDate){
  const sh=orbitHistorySheet_(sheetName), now=new Date().toISOString();
  sh.appendRow(['HIS-'+Utilities.getUuid(),now,effectiveDate||now.slice(0,10),entityId,changeType,(actor&&actor.id)||'SYSTEM',(actor&&actor.name)||'SYSTEM',JSON.stringify(before||null),JSON.stringify(after||null)]);
}
function orbitHistoryFromAudit_(actor,action,entityType,entityId,before,after){
  try{
    if(entityType==='Users'&&['USER_SAVE','USER_MOVE','USER_DEACTIVATE','USER_ACTIVATE','USER_REHIRE','USER_DELETE'].indexOf(action)>=0) orbitAppendHistory_('EmployeeHistory',actor,entityId,action,before,after);
    if(entityType==='Orgs'&&['ORG_SAVE','ORG_MOVE','ORG_DEACTIVATE'].indexOf(action)>=0) orbitAppendHistory_('OrgHistory',actor,entityId,action,before,after);
  }catch(e){console.log('ORBIT history warning: '+e.message);}
}
function orbitHistoryRows_(name,entityId,limit){
  const sh=orbitHistorySheet_(name),last=sh.getLastRow(); if(last<2)return [];
  const vals=sh.getRange(2,1,last-1,9).getValues();
  return vals.filter(r=>!entityId||String(r[3])===String(entityId)).slice(-(limit||100)).reverse().map(r=>({id:r[0],at:String(r[1]||''),effectiveDate:String(r[2]||''),entityId:r[3],changeType:r[4],actorId:r[5],actorName:r[6],before:(()=>{try{return JSON.parse(r[7]||'null')}catch(e){return null}})(),after:(()=>{try{return JSON.parse(r[8]||'null')}catch(e){return null}})()}));
}

function orbitRespondentContext(token,module){
  const s=orbitReadTables_(['Users','Orgs']),u=sessionUser_(token,s),org=(s.Orgs||[]).find(o=>o.id===u.orgId)||{};
  if(String(module||'').toUpperCase()==='LEADERSHIP'&&!['MANAGER','DIVISION_HEAD','CEO'].includes(u.positionRole)&&!orbitHasPermission_(u,'MANAGE_DIAGNOSIS')) throw new Error('리더십 스타일 진단은 팀장급 이상에게 제공됩니다.');
  return {user:publicUser_(u),org:{id:org.id||'',name:org.name||''},positionLabel:[u.grade,u.title].filter(Boolean).join(' · '),permissions:orbitPermissionsForUser_(u)};
}

function orbitSystemAdminView(token){
  const s=orbitReadTables_(['Users','Orgs']),actor=sessionUser_(token,s); if(!orbitCanManageRoles_(actor))throw new Error('Role/Permission 관리 권한이 필요합니다.');
  return {permissionCatalog:ORBIT_PERMISSION_CATALOG,rolePermissionMap:ORBIT_ROLE_PERMISSION_MAP,privacy:orbitPrivacyPolicy_(),users:(s.Users||[]).map(u=>{const p=publicUser_(u);p.permissionOverrides=u.permissionOverrides||{allow:[],deny:[]};p.permissions=orbitPermissionsForUser_(u);return p;})};
}
function orbitSystemAdminAction(token,action,payload){
  const s=orbitReadTables_(['Users','Orgs']),actor=sessionUser_(token,s); if(!orbitCanManageRoles_(actor))throw new Error('Role/Permission 관리 권한이 필요합니다.'); payload=payload||{};
  if(action==='privacy.save'){
    const allowed=['NONE','STATUS','SUMMARY','DETAIL','FULL','AGGREGATE'], p=orbitPrivacyPolicy_();
    ['BIG5','LEADERSHIP'].forEach(m=>{if(payload[m]){p[m]=p[m]||{};['SELF','MANAGER','DIVISION_HEAD','CEO','HR'].forEach(k=>{const v=String(payload[m][k]||p[m][k]||'STATUS').toUpperCase();if(allowed.indexOf(v)<0)throw new Error('허용되지 않은 진단 공개수준입니다.');p[m][k]=v;});}});
    PropertiesService.getScriptProperties().setProperty(ORBIT_V120.PRIVACY_PROPERTY,JSON.stringify(p));
    audit_(actor,'PRIVACY_POLICY_SAVE','System','DiagnosisPrivacy',null,p); return orbitSystemAdminView(token);
  }
  if(action==='permissions.save'){
    const u=(s.Users||[]).find(x=>x.id===payload.userId); if(!u)throw new Error('구성원을 찾을 수 없습니다.');
    const all=new Set(ORBIT_PERMISSION_CATALOG.map(x=>x.id)); const allow=(payload.allow||[]).filter(x=>all.has(x)),deny=(payload.deny||[]).filter(x=>all.has(x)); const before={permissionOverrides:u.permissionOverrides||{}};
    u.permissionOverrides={allow:allow,deny:deny}; saveRecords_('Users',[u]); audit_(actor,'USER_PERMISSION_OVERRIDE','Users',u.id,before,{permissionOverrides:u.permissionOverrides}); return orbitSystemAdminView(token);
  }
  throw new Error('지원하지 않는 시스템 작업입니다.');
}

function ORBIT_upgrade_v110(){ return ORBIT_upgrade_v120(); }

/** ORBIT v1.2 non-destructive upgrade. Keeps existing Users/Orgs/passwords and business data. */
function ORBIT_upgrade_v120(){
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    orbitHistorySheet_('EmployeeHistory');orbitHistorySheet_('OrgHistory');orbitPrivacyPolicy_();orbitInvalidateCoreCache_();
    const s=orbitReadTables_(['Users','Orgs']);
    PropertiesService.getScriptProperties().setProperty('ORBIT_VERSION','1.2.0');
    return {ok:true,version:'1.2.0',users:(s.Users||[]).length,orgs:(s.Orgs||[]).length,checkedAt:new Date().toISOString()};
  }finally{lock.releaseLock();}
}

/** Read-only deployment health check. Safe to run repeatedly. */
function ORBIT_selfTest_v120(){
  const report={ok:true,version:'1.2.0',checks:[],at:new Date().toISOString()};
  function check(name,fn){try{const detail=fn();report.checks.push({name:name,ok:true,detail:detail===undefined?'OK':detail});}catch(e){report.ok=false;report.checks.push({name:name,ok:false,error:e&&e.message?e.message:String(e)});}}
  check('DB_SPREADSHEET_ID',()=>{const id=dbId_();return id.slice(0,8)+'…';});
  check('Core tables',()=>{const ss=SpreadsheetApp.openById(dbId_()),missing=DB_TABLES.filter(n=>!ss.getSheetByName(n));if(missing.length)throw new Error('누락 시트: '+missing.join(', '));return DB_TABLES.length+' tables';});
  check('People Master',()=>{const s=orbitReadTables_(['Users','Orgs']);if(!(s.Users||[]).length)throw new Error('Users가 비어 있습니다.');if(!(s.Orgs||[]).length)throw new Error('Orgs가 비어 있습니다.');return {users:s.Users.length,orgs:s.Orgs.length};});
  check('HR account',()=>{const s=orbitReadTables_(['Users','Orgs']),hrs=(s.Users||[]).filter(u=>u.active&&!u.locked&&orbitIsAdminUser_(u));if(!hrs.length)throw new Error('활성 HR Admin 계정이 없습니다.');return hrs.map(u=>u.email);});
  check('History sheets',()=>{orbitHistorySheet_('EmployeeHistory');orbitHistorySheet_('OrgHistory');return 'OK';});
  check('ATS storage',()=>{atsSheet_();const s=atsLoadState_();return s?'state available':'empty/new';});
  check('Big5 engine',()=>{orbitApplyBig5RuntimeConfig_();if(!ORBIT_BIG5||typeof ORBIT_BIG5.getSurveyDefinition!=='function')throw new Error('Big5 engine unavailable');return ORBIT_BIG5.getSurveyDefinition().questions.length+' questions';});
  check('Leadership engine',()=>{orbitApplyLeadershipRuntimeConfig_();if(!ORBIT_LEAD||typeof ORBIT_LEAD.getSurveyDefinition!=='function')throw new Error('Leadership engine unavailable');return ORBIT_LEAD.getSurveyDefinition().questions.length+' questions';});
  check('HTML templates',()=>{['Orbit_People','Orbit_Admin','ATS','Big5_Index','Big5_Admin','Leadership_Index','Leadership_Admin','Align_Performance','Align_HR','Align_Styles','Align_Scripts'].forEach(n=>HtmlService.createTemplateFromFile(n));return '11 templates';});
  Logger.log(JSON.stringify(report,null,2));
  return report;
}

/** One-click v1.2 post-update task: non-destructive upgrade + read-only health test. */
function ORBIT_finalize_v120(){
  const upgrade=ORBIT_upgrade_v120();
  const selfTest=ORBIT_selfTest_v120();
  const result={ok:!!selfTest.ok,version:'1.2.0',upgrade:upgrade,selfTest:selfTest};
  Logger.log(JSON.stringify(result,null,2));
  if(!selfTest.ok) throw new Error('ORBIT v1.2 Self Test에서 실패 항목이 있습니다. 실행 로그의 checks를 확인하세요.');
  return result;
}


/** v1.2.2 read-only login diagnostics. Does not expose or change passwords. */
function ORBIT_loginDiagnostics_v121(){
  const s=orbitReadTables_(['Users','Orgs']);
  const accounts=(s.Users||[]).map(u=>({
    id:u.id,email:String(u.email||''),name:String(u.name||''),positionRole:String(u.positionRole||''),
    systemRoles:u.systemRoles||[],active:u.active!==false,locked:!!u.locked,
    passwordReady:!!(u.passwordSalt&&u.passwordHash),isHR:orbitIsAdminUser_(u)
  })).sort((a,b)=>a.email.localeCompare(b.email));
  const findEmail=e=>accounts.find(a=>String(a.email).toLowerCase()===e)||null;
  const result={ok:true,version:'1.2.2',count:accounts.length,admin:findEmail('admin@orbit.local'),employeeDemo:findEmail('employee@orbit.local'),accounts:accounts};
  Logger.log(JSON.stringify(result,null,2));
  return result;
}


/** ORBIT v1.3 non-destructive integrated-workspace upgrade. */
function ORBIT_upgrade_v130(){
  const lock=LockService.getScriptLock();lock.waitLock(30000);
  try{
    orbitHistorySheet_('EmployeeHistory');
    orbitHistorySheet_('OrgHistory');
    orbitPrivacyPolicy_();
    orbitInvalidateCoreCache_();
    const s=orbitReadTables_(['Users','Orgs']);
    PropertiesService.getScriptProperties().setProperty('ORBIT_VERSION','1.3.0');
    return {ok:true,version:'1.3.0',users:(s.Users||[]).length,orgs:(s.Orgs||[]).length,checkedAt:new Date().toISOString()};
  }finally{lock.releaseLock();}
}

/** Read-only v1.3 deployment health check. Safe to run repeatedly. */
function ORBIT_selfTest_v130(){
  const report={ok:true,version:'1.3.0',checks:[],at:new Date().toISOString()};
  function check(name,fn){try{const detail=fn();report.checks.push({name:name,ok:true,detail:detail===undefined?'OK':detail});}catch(e){report.ok=false;report.checks.push({name:name,ok:false,error:e&&e.message?e.message:String(e)});}}
  check('Database',()=>{const id=dbId_();SpreadsheetApp.openById(id);return id.slice(0,8)+'…';});
  check('People Master',()=>{const s=orbitReadTables_(['Users','Orgs']);if(!(s.Users||[]).length)throw new Error('Users가 비어 있습니다.');if(!(s.Orgs||[]).length)throw new Error('Orgs가 비어 있습니다.');return {users:s.Users.length,orgs:s.Orgs.length};});
  check('Active HR account',()=>{const s=orbitReadTables_(['Users','Orgs']),hrs=(s.Users||[]).filter(u=>u.active!==false&&!u.locked&&orbitIsAdminUser_(u));if(!hrs.length)throw new Error('활성 HR Admin 계정이 없습니다.');return hrs.map(u=>u.email);});
  check('Core auth functions',()=>{
    const funcs={
      orbitAdminLogin:typeof orbitAdminLogin,
      orbitPeopleLogin:typeof orbitPeopleLogin,
      orbitSession:typeof orbitSession,
      orbitAdminBootstrap:typeof orbitAdminBootstrap,
      orbitPeopleBootstrap:typeof orbitPeopleBootstrap,
      orbitCreateModuleTicket:typeof orbitCreateModuleTicket,
      orbitConsumeModuleTicket:typeof orbitConsumeModuleTicket
    };
    Object.keys(funcs).forEach(n=>{if(funcs[n]!=='function')throw new Error('누락 함수: '+n);});
    return Object.keys(funcs).join(', ');
  });
  check('People Master history',()=>{orbitHistorySheet_('EmployeeHistory');orbitHistorySheet_('OrgHistory');return 'OK';});
  check('ATS engine',()=>{atsSheet_();const st=atsLoadState_();return {jobs:(st&&st.jobs||[]).length,candidates:(st&&st.candidates||[]).length};});
  check('Big5 engine',()=>{orbitApplyBig5RuntimeConfig_();if(!ORBIT_BIG5||typeof ORBIT_BIG5.getSurveyDefinition!=='function')throw new Error('Big5 engine unavailable');return ORBIT_BIG5.getSurveyDefinition().questions.length+' questions';});
  check('Leadership engine',()=>{orbitApplyLeadershipRuntimeConfig_();if(!ORBIT_LEAD||typeof ORBIT_LEAD.getSurveyDefinition!=='function')throw new Error('Leadership engine unavailable');return ORBIT_LEAD.getSurveyDefinition().questions.length+' questions';});
  check('Performance engine',()=>{if(typeof loadState_!=='function'||typeof api!=='function')throw new Error('Align engine unavailable');return 'OK';});
  check('Integrated templates',()=>{['Orbit_People','Orbit_Admin','Orbit_V13_Chrome','ATS','Big5_Index','Big5_Admin','Leadership_Index','Leadership_Admin','Align_Performance','Align_HR','Align_Styles','Align_Scripts'].forEach(n=>HtmlService.createTemplateFromFile(n));return '12 templates';});
  check('Router render smoke',()=>{
    const routes=['people','admin','ats','big5','big5-admin','leadership','leadership-admin','performance','performance-admin'];
    const rendered=[];
    routes.forEach(app=>{
      const out=doGet({parameter:{app:app}});
      const html=out&&typeof out.getContent==='function'?out.getContent():'';
      if(!html||html.length<200)throw new Error('라우트 렌더 실패: '+app);
      rendered.push(app+':'+html.length);
    });
    return rendered;
  });
  Logger.log(JSON.stringify(report,null,2));
  return report;
}

/** One-click v1.3 post-update task. Does not seed demo users or reset passwords. */
function ORBIT_finalize_v130(){
  const upgrade=ORBIT_upgrade_v130();
  const selfTest=ORBIT_selfTest_v130();
  const result={ok:!!selfTest.ok,version:'1.3.0',upgrade:upgrade,selfTest:selfTest};
  Logger.log(JSON.stringify(result,null,2));
  if(!selfTest.ok)throw new Error('ORBIT v1.3 Self Test에서 실패 항목이 있습니다. 실행 로그의 checks를 확인하세요.');
  return result;
}

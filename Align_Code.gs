function align_doGet_(e){
  const app = String((e&&e.parameter&&e.parameter.app)||'performance').toLowerCase()==='hr' ? 'hr' : 'performance';
  const file = app==='hr' ? 'Align_HR' : 'Align_Performance';
  const tpl = HtmlService.createTemplateFromFile(file); tpl.appMode = app;
  return tpl.evaluate().setTitle(app==='hr'?'Align · HR Control Center':'Align · Performance Portal').addMetaTag('viewport','width=device-width,initial-scale=1,viewport-fit=cover');
}
function align_legacy_include_(name){ if(!['Styles','Scripts'].includes(name)) throw new Error('Invalid template'); return HtmlService.createHtmlOutputFromFile(name).getContent(); }

function authLogin(email,password){ return login_(email,password); }
function authLogout(token){ return logout_(token); }
function authChangePassword(token,newPassword){ return changePassword_(token,newPassword); }

function api(token,action,payload){
  payload=payload||{};
  // Read-only bootstrap must not wait for the global write lock.
  if(action==='bootstrap'){
    const appMode=payload.appMode||'performance';
    const state=loadTables_(viewTables_(appMode)), actor=sessionUser_(token,state);
    return buildView_(state,actor,appMode);
  }

  const lock=LockService.getScriptLock(); lock.waitLock(30000);
  try{
    const state=loadState_(), actor=sessionUser_(token,state);
    if(actor.mustChangePassword) throw new Error('최초 로그인 비밀번호를 먼저 변경하세요.');
    ORBIT_ISSUED_TEMP_PASSWORD='';
    mutate_(state,actor,action,payload);
    const appMode=payload.appMode||'performance';
    const view=buildView_(loadTables_(viewTables_(appMode)),actor,appMode);
    if(ORBIT_ISSUED_TEMP_PASSWORD) view.issuedTempPassword=ORBIT_ISSUED_TEMP_PASSWORD;
    return view;
  } finally { lock.releaseLock(); }
}

function mutate_(state,actor,action,p){
  const now=new Date().toISOString(), id=(prefix)=>prefix+'-'+Utilities.getUuid();
  if(action==='kpi.save'){
    const year=Number(p.year), existing=p.id?find_(state.KPIPlans,p.id,'KPI'):null;
    if(existing) assert_(existing.employeeId===actor.id,'본인 KPI만 수정할 수 있습니다.');
    if(existing) assert_(existing.status!=='SUBMITTED','승인 대기 중인 KPI는 수정할 수 없습니다.');
    const rec=existing||{id:id('KPI'),employeeId:actor.id,year,status:'DRAFT'}; const before=existing?JSON.parse(JSON.stringify(existing)):null;
    if(existing && existing.status==='APPROVED') rec.status='CHANGES';
    rec.title=txt_(p.title,'KPI 제목',200); rec.description=String(p.description||''); rec.measure=txt_(p.measure,'측정기준',100); rec.target=txt_(p.target,'목표값',100); rec.weight=num_(p.weight,1,70,'배점'); rec.updatedAt=now;
    saveRecords_('KPIPlans',[rec]); audit_(actor,'KPI_SAVE','KPIPlans',rec.id,before,rec); return;
  }
  if(action==='kpi.delete'){
    const rec=find_(state.KPIPlans,p.id,'KPI'); assert_(rec.employeeId===actor.id,'본인 KPI만 삭제할 수 있습니다.'); assert_(['DRAFT','CHANGES'].includes(rec.status),'승인되었거나 승인 대기 중인 KPI는 삭제할 수 없습니다.');
    const linked=state.KPIAssessments.some(a=>a.kpiId===rec.id); assert_(!linked,'평가이력이 있는 KPI는 삭제할 수 없습니다.'); deleteRecord_('KPIPlans',rec.id); audit_(actor,'KPI_DELETE','KPIPlans',rec.id,rec,null); return;
  }
  if(action==='kpi.submit'){
    const rec=find_(state.KPIPlans,p.id,'KPI'); assert_(rec.employeeId===actor.id,'본인 KPI만 제출할 수 있습니다.');
    assert_(kpiTotalWeight_(state,rec.year,actor.id)===70,'KPI 총 배점은 반드시 70점이어야 합니다.');
    const before=JSON.parse(JSON.stringify(rec)); rec.status='SUBMITTED'; rec.updatedAt=now; saveRecords_('KPIPlans',[rec]); audit_(actor,'KPI_SUBMIT','KPIPlans',rec.id,before,rec); return;
  }
  if(action==='kpi.decide'){
    const rec=find_(state.KPIPlans,p.id,'KPI'), emp=find_(state.Users,rec.employeeId,'직원'); assert_(emp.managerId===actor.id,'직속 상급자만 승인할 수 있습니다.');
    const before=JSON.parse(JSON.stringify(rec)); rec.status=p.approved?'APPROVED':'CHANGES'; rec.approvalNote=txt_(p.note,'검토의견',1000); rec.updatedAt=now; saveRecords_('KPIPlans',[rec]); audit_(actor,'KPI_DECIDE','KPIPlans',rec.id,before,rec); return;
  }
  if(action==='achievement.save'){
    const rec=p.id?find_(state.Achievements,p.id,'성과기록'):{id:id('ACH'),employeeId:actor.id,year:Number(p.year)}; assert_(rec.employeeId===actor.id,'본인 성과기록만 수정할 수 있습니다.');
    const before=p.id?JSON.parse(JSON.stringify(rec)):null; rec.date=txt_(p.date,'날짜',10); rec.title=txt_(p.title,'제목',150); rec.detail=txt_(p.detail,'성과내용',3000); rec.kpiId=p.kpiId||''; if(rec.kpiId){const linked=find_(state.KPIPlans,rec.kpiId,'관련 KPI'); assert_(linked.employeeId===actor.id,'본인 KPI만 성과기록에 연결할 수 있습니다.');} rec.updatedAt=now; saveRecords_('Achievements',[rec]); audit_(actor,'ACHIEVEMENT_SAVE','Achievements',rec.id,before,rec); return;
  }
  if(action==='achievement.delete'){
    const rec=find_(state.Achievements,p.id,'성과기록'); assert_(rec.employeeId===actor.id,'본인 성과기록만 삭제할 수 있습니다.');
    deleteRecord_('Achievements',rec.id); audit_(actor,'ACHIEVEMENT_DELETE','Achievements',rec.id,rec,null); return;
  }
  if(action==='assessment.self'){
    const cycle=find_(state.Cycles,p.cycleId,'평가주기'); assert_(['SELF_REVIEW','MANAGER_REVIEW'].includes(cycle.stage),'자기평가 기간이 아닙니다.');
    const kpi=find_(state.KPIPlans,p.kpiId,'KPI'); assert_(kpi.employeeId===actor.id,'본인 KPI만 평가할 수 있습니다.');
    let rec=state.KPIAssessments.find(a=>a.cycleId===cycle.id&&a.kpiId===kpi.id) || {id:id('KA'),cycleId:cycle.id,kpiId:kpi.id,employeeId:actor.id}; const before=JSON.parse(JSON.stringify(rec));
    rec.selfScore=num_(p.selfScore,0,kpi.weight,'자기평가'); rec.selfComment=txt_(p.selfComment,'자기평가 의견',3000); rec.achievement=String(p.achievement||''); rec.updatedAt=now; saveRecords_('KPIAssessments',[rec]); audit_(actor,'SELF_SCORE','KPIAssessments',rec.id,before,rec); return;
  }
  if(action==='review.manager'){
    const cycle=find_(state.Cycles,p.cycleId,'평가주기'), emp=find_(state.Users,p.employeeId,'직원'); assert_(emp.managerId===actor.id,'직속 상급자만 평가할 수 있습니다.'); assert_(cycle.stage==='MANAGER_REVIEW','상급자 평가기간이 아닙니다.');
    const plans=state.KPIPlans.filter(k=>k.year===cycle.year&&k.employeeId===emp.id&&k.status==='APPROVED'); assert_(plans.length>0,'승인된 KPI가 없습니다.');
    const changed=[]; plans.forEach(k=>{
      let a=state.KPIAssessments.find(x=>x.cycleId===cycle.id&&x.kpiId===k.id) || {id:id('KA'),cycleId:cycle.id,kpiId:k.id,employeeId:emp.id};
      assert_(Number.isFinite(Number(a.selfScore)),'직원 자기평가가 완료되지 않았습니다: '+k.title); const before=JSON.parse(JSON.stringify(a));
      a.managerScore=num_((p.kpiScores||{})[k.id],0,k.weight,'상급자 KPI 점수'); a.managerComment=txt_((p.kpiComments||{})[k.id]||'확인','상급자 KPI 의견',2000); a.blendedScore=calcBlendedKPI_(a.selfScore,a.managerScore); a.updatedAt=now; saveRecords_('KPIAssessments',[a]); changed.push(a); audit_(actor,'MANAGER_KPI_SCORE','KPIAssessments',a.id,before,a);
    });
    const template=find_(state.CompetencyTemplates,p.templateId,'역량평가표'); assert_(template.positionRole===emp.positionRole,'직책에 맞는 역량평가표를 선택하세요.'); const competency=calcCompetency_(template,p.competencyScores||{}); const overall=num_(p.overallScore,0,30,'종합 업무평가'); const business=calcBusiness_(changed,overall); const raw=calcRaw_(business,competency);
    let r=state.Reviews.find(x=>x.cycleId===cycle.id&&x.employeeId===emp.id) || {id:id('REV'),cycleId:cycle.id,employeeId:emp.id,reviewerId:actor.id}; const beforeR=JSON.parse(JSON.stringify(r));
    Object.assign(r,{overallScore:overall,overallComment:txt_(p.overallComment,'종합평가 의견',4000),templateId:template.id,competencyScores:p.competencyScores||{},competencyScore:competency,businessScore:business,rawScore:raw,feedback:txt_(p.feedback,'직원 공개 피드백',4000),orgSnapshot:snapshotOrg_(state,emp),divisionIdSnapshot:divisionOf_(state,emp)?.id||'',reviewerSnapshot:{id:actor.id,name:actor.name,grade:actor.grade||'',positionRole:actor.positionRole},status:'SUBMITTED',updatedAt:now}); saveRecords_('Reviews',[r]); audit_(actor,'MANAGER_REVIEW','Reviews',r.id,beforeR,r); return;
  }
  if(action==='org.save'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); let rec=p.id?find_(state.Orgs,p.id,'조직'):{id:id('ORG'),active:true}; const before=p.id?JSON.parse(JSON.stringify(rec)):null;
    rec.name=txt_(p.name,'조직명',100); rec.type=['COMPANY','DIVISION','TEAM'].includes(p.type)?p.type:rec.type; rec.parentId=p.parentId||''; rec.leaderUserId=rec.leaderUserId||p.leaderUserId||'';
    if(rec.type==='COMPANY'){ rec.parentId=''; assert_(!state.Orgs.some(o=>o.id!==rec.id&&o.active!==false&&o.type==='COMPANY'),'회사는 하나만 운영할 수 있습니다.'); }
    if(rec.type==='DIVISION'){ const parent=find_(state.Orgs,rec.parentId,'상위 회사'); assert_(parent.type==='COMPANY','본부는 회사 아래에 생성해야 합니다.'); }
    if(rec.type==='TEAM'){ const parent=find_(state.Orgs,rec.parentId,'상위 본부'); assert_(parent.type==='DIVISION','팀은 본부 아래에 생성해야 합니다.'); }
    validateOrgTree_(state,Object.assign({},rec)); saveRecords_('Orgs',[rec]); audit_(actor,'ORG_SAVE','Orgs',rec.id,before,rec); return;
  }
  if(action==='org.move'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Orgs,p.id,'조직'); const before=JSON.parse(JSON.stringify(rec));
    assert_(rec.type!=='COMPANY','회사는 다른 조직 아래로 이동할 수 없습니다.'); const parent=find_(state.Orgs,txt_(p.parentId,'상위조직',100),'상위조직');
    if(rec.type==='TEAM') assert_(parent.type==='DIVISION','팀은 본부 아래로만 이동할 수 있습니다.');
    if(rec.type==='DIVISION') assert_(parent.type==='COMPANY','본부는 회사 아래로만 이동할 수 있습니다.');
    rec.parentId=parent.id; validateOrgTree_(state,rec); saveRecords_('Orgs',[rec]);
    if(rec.type==='TEAM'&&rec.leaderUserId){ const leader=state.Users.find(u=>u.id===rec.leaderUserId); const divLeader=state.Users.find(u=>u.id===parent.leaderUserId&&u.active); if(leader){leader.managerId=divLeader?divLeader.id:''; saveRecords_('Users',[leader]);} }
    audit_(actor,'ORG_MOVE','Orgs',rec.id,before,rec); return;
  }
  if(action==='org.deactivate'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Orgs,p.id,'조직');
    assert_(!state.Users.some(u=>u.active&&u.orgId===rec.id),'재직 구성원이 있는 조직은 비활성화할 수 없습니다.');
    assert_(!state.Orgs.some(o=>o.active!==false&&o.parentId===rec.id),'하위 조직이 있는 조직은 비활성화할 수 없습니다.');
    const before=JSON.parse(JSON.stringify(rec)); rec.active=false; saveRecords_('Orgs',[rec]); audit_(actor,'ORG_DEACTIVATE','Orgs',rec.id,before,rec); return;
  }
  if(action==='user.save'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); let rec=p.id?find_(state.Users,p.id,'직원'):{id:id('USR'),active:true,locked:false,evaluationEligible:true,systemRoles:[]}; const before=p.id?JSON.parse(JSON.stringify(rec)):null;
    rec.employeeNo=txt_(p.employeeNo,'사번',50); rec.name=txt_(p.name,'이름',80); rec.email=normalizeEmail_(p.email); assert_(/^[^@]+@[^@]+\.[^@]+$/.test(rec.email),'회사 이메일을 확인하세요.'); rec.hireDate=p.hireDate||rec.hireDate||now.slice(0,10); rec.grade=txt_(p.grade,'직급',50); rec.title=String(p.title||''); rec.orgId=txt_(p.orgId,'소속조직',100); rec.positionRole=POSITION_ROLES.includes(p.positionRole)?p.positionRole:'EMPLOYEE'; const adminRoles=['HR','HR_ADMIN','SYSTEM_ADMIN']; if(p.systemRole!==undefined){const sr=String(p.systemRole||'');rec.systemRoles=(rec.systemRoles||[]).filter(r=>adminRoles.indexOf(r)<0);if(adminRoles.indexOf(sr)>=0)rec.systemRoles.push(sr);}else if(p.isHR!==undefined){rec.systemRoles=p.isHR?['HR_ADMIN']:(rec.systemRoles||[]).filter(r=>adminRoles.indexOf(r)<0);} rec.managerId=p.managerId||''; if(p.evaluationEligible!==undefined) rec.evaluationEligible=p.evaluationEligible!==false; if(p.active!==undefined) rec.active=p.active!==false; const targetOrg=find_(state.Orgs,rec.orgId,'소속조직'); if(rec.positionRole==='MANAGER') assert_(targetOrg.type==='TEAM','팀장은 팀 조직에 배치해야 합니다.'); if(rec.positionRole==='DIVISION_HEAD') assert_(targetOrg.type==='DIVISION','본부장은 본부 조직에 배치해야 합니다.'); if(rec.positionRole==='CEO') assert_(targetOrg.type==='COMPANY','대표는 회사 조직에 배치해야 합니다.');
    if(!p.id){ setPassword_(rec,tempPassword_(),true); rec.createdAt=now; }
    saveRecords_('Users',[rec]);
    // 조직 책임자 지정: 회사=대표, 본부=본부장, 팀=팀장
    state.Orgs.filter(o=>o.leaderUserId===rec.id).forEach(o=>{o.leaderUserId='';saveRecords_('Orgs',[o]);});
    const assignedOrg=state.Orgs.find(o=>o.id===rec.orgId);
    if(assignedOrg && ((rec.positionRole==='MANAGER'&&assignedOrg.type==='TEAM')||(rec.positionRole==='DIVISION_HEAD'&&assignedOrg.type==='DIVISION')||(rec.positionRole==='CEO'&&assignedOrg.type==='COMPANY'))){assignedOrg.leaderUserId=rec.id;saveRecords_('Orgs',[assignedOrg]); if(rec.positionRole==='MANAGER'){state.Users.filter(u=>u.active&&u.orgId===assignedOrg.id&&u.positionRole==='EMPLOYEE'&&u.id!==rec.id).forEach(u=>{u.managerId=rec.id;saveRecords_('Users',[u]);});} if(rec.positionRole==='DIVISION_HEAD'){const teamIds=new Set(state.Orgs.filter(o=>o.active!==false&&o.parentId===assignedOrg.id&&o.type==='TEAM').map(o=>o.id));state.Users.filter(u=>u.active&&u.positionRole==='MANAGER'&&teamIds.has(u.orgId)).forEach(u=>{u.managerId=rec.id;saveRecords_('Users',[u]);});} if(rec.positionRole==='CEO'){state.Users.filter(u=>u.active&&u.positionRole==='DIVISION_HEAD'&&u.id!==rec.id).forEach(u=>{u.managerId=rec.id;saveRecords_('Users',[u]);});}}
    audit_(actor,'USER_SAVE','Users',rec.id,before,publicUser_(rec)); return;
  }
  if(action==='user.move'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Users,p.id,'직원'), before=JSON.parse(JSON.stringify(rec)); const target=find_(state.Orgs,txt_(p.orgId,'이동 조직',100),'이동 조직');
    state.Orgs.filter(o=>o.leaderUserId===rec.id).forEach(o=>{o.leaderUserId='';saveRecords_('Orgs',[o]);});
    rec.orgId=target.id;
    if(p.managerId!==undefined) rec.managerId=p.managerId||'';
    else if(rec.positionRole==='EMPLOYEE'&&target.type==='TEAM') rec.managerId=target.leaderUserId||'';
    else if(rec.positionRole==='MANAGER'&&target.type==='TEAM'){ const div=state.Orgs.find(o=>o.id===target.parentId); rec.managerId=div?.leaderUserId||''; target.leaderUserId=rec.id; saveRecords_('Orgs',[target]); }
    else if(rec.positionRole==='DIVISION_HEAD'&&target.type==='DIVISION'){ const company=state.Orgs.find(o=>o.id===target.parentId); rec.managerId=company?.leaderUserId||''; target.leaderUserId=rec.id; saveRecords_('Orgs',[target]); }
    else if(rec.positionRole==='CEO'&&target.type==='COMPANY'){ rec.managerId=''; target.leaderUserId=rec.id; saveRecords_('Orgs',[target]); }
    saveRecords_('Users',[rec]); audit_(actor,'USER_MOVE','Users',rec.id,before,publicUser_(rec)); return;
  }
  if(action==='user.lock'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Users,p.id,'직원'), before={id:rec.id,locked:!!rec.locked}; assert_(rec.id!==actor.id || !p.locked,'현재 로그인한 HR 계정은 스스로 잠글 수 없습니다.'); rec.locked=!!p.locked; saveRecords_('Users',[rec]); audit_(actor,rec.locked?'USER_LOCK':'USER_UNLOCK','Users',rec.id,before,{id:rec.id,locked:rec.locked}); return;
  }
  if(action==='user.resetPassword'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Users,p.id,'직원'), before={id:rec.id,mustChangePassword:rec.mustChangePassword}; setPassword_(rec,tempPassword_(),true); saveRecords_('Users',[rec]); audit_(actor,'PASSWORD_RESET','Users',rec.id,before,{id:rec.id,mustChangePassword:true}); return;
  }
  if(action==='user.deactivate'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Users,p.id,'직원'), before=JSON.parse(JSON.stringify(rec)); assert_(rec.id!==actor.id,'현재 로그인한 HR 계정은 스스로 퇴사처리할 수 없습니다.');
    state.Orgs.filter(o=>o.leaderUserId===rec.id).forEach(o=>{o.leaderUserId='';saveRecords_('Orgs',[o]);}); state.Users.filter(u=>u.active&&u.managerId===rec.id).forEach(u=>{u.managerId='';saveRecords_('Users',[u]);});
    rec.active=false; rec.evaluationEligible=false; rec.leftAt=p.leftAt||now.slice(0,10); rec.terminationReason=String(p.reason||''); saveRecords_('Users',[rec]); audit_(actor,'USER_DEACTIVATE','Users',rec.id,before,publicUser_(rec)); return;
  }
  if(action==='user.activate'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Users,p.id,'직원'), before=JSON.parse(JSON.stringify(rec)); rec.active=true; rec.locked=false; rec.leftAt=''; rec.terminationReason=''; if(p.evaluationEligible!==undefined) rec.evaluationEligible=p.evaluationEligible!==false; saveRecords_('Users',[rec]); audit_(actor,'USER_ACTIVATE','Users',rec.id,before,publicUser_(rec)); return;
  }
  if(action==='user.rehire'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Users,p.id,'직원'), before=JSON.parse(JSON.stringify(rec)); assert_(!rec.active,'재직 중인 임직원은 재입사 처리할 수 없습니다.');
    const target=find_(state.Orgs,txt_(p.orgId,'소속조직',100),'소속조직'); const role=POSITION_ROLES.includes(p.positionRole)?p.positionRole:rec.positionRole;
    if(role==='MANAGER') assert_(target.type==='TEAM','팀장은 팀 조직에 배치해야 합니다.'); if(role==='DIVISION_HEAD') assert_(target.type==='DIVISION','본부장은 본부 조직에 배치해야 합니다.'); if(role==='CEO') assert_(target.type==='COMPANY','대표는 회사 조직에 배치해야 합니다.');
    state.Orgs.filter(o=>o.leaderUserId===rec.id).forEach(o=>{o.leaderUserId='';saveRecords_('Orgs',[o]);});
    rec.active=true; rec.locked=false; rec.evaluationEligible=p.evaluationEligible!==false; rec.orgId=target.id; rec.grade=txt_(p.grade||rec.grade,'직급',50); rec.title=String(p.title||''); rec.positionRole=role; let managerId=p.managerId||''; if(!managerId&&role==='EMPLOYEE'&&target.type==='TEAM') managerId=target.leaderUserId||''; if(!managerId&&role==='MANAGER'&&target.type==='TEAM') managerId=state.Orgs.find(o=>o.id===target.parentId)?.leaderUserId||''; if(!managerId&&role==='DIVISION_HEAD'&&target.type==='DIVISION') managerId=state.Orgs.find(o=>o.id===target.parentId)?.leaderUserId||''; if(role==='CEO') managerId=''; rec.managerId=managerId; rec.leftAt=''; rec.terminationReason=''; rec.lastRehireAt=p.rehireDate||now.slice(0,10);
    if(p.resetPassword!==false) setPassword_(rec,tempPassword_(),true);
    if((role==='MANAGER'&&target.type==='TEAM')||(role==='DIVISION_HEAD'&&target.type==='DIVISION')||(role==='CEO'&&target.type==='COMPANY')){target.leaderUserId=rec.id;saveRecords_('Orgs',[target]); if(role==='MANAGER'){state.Users.filter(u=>u.active&&u.orgId===target.id&&u.positionRole==='EMPLOYEE'&&u.id!==rec.id).forEach(u=>{u.managerId=rec.id;saveRecords_('Users',[u]);});} if(role==='DIVISION_HEAD'){const teamIds=new Set(state.Orgs.filter(o=>o.active!==false&&o.parentId===target.id&&o.type==='TEAM').map(o=>o.id));state.Users.filter(u=>u.active&&u.positionRole==='MANAGER'&&teamIds.has(u.orgId)).forEach(u=>{u.managerId=rec.id;saveRecords_('Users',[u]);});} if(role==='CEO'){state.Users.filter(u=>u.active&&u.positionRole==='DIVISION_HEAD'&&u.id!==rec.id).forEach(u=>{u.managerId=rec.id;saveRecords_('Users',[u]);});}}
    saveRecords_('Users',[rec]); audit_(actor,'USER_REHIRE','Users',rec.id,before,publicUser_(rec)); return;
  }
  if(action==='user.delete'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.Users,p.id,'직원');
    const linked = ['KPIPlans','Achievements','KPIAssessments','Reviews','HRAdjustments','FinalResults','Compensation'].some(t=>state[t].some(x=>x.employeeId===rec.id));
    assert_(!linked,'평가·성과·보상 이력이 있는 계정은 삭제할 수 없습니다. 퇴사/비활성 처리하세요.');
    state.Orgs.filter(o=>o.leaderUserId===rec.id).forEach(o=>{o.leaderUserId='';saveRecords_('Orgs',[o]);});
    deleteRecord_('Users',rec.id); audit_(actor,'USER_DELETE','Users',rec.id,publicUser_(rec),null); return;
  }
  if(action==='cycle.save'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); let rec=p.id?find_(state.Cycles,p.id,'주기'):{id:id('CYC'),stage:'PLANNING'}; const before=p.id?JSON.parse(JSON.stringify(rec)):null;
    rec.name=txt_(p.name,'주기명',100); rec.year=Number(p.year); rec.type=CYCLE_TYPES.includes(p.type)?p.type:'ANNUAL'; rec.start=txt_(p.start,'시작일',10); rec.end=txt_(p.end,'종료일',10); rec.stage=CYCLE_STAGES.includes(p.stage)?p.stage:rec.stage; saveRecords_('Cycles',[rec]); audit_(actor,'CYCLE_SAVE','Cycles',rec.id,before,rec); return;
  }
  if(action==='template.save'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); let rec=p.id?find_(state.CompetencyTemplates,p.id,'역량표'):{id:id('TPL'),active:true}; const before=p.id?JSON.parse(JSON.stringify(rec)):null;
    rec.name=txt_(p.name,'역량표 이름',100); rec.positionRole=POSITION_ROLES.includes(p.positionRole)?p.positionRole:'EMPLOYEE'; rec.items=(p.items||[]).map(x=>({id:x.id||id('CI'),name:txt_(x.name,'역량항목',100),description:String(x.description||''),maxScore:num_(x.maxScore,1,100,'배점')})); assert_(rec.items.reduce((s,x)=>s+x.maxScore,0)===100,'역량평가 배점 합은 100점이어야 합니다.'); saveRecords_('CompetencyTemplates',[rec]); audit_(actor,'TEMPLATE_SAVE','CompetencyTemplates',rec.id,before,rec); return;
  }
  if(action==='hr.adjust'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const cycle=find_(state.Cycles,p.cycleId,'평가주기'); assert_(cycle.type==='ANNUAL','HR 가감점은 연간 최종평가에만 적용합니다.');
    const rec={id:id('ADJ'),cycleId:cycle.id,employeeId:p.employeeId,type:txt_(p.type,'조정유형',100),score:num_(p.score,-30,30,'가감점'),reason:txt_(p.reason,'조정사유',2000),evidence:String(p.evidence||''),createdBy:actor.id,createdAt:now}; saveRecords_('HRAdjustments',[rec]); audit_(actor,'HR_ADJUSTMENT','HRAdjustments',rec.id,null,rec); return;
  }
  if(action==='hr.adjust.delete'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.HRAdjustments,p.id,'HR 가감점'); const before=JSON.parse(JSON.stringify(rec)); deleteRecord_('HRAdjustments',rec.id); audit_(actor,'HR_ADJUSTMENT_DELETE','HRAdjustments',rec.id,before,null); return;
  }
  if(action==='ratingRules.save'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const cycle=find_(state.Cycles,p.cycleId,'평가주기'); assert_(cycle.type==='ANNUAL','연간평가에만 등급기준을 설정합니다.'); assert_(cycle.stage!=='FINALIZED','확정된 평가의 등급기준은 변경할 수 없습니다.');
    state.RatingRules.filter(r=>r.cycleId===cycle.id).forEach(r=>deleteRecord_('RatingRules',r.id));
    const rows=(p.rules||[]).map(r=>({id:id('RR'),cycleId:cycle.id,grade:txt_(r.grade,'등급',10),startRank:num_(r.startRank,1,99999,'시작순위'),endRank:r.endRank==null?null:num_(r.endRank,1,99999,'종료순위'),defaultRaisePct:num_(r.defaultRaisePct,0,100,'기본인상률'),createdAt:now})); rows.forEach(r=>assert_(r.endRank==null||r.endRank>=r.startRank,'등급 순위범위를 확인하세요.')); assert_(rows.length>0&&rows[0].startRank===1,'첫 등급은 1위에서 시작해야 합니다.'); for(let i=1;i<rows.length;i++){assert_(rows[i-1].endRank!=null,'마지막 등급을 제외한 종료 순위를 입력하세요.');assert_(rows[i].startRank===rows[i-1].endRank+1,'다음 등급의 시작순위는 이전 등급 종료순위 + 1이어야 합니다.');} saveRecords_('RatingRules',rows); audit_(actor,'RATING_RULES','RatingRules',cycle.id,null,rows); return;
  }
  if(action==='annual.recalculate'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const cycle=find_(state.Cycles,p.cycleId,'평가주기'); assert_(cycle.stage!=='FINALIZED','확정된 평가는 재계산할 수 없습니다.'); const rows=recalcAnnual_(state,cycle);
    const old=state.FinalResults.filter(f=>f.cycleId===cycle.id), oldByEmployee={}; old.forEach(f=>oldByEmployee[f.employeeId]=f);
    const saved=rows.map(x=>{ const prev=oldByEmployee[x.user.id], finalScore=Number(x.finalScore.toFixed(4)), samePublished=!!(prev&&prev.published&&prev.grade===x.grade&&Number(prev.finalScore)===finalScore); return {id:prev?prev.id:id('FINAL'),cycleId:cycle.id,employeeId:x.user.id,rawScore:x.raw,divisionId:x.divisionId,divisionMean:Number(x.divisionMean.toFixed(4)),divisionSd:Number(x.divisionSd.toFixed(4)),zScore:Number(x.zScore.toFixed(6)),standardizedScore:Number(x.standardizedScore.toFixed(4)),hrAdjustment:Number(x.adjustment.toFixed(4)),finalScore,rank:x.rank,grade:x.grade,defaultRaisePct:x.defaultRaisePct,orgSnapshot:x.review.orgSnapshot||snapshotOrg_(state,x.user),feedback:x.review.feedback,published:samePublished,publishedAt:samePublished?prev.publishedAt:'',calculatedAt:now}; });
    const keep=new Set(saved.map(x=>x.id)); old.filter(f=>!keep.has(f.id)).forEach(f=>deleteRecord_('FinalResults',f.id)); saveRecords_('FinalResults',saved); audit_(actor,'ANNUAL_RECALCULATE','FinalResults',cycle.id,old,saved); return;
  }
  if(action==='result.publish'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const rec=find_(state.FinalResults,p.id,'최종결과'), before=JSON.parse(JSON.stringify(rec)); rec.published=true; rec.publishedAt=now; saveRecords_('FinalResults',[rec]); audit_(actor,'RESULT_PUBLISH','FinalResults',rec.id,before,rec); return;
  }
  if(action==='compensation.save'){
    assert_(isHR_(actor),'HR 권한이 필요합니다.'); const final=find_(state.FinalResults,p.finalResultId,'최종결과'); let rec=state.Compensation.find(c=>c.finalResultId===final.id)||{id:id('COMP'),cycleId:final.cycleId,employeeId:final.employeeId,finalResultId:final.id}; const before=JSON.parse(JSON.stringify(rec));
    rec.currentSalary=num_(p.currentSalary,0,1e10,'현재연봉'); rec.defaultRaisePct=Number(final.defaultRaisePct||0); rec.finalRaisePct=num_(p.finalRaisePct,0,100,'최종인상률'); rec.newSalary=Math.round(rec.currentSalary*(1+rec.finalRaisePct/100)); rec.comment=String(p.comment||''); rec.updatedAt=now; saveRecords_('Compensation',[rec]); audit_(actor,'COMPENSATION_SAVE','Compensation',rec.id,before,rec); return;
  }
  throw new Error('지원하지 않는 작업입니다: '+action);
}

function viewTables_(appMode){
  if(appMode==='hr') return DB_TABLES;
  return ['Users','Orgs','Cycles','KPIPlans','Achievements','KPIAssessments','Reviews','CompetencyTemplates','FinalResults'];
}
function buildView_(state,actor,appMode){
  const safeUsers=state.Users.filter(u=>u.active).map(publicUser_), allSafeUsers=state.Users.map(publicUser_), orgs=state.Orgs.filter(o=>o.active!==false), cycles=state.Cycles.slice().sort((a,b)=>b.year-a.year||a.type.localeCompare(b.type));
  const ownPlans=state.KPIPlans.filter(k=>k.employeeId===actor.id), ownAchievements=state.Achievements.filter(a=>a.employeeId===actor.id), ownAssess=state.KPIAssessments.filter(a=>a.employeeId===actor.id), ownReviews=state.Reviews.filter(r=>r.employeeId===actor.id);

  // 평가 작성권한은 직속 상급자 1인에게만 주고,
  // 조회권한은 조직 계층을 따라 모든 하위 구성원까지 확장한다.
  const directReports=state.Users.filter(u=>u.active&&u.managerId===actor.id).map(publicUser_);
  const scopeIds=subordinateIds_(state,actor.id);
  const scopeIdSet=new Set(scopeIds);
  const scopeUsers=state.Users.filter(u=>u.active&&scopeIdSet.has(u.id)).map(publicUser_);

  const reviewPlans=state.KPIPlans.filter(k=>directReports.some(d=>d.id===k.employeeId));
  const reviewAssess=state.KPIAssessments.filter(a=>directReports.some(d=>d.id===a.employeeId));
  const directReportReviews=state.Reviews.filter(r=>directReports.some(d=>d.id===r.employeeId));

  // 상위 직속상관이 조회하는 하위조직 평가 데이터. HR 최종산정 민감정보는 넣지 않는다.
  const scopePlans=state.KPIPlans.filter(k=>scopeIdSet.has(k.employeeId));
  const scopeAchievements=state.Achievements.filter(a=>scopeIdSet.has(a.employeeId));
  const scopeAssess=state.KPIAssessments.filter(a=>scopeIdSet.has(a.employeeId));
  const scopeReviews=state.Reviews.filter(r=>scopeIdSet.has(r.employeeId));
  const scopePublished=state.FinalResults.filter(f=>f.published&&scopeIdSet.has(f.employeeId)).map(f=>({id:f.id,employeeId:f.employeeId,cycleId:f.cycleId,grade:f.grade,feedback:f.feedback,orgSnapshot:f.orgSnapshot,publishedAt:f.publishedAt}));

  const published=state.FinalResults.filter(f=>f.employeeId===actor.id&&f.published).map(f=>({id:f.id,cycleId:f.cycleId,grade:f.grade,feedback:f.feedback,orgSnapshot:f.orgSnapshot,publishedAt:f.publishedAt}));
  const teamPublished=state.FinalResults.filter(f=>f.published&&directReports.some(d=>d.id===f.employeeId)).map(f=>({id:f.id,employeeId:f.employeeId,cycleId:f.cycleId,grade:f.grade,publishedAt:f.publishedAt}));
  const company=orgs.find(o=>o.type==='COMPANY');
  const view={
    appMode,user:publicUser_(actor),mustChangePassword:!!actor.mustChangePassword,orgs,cycles,
    brand:{name:'Align',tagline:'KPI 성과관리 OS',companyName:company?.name||'회사'},
    competencyTemplates:state.CompetencyTemplates.filter(t=>t.active!==false),
    performance:{ownPlans,ownAchievements,ownAssess,ownReviews,directReports,reviewPlans,reviewAssess,directReportReviews,published,teamPublished,scopeUsers,scopePlans,scopeAchievements,scopeAssess,scopeReviews,scopePublished}
  };
  if(appMode==='hr'){
    assert_(isHR_(actor),'HR 관리자만 접근할 수 있습니다.');
    view.hr={users:allSafeUsers,cycles,kpiPlans:state.KPIPlans,achievements:state.Achievements,assessments:state.KPIAssessments,reviews:state.Reviews,adjustments:state.HRAdjustments,ratingRules:state.RatingRules,finalResults:state.FinalResults,compensation:state.Compensation,audit:state.Audit.slice(-300).reverse()};
  }
  return view;
}

/** 최초 설치용 공개 함수. Apps Script 상단 함수 목록에서 setupProduction을 선택해 1회 실행합니다. */
function setupProduction(){ throw new Error('통합 ORBIT 신규 설치는 ORBIT_setup()을 사용하세요. setupProduction()은 레거시 Align 전용입니다.'); }

function setupProduction_(){ throw new Error('통합 ORBIT 신규 설치는 ORBIT_setup()을 사용하세요.'); }

function seedDefaultTemplates_(){
  const templates=[
    {id:'TPL-EMP',name:'팀원 기본 역량',positionRole:'EMPLOYEE',active:true,items:[['INNOVATION','혁신',20],['PASSION','열정',20],['COMM','커뮤니케이션',20],['PLANNING','기획',15],['PROBLEM','문제해결',15],['EXEC','업무완결',10]]},
    {id:'TPL-MGR',name:'팀장 기본 역량',positionRole:'MANAGER',active:true,items:[['RESP','책임감',15],['TALENT','조직·인재관리',20],['DECISION','의사결정',20],['COACH','피드백·육성',20],['STRATEGY','전략적 사고',15],['COLLAB','협업',10]]},
    {id:'TPL-HEAD',name:'본부장 기본 역량',positionRole:'DIVISION_HEAD',active:true,items:[['STRATEGY','전략적 사고',25],['BUSINESS','사업관리',20],['LEAD','조직리더십',20],['DECISION','의사결정',15],['CHANGE','변화관리',10],['TALENT','인재육성',10]]}
  ].map(t=>({id:t.id,name:t.name,positionRole:t.positionRole,active:true,items:t.items.map(i=>({id:i[0],name:i[1],description:'',maxScore:i[2]}))})); saveRecords_('CompetencyTemplates',templates);
}

/** Align KPI Performance & Reward domain rules v5.0 */
const POSITION_ROLES = ['EMPLOYEE','MANAGER','DIVISION_HEAD','CEO'];
const CYCLE_TYPES = ['MIDYEAR','ANNUAL'];
const CYCLE_STAGES = ['PLANNING','ACTIVE','SELF_REVIEW','MANAGER_REVIEW','HR_REVIEW','FINALIZED'];

function find_(arr,id,label){ const x = arr.find(v=>v.id===id); if(!x) throw new Error((label||'데이터')+'를 찾을 수 없습니다.'); return x; }
function assert_(v,m){ if(!v) throw new Error(m); }
function num_(v,min,max,label){ const n=Number(v); if(!Number.isFinite(n)||n<min||n>max) throw new Error((label||'값')+' 범위를 확인하세요.'); return n; }
function txt_(v,label,max){ const s=String(v||'').trim(); if(!s || s.length>(max||5000)) throw new Error((label||'입력값')+'을 확인하세요.'); return s; }
function currentYear_(){ return new Date().getFullYear(); }

function subordinateIds_(state,actorId){
  const out=[], seen=new Set(), queue=[actorId];
  while(queue.length){
    const managerId=queue.shift();
    state.Users.filter(u=>u.active&&u.managerId===managerId).forEach(u=>{
      if(seen.has(u.id)) return;
      seen.add(u.id); out.push(u.id); queue.push(u.id);
    });
  }
  return out;
}
function canViewEvaluation_(state,actor,employeeId){
  if(actor.id===employeeId || isHR_(actor)) return true;
  return subordinateIds_(state,actor.id).includes(employeeId);
}
function directReviewer_(state,employee){ return employee.managerId ? state.Users.find(u=>u.id===employee.managerId && u.active) : null; }
function canReview_(state,actor,employeeId){ const e=find_(state.Users,employeeId,'직원'); return e.managerId===actor.id; }
function orgOf_(state,user){ return state.Orgs.find(o=>o.id===user.orgId); }
function divisionOf_(state,user){
  let org=orgOf_(state,user), guard=0;
  while(org && org.type!=='DIVISION' && guard++<10) org = state.Orgs.find(o=>o.id===org.parentId);
  return org || null;
}
function activeAnnual_(state,year){ return state.Cycles.find(c=>c.year===year && c.type==='ANNUAL'); }

function kpiTotalWeight_(state,year,employeeId){
  return state.KPIPlans.filter(k=>k.year===year&&k.employeeId===employeeId&&k.status!=='ARCHIVED').reduce((s,k)=>s+Number(k.weight||0),0);
}
function calcBlendedKPI_(selfScore,managerScore){ return Number((Number(selfScore)*0.30 + Number(managerScore)*0.70).toFixed(4)); }
function calcBusiness_(assessments,overall30){
  const kpi = assessments.reduce((s,a)=>s+Number(a.blendedScore||0),0);
  return Number((kpi + Number(overall30||0)).toFixed(4));
}
function calcCompetency_(template,scores){
  const items = template.items || [];
  return Number(items.reduce((sum,item)=>sum+num_((scores||{})[item.id]||0,0,item.maxScore,'역량점수'),0).toFixed(4));
}
function calcRaw_(business,competency){ return Number((business*0.60 + competency*0.40).toFixed(4)); }
function mean_(xs){ return xs.length ? xs.reduce((a,b)=>a+b,0)/xs.length : 0; }
function stdPop_(xs){ if(!xs.length) return 0; const m=mean_(xs); return Math.sqrt(xs.reduce((s,x)=>s+Math.pow(x-m,2),0)/xs.length); }

function recalcAnnual_(state,cycle){
  assert_(cycle.type==='ANNUAL','연간 최종평가에서만 표준화할 수 있습니다.');
  const eligible = state.Users.filter(u=>u.active&&u.evaluationEligible&&u.positionRole!=='CEO');
  const rows=[];
  eligible.forEach(u=>{
    const review=state.Reviews.find(r=>r.cycleId===cycle.id&&r.employeeId===u.id&&r.status==='SUBMITTED');
    if(!review) return;
    const div=divisionOf_(state,u);
    rows.push({user:u,review,divisionId:review.divisionIdSnapshot||(div?div.id:'NO_DIV'),raw:Number(review.rawScore)});
  });
  const groups={}; rows.forEach(r=>{ (groups[r.divisionId]||(groups[r.divisionId]=[])).push(r); });
  const computed=[];
  Object.keys(groups).forEach(divId=>{
    const g=groups[divId], vals=g.map(x=>x.raw), m=mean_(vals), sd=stdPop_(vals);
    g.forEach(x=>{
      const z = sd < 1e-9 ? 0 : (x.raw-m)/sd;
      const standard = 100 + z*10;
      const adj = state.HRAdjustments.filter(a=>a.cycleId===cycle.id&&a.employeeId===x.user.id).reduce((s,a)=>s+Number(a.score||0),0);
      computed.push({user:x.user,review:x.review,divisionId:divId,divisionMean:m,divisionSd:sd,zScore:z,standardizedScore:standard,adjustment:adj,finalScore:standard+adj});
    });
  });
  computed.sort((a,b)=> b.finalScore-a.finalScore || b.rawScore-a.rawScore || Number(b.review.businessScore||0)-Number(a.review.businessScore||0) || Number(b.review.competencyScore||0)-Number(a.review.competencyScore||0) || String(a.user.employeeNo).localeCompare(String(b.user.employeeNo)) );
  computed.forEach((x,i)=>{
    const rank=i+1; const rule=state.RatingRules.find(r=>r.cycleId===cycle.id && rank>=r.startRank && (r.endRank==null || rank<=r.endRank));
    x.rank=rank; x.grade=rule?rule.grade:''; x.defaultRaisePct=rule?Number(rule.defaultRaisePct||0):0;
  });
  return computed;
}

function validateOrgTree_(state,org){
  if(!org.parentId) return;
  let cur=org.parentId,seen=new Set([org.id]),guard=0;
  while(cur && guard++<20){ assert_(!seen.has(cur),'조직 순환구조는 허용되지 않습니다.'); seen.add(cur); const o=state.Orgs.find(x=>x.id===cur); cur=o?o.parentId:''; }
}

function snapshotOrg_(state,user){
  const org=orgOf_(state,user), div=divisionOf_(state,user);
  return {company:state.Orgs.find(o=>o.type==='COMPANY')?.name||'',division:div?.name||'',team:org?.type==='TEAM'?org.name:'',grade:user.grade||'',title:user.title||'',positionRole:user.positionRole};
}

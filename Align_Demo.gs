/**
 * OPTIONAL: installs sample organization/users after ORBIT_setup().
 * Demo seed is disabled unless ORBIT_ALLOW_DEMO_SEED=true. Do not run in production.
 * Do not run this in a real production database.
 */
function seedDemoData(){ if(PropertiesService.getScriptProperties().getProperty('ORBIT_ALLOW_DEMO_SEED')!=='true')throw new Error('데모 데이터 생성은 비활성화되어 있습니다. 테스트 환경에서만 ORBIT_ALLOW_DEMO_SEED=true를 설정하세요.'); return seedDemoData_(); }

function seedDemoData_(){
  const state=loadState_();
  if(state.Users.some(u=>/^DEMO-/.test(u.id))) throw new Error('데모 데이터가 이미 있습니다.');
  const now=new Date().toISOString(), year=new Date().getFullYear(), temp=tempPassword_();
  const company=state.Orgs.find(o=>o.type==='COMPANY'); if(!company) throw new Error('ORBIT_setup()을 먼저 실행하세요.');
  const orgs=[
    {id:'DEMO-DIV-BIZ',name:'사업본부',type:'DIVISION',parentId:company.id,leaderUserId:'DEMO-HEAD-BIZ',active:true},
    {id:'DEMO-DIV-DEV',name:'개발본부',type:'DIVISION',parentId:company.id,leaderUserId:'DEMO-HEAD-DEV',active:true},
    {id:'DEMO-DIV-MGT',name:'관리본부',type:'DIVISION',parentId:company.id,leaderUserId:'DEMO-HEAD-MGT',active:true},
    {id:'DEMO-TEAM-SALES',name:'영업팀',type:'TEAM',parentId:'DEMO-DIV-BIZ',leaderUserId:'DEMO-MGR-SALES',active:true},
    {id:'DEMO-TEAM-MKT',name:'마케팅팀',type:'TEAM',parentId:'DEMO-DIV-BIZ',leaderUserId:'DEMO-MGR-MKT',active:true},
    {id:'DEMO-TEAM-DEV1',name:'플랫폼개발팀',type:'TEAM',parentId:'DEMO-DIV-DEV',leaderUserId:'DEMO-MGR-DEV',active:true},
    {id:'DEMO-TEAM-HR',name:'HR팀',type:'TEAM',parentId:'DEMO-DIV-MGT',leaderUserId:'DEMO-MGR-HR',active:true}
  ];
  saveRecords_('Orgs',orgs);
  function user(id,no,name,email,grade,orgId,positionRole,managerId,sys){
    const u={id,employeeNo:no,name,email,grade,title:'',orgId,positionRole,systemRoles:sys||[],managerId,active:true,locked:false,evaluationEligible:positionRole!=='CEO',hireDate:year+'-01-01',leftAt:'',lastRehireAt:'',terminationReason:'',createdAt:now}; setPassword_(u,temp,false); return u;
  }
  const users=[
    user('DEMO-CEO','E0001','김대표','ceo@align-demo.com','대표',company.id,'CEO','',[]),
    user('DEMO-HEAD-BIZ','E0100','박사업','biz.head@align-demo.com','상무','DEMO-DIV-BIZ','DIVISION_HEAD','DEMO-CEO',[]),
    user('DEMO-HEAD-DEV','E0200','이개발','dev.head@align-demo.com','상무','DEMO-DIV-DEV','DIVISION_HEAD','DEMO-CEO',[]),
    user('DEMO-HEAD-MGT','E0300','최관리','mgt.head@align-demo.com','이사','DEMO-DIV-MGT','DIVISION_HEAD','DEMO-CEO',[]),
    user('DEMO-MGR-SALES','E0110','정영업','sales.manager@align-demo.com','부장','DEMO-TEAM-SALES','MANAGER','DEMO-HEAD-BIZ',[]),
    user('DEMO-MGR-MKT','E0120','한마케팅','mkt.manager@align-demo.com','차장','DEMO-TEAM-MKT','MANAGER','DEMO-HEAD-BIZ',[]),
    user('DEMO-MGR-DEV','E0210','오개발','dev.manager@align-demo.com','부장','DEMO-TEAM-DEV1','MANAGER','DEMO-HEAD-DEV',[]),
    user('DEMO-MGR-HR','E0310','서HR','hr.manager@align-demo.com','부장','DEMO-TEAM-HR','MANAGER','DEMO-HEAD-MGT',['HR_ADMIN']),
    user('DEMO-EMP-1','E0111','김민수','employee1@align-demo.com','과장','DEMO-TEAM-SALES','EMPLOYEE','DEMO-MGR-SALES',[]),
    user('DEMO-EMP-2','E0112','박지우','employee2@align-demo.com','대리','DEMO-TEAM-SALES','EMPLOYEE','DEMO-MGR-SALES',[]),
    user('DEMO-EMP-3','E0121','윤서연','employee3@align-demo.com','과장','DEMO-TEAM-MKT','EMPLOYEE','DEMO-MGR-MKT',[]),
    user('DEMO-EMP-4','E0211','강현우','employee4@align-demo.com','책임','DEMO-TEAM-DEV1','EMPLOYEE','DEMO-MGR-DEV',[]),
    user('DEMO-EMP-5','E0212','임하늘','employee5@align-demo.com','선임','DEMO-TEAM-DEV1','EMPLOYEE','DEMO-MGR-DEV',[])
  ];
  saveRecords_('Users',users);
  const mid={id:'DEMO-CYCLE-MID',name:year+' 상반기 중간평가',year,type:'MIDYEAR',start:year+'-01-01',end:year+'-06-30',stage:'MANAGER_REVIEW'};
  const ann={id:'DEMO-CYCLE-ANN',name:year+' 연간 최종평가',year,type:'ANNUAL',start:year+'-01-01',end:year+'-12-31',stage:'HR_REVIEW'};
  saveRecords_('Cycles',[mid,ann]);
  const people=users.filter(u=>u.evaluationEligible);
  const kpis=[]; people.forEach((u,idx)=>{
    const vals=[25,20,15,10];
    ['핵심성과 달성','프로젝트 완수','업무개선','조직기여'].forEach((title,i)=>kpis.push({id:'DEMO-KPI-'+u.id+'-'+i,employeeId:u.id,year,title:title+' '+(i+1),description:'데모 KPI',measure:i<2?'정량지표':'평가근거',target:i<2?(100+idx*3)+'':'목표수준 달성',weight:vals[i],status:'APPROVED',updatedAt:now}));
  });
  saveRecords_('KPIPlans',kpis);
  const ach=people.flatMap((u,idx)=>[
    {id:'DEMO-ACH-'+u.id+'-1',employeeId:u.id,year,date:year+'-03-15',title:'핵심 프로젝트 1차 완료',detail:'일정 대비 안정적으로 주요 마일스톤을 달성함',kpiId:'DEMO-KPI-'+u.id+'-1',updatedAt:now},
    {id:'DEMO-ACH-'+u.id+'-2',employeeId:u.id,year,date:year+'-05-20',title:'업무 프로세스 개선',detail:'반복 업무를 표준화하여 처리시간을 단축함',kpiId:'DEMO-KPI-'+u.id+'-2',updatedAt:now}
  ]); saveRecords_('Achievements',ach);
  const assesses=[]; kpis.forEach((k,idx)=>{ const self=Math.max(0,k.weight*(.72+(idx%5)*.04)); assesses.push({id:'DEMO-KA-MID-'+k.id,cycleId:mid.id,kpiId:k.id,employeeId:k.employeeId,selfScore:Number(self.toFixed(1)),selfComment:'상반기 진행상황을 기준으로 평가했습니다.',achievement:'주요 과제를 계획대로 진행 중입니다.',updatedAt:now}); assesses.push({id:'DEMO-KA-ANN-'+k.id,cycleId:ann.id,kpiId:k.id,employeeId:k.employeeId,selfScore:Number(Math.min(k.weight,k.weight*(.78+(idx%4)*.05)).toFixed(1)),selfComment:'연간 성과를 기준으로 평가했습니다.',achievement:'연간 목표에 대한 주요 성과를 달성했습니다.',updatedAt:now}); }); saveRecords_('KPIAssessments',assesses);
  const rules=[['S',1,1,10],['A',2,4,7],['B',5,9,4],['C',10,12,2],['D',13,null,0]].map((x,i)=>({id:'DEMO-RULE-'+i,cycleId:ann.id,grade:x[0],startRank:x[1],endRank:x[2],defaultRaisePct:x[3],createdAt:now})); saveRecords_('RatingRules',rules);
  console.log('데모 계정 예시: employee1@align-demo.com / '+temp+' | sales.manager@align-demo.com / '+temp+' | hr.manager@align-demo.com / '+temp);
  return '데모 데이터 생성 완료';
}

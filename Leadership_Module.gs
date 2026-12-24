/** ORBIT embedded Leadership Style V4.6. Original percentile/scoring/admin logic preserved inside module scope. */
var ORBIT_LEAD = (function(){
/**
 * Leadership Style Profile V4.6 — Google Apps Script Edition / Percentile Engine + HR Admin Refresh
 * Generated for direct deployment as a Google Apps Script web app.
 *
 * 1) Run setup() once from the Apps Script editor.
 * 2) Deploy > New deployment > Web app.
 */

const CONFIG = {
  SURVEY_TITLE: '리더십 스타일 진단',
  RESPONSE_SHEET_NAME: 'Leadership Responses',
  RESPONSE_SPREADSHEET_NAME: 'Leadership Style Profile - Responses',
  RETENTION_PERIOD: '관리자가 정한 기간 동안 보관',
  VERSION: '4.6 GAS · Result Experience Update',
};

const DEFAULT_ADMIN_PASSWORD = '';
const DEFAULT_NOTIFY_EMAIL = '';
const V43_MIGRATION_KEY = 'V43_DEFAULTS_APPLIED';
function orbitLeadDefaultPassword_(){
  try{return String(PropertiesService.getScriptProperties().getProperty('ORBIT_LEAD_ADMIN_PASSWORD')||'').trim();}catch(e){return '';}
}
function orbitLeadDefaultEmail_(){
  try{return String(PropertiesService.getScriptProperties().getProperty('ORBIT_HR_EMAIL')||'').trim();}catch(e){return '';}
}

const STYLE_KEYS = ['A','B','C','D','E','F'];
const STYLES = {
  A: {
    name: '강압적 (Coercive)',
    short: '강압적',
    english: 'Coercive',
    keyword: '즉각적 실행 · 통제',
    desc: '긴급한 상황에서 역할과 기준을 빠르게 정하고, 즉시 실행을 요구하는 지시 중심 스타일입니다.',
    strength: '위기 대응, 빠른 정렬, 책임과 우선순위의 명확화',
    risk: '과도하게 사용하면 자율성·심리적 안전감·문제 제기가 위축될 수 있습니다.',
    bestFor: '위기 대응, 안전·컴플라이언스 이슈, 매우 촉박한 마감',
    overuse: '모든 상황을 긴급상황처럼 다루면 구성원이 지시 대기형으로 변하고, 리더에게 의사결정이 과도하게 집중될 수 있습니다.',
    underuse: '긴급한 순간에도 합의만 기다리면 책임 소재와 우선순위가 흐려질 수 있습니다. 필요할 때는 결정권과 마감 기준을 분명히 하십시오.',
    phrase: '“지금은 속도가 중요합니다. 오늘은 이 기준으로 실행하고, 종료 후 반드시 리뷰하겠습니다.”',
    actions: [
      '긴급도와 비긴급도를 구분해 강한 지시가 필요한 상황에서만 사용합니다.',
      '지시와 함께 이유·기한·성공 기준을 한 문장으로 설명합니다.',
      '상황 종료 후에는 권한을 다시 실무자에게 돌리고 회고 시간을 둡니다.',
    ],
    color: '#334155',
  },
  B: {
    name: '권위적 (Authoritative)',
    short: '권위적',
    english: 'Authoritative',
    keyword: '비전 · 방향성',
    desc: '팀이 어디로 가야 하는지 큰 방향과 의미를 제시하고, 구성원이 그 방향 안에서 움직이도록 이끄는 스타일입니다.',
    strength: '변화 방향 제시, 의미 부여, 조직 정렬과 장기 목표 연결',
    risk: '비전은 선명하지만 실행 단계가 약하면 구호 중심의 리더십으로 받아들여질 수 있습니다.',
    bestFor: '변화관리, 조직 리포지셔닝, 새로운 목표와 우선순위 정립',
    overuse: '리더가 방향을 독점하면 현장의 정보가 비전에 반영되지 못하고, 구성원은 “정답이 이미 정해져 있다”고 느낄 수 있습니다.',
    underuse: '실행 과제만 나열하고 방향을 설명하지 않으면 팀이 단기 업무에 매몰될 수 있습니다. 목표의 이유와 최종 그림을 함께 제시하십시오.',
    phrase: '“우리가 이 일을 하는 이유와 최종적으로 도달해야 할 모습은 이것입니다. 방법은 함께 설계하겠습니다.”',
    actions: [
      '비전을 KPI·마일스톤·우선순위와 연결해 추상성을 줄입니다.',
      '방향 제시 후 “현장에서 놓친 전제는 무엇인가?”를 질문합니다.',
      '분기 목표를 주간 실행 항목으로 번역해 구성원이 다음 행동을 알게 합니다.',
    ],
    color: '#4F46E5',
  },
  C: {
    name: '협력적 (Affiliative)',
    short: '협력적',
    english: 'Affiliative',
    keyword: '관계 · 조화',
    desc: '사람 사이의 신뢰와 정서적 연결을 우선해 팀의 결속과 안정감을 높이는 스타일입니다.',
    strength: '갈등 회복, 팀워크 강화, 심리적 안정과 소속감 형성',
    risk: '관계를 지키려다 어려운 피드백이나 성과 책임을 늦출 수 있습니다.',
    bestFor: '갈등 이후 회복, 소진이 큰 시기, 팀 결속이 필요한 상황',
    overuse: '조화를 유지하려는 의도가 성과 기준을 흐리면 저성과 문제를 장기화하고 고성과자에게 불공정감이 생길 수 있습니다.',
    underuse: '성과와 과제만 강조하면 구성원이 관계적 지지를 느끼기 어렵습니다. 긴장도가 높은 시기에는 의도적으로 감정과 관계를 확인하십시오.',
    phrase: '“결과도 중요하지만 지금 팀이 겪는 부담도 함께 보겠습니다. 문제와 사람을 분리해서 이야기해봅시다.”',
    actions: [
      '공감 이후 반드시 기대 수준과 다음 행동을 구체적으로 합의합니다.',
      '갈등을 없애기보다 안전하게 다룰 수 있는 회의 규칙을 만듭니다.',
      '칭찬은 관계가 아니라 구체적인 행동과 기여에 연결합니다.',
    ],
    color: '#0F766E',
  },
  D: {
    name: '민주적 (Democratic)',
    short: '민주적',
    english: 'Democratic',
    keyword: '참여 · 합의',
    desc: '구성원의 의견과 전문성을 의사결정 과정에 적극적으로 반영하는 참여 중심 스타일입니다.',
    strength: '아이디어 다양성, 수용성, 주인의식과 실행 참여도 향상',
    risk: '합의 범위와 결정 시점이 불명확하면 회의가 길어지고 실행 속도가 떨어질 수 있습니다.',
    bestFor: '전문가 팀, 아이디어 탐색, 실행 주체의 수용성이 중요한 의사결정',
    overuse: '모든 사안을 합의로 해결하려 하면 리더가 최종 판단을 회피하는 것으로 보일 수 있습니다.',
    underuse: '구성원 의견을 충분히 듣지 않으면 현장 정보와 전문성을 놓치기 쉽습니다. 결정 전 최소 한 번은 반대 의견을 구조적으로 수집하십시오.',
    phrase: '“결정 전에 여러분의 관점을 듣겠습니다. 다만 오늘 이 시점에는 제가 최종 결정을 내리겠습니다.”',
    actions: [
      '회의 시작 전에 논의 범위·결정권자·결정 시점을 명시합니다.',
      '찬성 의견뿐 아니라 반대 가설을 의도적으로 요청합니다.',
      '합의가 멈추면 타임박스를 종료하고 결정 기준에 따라 리더가 결론을 냅니다.',
    ],
    color: '#2563EB',
  },
  E: {
    name: '선도적 (Pacesetting)',
    short: '선도적',
    english: 'Pacesetting',
    keyword: '높은 기준 · 성과',
    desc: '높은 성과 기준을 직접 보여주고 빠른 실행과 품질을 요구하는 성과 중심 스타일입니다.',
    strength: '고성과 기준 정립, 빠른 성과 창출, 숙련된 팀의 속도 극대화',
    risk: '리더의 기준이 구성원 역량보다 앞서면 마이크로매니징과 번아웃으로 이어질 수 있습니다.',
    bestFor: '숙련된 팀, 단기 성과가 중요한 프로젝트, 높은 품질 기준이 필요한 업무',
    overuse: '리더가 직접 해내는 속도가 기준이 되면 구성원은 실패할 기회를 잃고, 장기적으로 리더 의존도가 높아집니다.',
    underuse: '성과 기준을 충분히 제시하지 않으면 “좋은 결과”의 기준이 사람마다 달라질 수 있습니다. 품질과 속도의 최소 기준을 구체화하십시오.',
    phrase: '“완성도 기준은 여기까지입니다. 제가 먼저 예시를 보여드리고, 다음부터는 여러분 방식으로 달성해 주세요.”',
    actions: [
      '나의 속도와 팀원의 현실적 숙련도를 분리해서 목표를 설정합니다.',
      '직접 가로채기보다 예시 → 위임 → 리뷰의 순서로 코칭합니다.',
      '성과 기준과 동시에 휴식·우선순위·리소스 조건도 확인합니다.',
    ],
    color: '#EA580C',
  },
  F: {
    name: '코칭 (Coaching)',
    short: '코칭',
    english: 'Coaching',
    keyword: '성장 · 개발',
    desc: '구성원의 현재 역량과 장기 성장 가능성을 연결해 질문·피드백·위임으로 성장을 돕는 스타일입니다.',
    strength: '역량 개발, 장기 인재육성, 자기주도성과 학습 문화 강화',
    risk: '즉각적 성과가 필요한 상황이나 성장 의지가 낮은 구성원에게는 시간이 많이 들 수 있습니다.',
    bestFor: '핵심인재 육성, 역할 확장, 장기 역량 개발과 승계 준비',
    overuse: '모든 문제를 코칭 질문으로만 풀면 구성원이 필요한 명확한 지시를 받지 못하고 답답함을 느낄 수 있습니다.',
    underuse: '문제를 대신 해결해주는 방식이 반복되면 팀의 문제해결 역량이 자라기 어렵습니다. 정답을 주기 전에 질문과 위임을 한 번 더 사용하십시오.',
    phrase: '“제가 답을 먼저 주기보다, 이번 경험에서 무엇을 배우고 다음에는 어떻게 해보고 싶은지 듣고 싶습니다.”',
    actions: [
      '1:1에서 현재 업무 목표와 개인의 성장 목표를 연결합니다.',
      '답을 알려주기 전에 가설·대안·필요 지원을 먼저 질문합니다.',
      '피드백 후 작은 범위라도 다음 의사결정권을 구성원에게 위임합니다.',
    ],
    color: '#7C3AED',
  },
};
const STYLE_STATEMENTS = {
  A: [
    '긴급한 상황에서는 역할과 지시를 명확히 정하고 즉시 실행하게 하는 편이다.',
    '성과 기준을 지키지 못하면 필요한 조치를 분명하게 요구하는 편이다.',
    '시간이 매우 부족할 때는 의견을 넓게 모으기보다 우선 결정을 내려 실행시키는 편이다.',
    '안전이나 규정 문제가 생기면 예외 없이 기준을 적용해야 한다고 생각한다.',
    '조직이 혼란스러울수록 누가 무엇을 언제까지 할지 리더가 분명히 정해야 한다고 본다.',
    '반복되는 실행 오류에는 보다 직접적인 관리와 확인이 필요하다고 생각한다.',
    '위기 상황에서는 세부 권한을 한시적으로 리더에게 모으는 것이 효과적이라고 본다.',
    '중요한 마감이 임박하면 자유로운 방식보다 정해진 절차를 우선하는 편이다.',
    '문제가 커지기 전에 빠르게 개입해 행동 기준을 다시 잡는 편이다.',
    '책임이 불분명할 때는 리더가 최종 책임자와 실행 기준을 즉시 정해야 한다고 생각한다.',
    '조직의 기본 원칙을 반복해서 어기는 행동에는 단호한 대응이 필요하다고 본다.',
    '결정이 지연되어 손실이 커질 때는 충분한 합의보다 명확한 지시가 우선이라고 생각한다.',
  ],
  B: [
    '팀이 하는 일이 조직의 큰 목표와 어떻게 연결되는지 자주 설명하는 편이다.',
    '변화를 추진할 때 먼저 사람들이 공감할 수 있는 미래 모습을 제시하려 한다.',
    '세부 방법을 정하기 전에 우리가 어디로 가야 하는지 방향부터 맞추는 편이다.',
    '구성원이 자신의 일을 단순 업무가 아니라 의미 있는 목표와 연결해 이해하길 바란다.',
    '우선순위가 흔들릴 때는 최종 목적과 전략을 다시 상기시키는 편이다.',
    '새로운 과제가 생기면 성공했을 때의 모습을 먼저 그려보게 한다.',
    '의사결정의 배경과 장기적인 이유를 충분히 설명하면 실행력이 높아진다고 생각한다.',
    '조직 변화에서는 단기 지시보다 사람들이 믿을 수 있는 방향성이 중요하다고 본다.',
    '팀원들이 각자의 역할을 큰 그림 속에서 이해하도록 돕는 편이다.',
    '목표를 제시할 때 숫자뿐 아니라 왜 중요한지까지 함께 설명하는 편이다.',
    '불확실한 상황에서는 세부 계획이 완벽하지 않아도 방향을 먼저 제시해야 한다고 생각한다.',
    '사람들이 스스로 움직이려면 리더가 명확한 목적과 기대 모습을 보여줘야 한다고 본다.',
  ],
  C: [
    '성과 논의 전에도 팀원들의 관계와 정서 상태를 확인하는 것이 중요하다고 생각한다.',
    '갈등이 생기면 먼저 서로의 입장을 이해하고 관계를 회복하려는 편이다.',
    '힘든 프로젝트를 마친 뒤에는 성과보다 팀의 회복과 사기 진작을 우선하기도 한다.',
    '구성원이 어려움을 겪을 때 업무 해결뿐 아니라 감정적인 지지도 필요하다고 본다.',
    '팀 내 신뢰가 높아야 어려운 문제도 솔직하게 말할 수 있다고 생각한다.',
    '사람들 사이의 긴장이 높을 때는 관계를 풀어주는 대화가 우선이라고 본다.',
    '구성원이 조직에서 소속감을 느끼도록 만드는 것도 리더의 중요한 역할이라고 생각한다.',
    '좋은 팀은 서로를 경쟁자로 보기보다 필요한 순간에 지지할 수 있어야 한다고 본다.',
    '변화가 큰 시기에는 업무 지시만큼 구성원의 불안감을 다루는 것이 중요하다고 생각한다.',
    '팀 분위기가 무너지면 성과도 오래 유지되기 어렵다고 생각한다.',
    '실수한 구성원에게 바로 책임을 묻기보다 상황과 감정을 먼저 듣는 편이다.',
    '팀원 간의 관계가 회복되면 성과 문제를 해결할 기반도 함께 좋아진다고 본다.',
  ],
  D: [
    '중요한 결정을 내리기 전에 실제로 실행할 사람들의 의견을 충분히 듣는 편이다.',
    '전문성이 있는 구성원에게는 의사결정 과정에 적극적으로 참여할 기회를 줘야 한다고 생각한다.',
    '리더 혼자 만든 계획보다 팀의 아이디어가 반영된 계획이 실행되기 쉽다고 본다.',
    '정답이 명확하지 않은 문제일수록 다양한 관점을 먼저 모으는 편이다.',
    '구성원이 반대 의견을 말해도 의사결정의 질을 높이는 과정이라고 받아들이는 편이다.',
    '회의에서는 내가 말하기 전에 팀원들의 생각을 먼저 듣는 편이다.',
    '실행 주체가 의사결정에 참여하면 결과에 대한 책임감도 높아진다고 생각한다.',
    '중요한 변화는 구성원의 동의와 참여가 어느 정도 확보되어야 지속된다고 본다.',
    '새로운 아이디어를 검토할 때 직급보다 아이디어의 근거를 더 중요하게 보는 편이다.',
    '팀이 충분한 정보를 가지고 있다면 리더의 생각과 다른 결론도 검토할 수 있다고 본다.',
    '의견 차이가 있을 때 결론을 서두르기보다 핵심 쟁점을 드러내는 편이다.',
    '구성원이 스스로 선택한 실행안이 강한 몰입을 만든다고 생각한다.',
  ],
  E: [
    '내가 기대하는 성과 수준을 직접 행동과 결과로 보여주는 편이다.',
    '숙련된 구성원에게는 높은 기준과 빠른 속도를 요구해도 된다고 생각한다.',
    '좋은 결과를 위해 품질 기준을 구체적으로 높게 잡는 편이다.',
    '목표가 명확하면 불필요한 과정은 줄이고 빠르게 결과를 만들어야 한다고 생각한다.',
    '성과가 높은 팀에서는 리더가 세세하게 설명하기보다 높은 기준을 제시하는 것이 효과적이라고 본다.',
    '업무가 느려질 때는 직접 모범을 보여 속도와 기대 수준을 끌어올리는 편이다.',
    '결과물의 완성도가 기대에 미치지 못하면 빠르게 개선점을 요구하는 편이다.',
    '시장 기회를 놓치지 않으려면 일정 수준의 성과 압박이 필요하다고 생각한다.',
    '팀원들이 현재 수준에 안주하지 않도록 더 높은 목표를 제시하는 편이다.',
    '핵심 업무에서는 평균적인 결과보다 탁월한 결과를 지향하는 편이다.',
    '일을 맡길 때 성공 기준을 높고 명확하게 제시하는 편이다.',
    '성과가 좋은 사람에게는 더 큰 자율성과 높은 목표를 함께 주는 편이다.',
  ],
  F: [
    '문제를 바로 해결해주기보다 스스로 답을 찾을 수 있도록 질문하는 편이다.',
    '현재 성과뿐 아니라 구성원이 장기적으로 어떤 역량을 키워야 하는지도 함께 본다.',
    '실수가 반복되지 않도록 결과보다 학습 포인트를 함께 정리하는 편이다.',
    '구성원에게 새로운 일을 맡길 때 성장 기회가 될 수 있는지도 고려한다.',
    '피드백은 잘못을 지적하는 것보다 다음 행동을 더 잘하게 만드는 방향이어야 한다고 생각한다.',
    '팀원의 강점과 약점을 파악해 역할이나 과제를 다르게 주는 편이다.',
    '구성원이 스스로 개선 목표를 세우도록 돕는 것이 리더의 역할이라고 본다.',
    '단기적으로 조금 느리더라도 구성원이 직접 문제를 해결할 기회를 주는 편이다.',
    '1:1 대화에서 업무 결과뿐 아니라 성장 목표와 커리어도 다루는 편이다.',
    '답을 알려주기 전에 어떤 선택지가 있는지 먼저 생각하게 하는 편이다.',
    '잠재력이 있는 구성원에게는 현재 역할보다 조금 어려운 과제를 맡겨보는 편이다.',
    '리더의 성공은 팀원이 리더 없이도 더 잘 판단하고 실행하게 되는 것이라고 생각한다.',
  ],
};
const PAIR_SCHEDULE = [
  ['A', 'B'], ['C', 'D'], ['E', 'F'], ['A', 'C'], ['B', 'E'], ['D', 'F'],
  ['A', 'D'], ['B', 'F'], ['C', 'E'], ['A', 'E'], ['B', 'C'], ['D', 'E'],
  ['A', 'F'], ['B', 'D'], ['C', 'F'],
  ['B', 'A'], ['D', 'C'], ['F', 'E'], ['C', 'A'], ['E', 'B'], ['F', 'D'],
  ['D', 'A'], ['F', 'B'], ['E', 'C'], ['E', 'A'], ['C', 'B'], ['E', 'D'],
  ['F', 'A'], ['D', 'B'], ['F', 'C'],
  ['A', 'B'], ['B', 'C'], ['C', 'D'], ['D', 'E'], ['E', 'F'], ['F', 'A'],
];
const PAIR_PROFILES = {
  AB: {
    name: '결단형 비전 리더',
    subtitle: '방향을 정하고 빠르게 정렬하는 리더',
    summary: '큰 방향을 제시한 뒤 필요한 순간에는 결정을 빠르게 좁혀 조직을 한 방향으로 움직이는 경향이 강합니다. 변화 초기에 추진력을 만들기 좋지만, 속도가 올라갈수록 현장의 반대 정보가 사라지지 않도록 의도적으로 듣는 장치가 필요합니다.',
    strengths: ['변화 초기에 방향과 우선순위를 빠르게 정렬', '불확실한 상황에서 결정을 미루지 않음', '목표의 이유와 실행 기준을 동시에 제시'],
    watch: '비전 제시와 지시가 동시에 강해지면 구성원이 의견을 낼 공간이 줄어들 수 있습니다.',
    keywords: ['방향성', '결단', '변화 추진', '책임 명확화'],
  },
  AC: {
    name: '보호적 통제 리더',
    subtitle: '사람을 지키면서 기준은 분명히 하는 리더',
    summary: '관계를 중시하면서도 필요한 순간에는 기준과 규율을 분명히 하는 조합입니다. 팀의 안정감을 지키면서 문제를 통제하는 데 강점이 있지만, “평소에는 부드럽고 문제 때는 갑자기 강해지는” 온도 차가 커지지 않도록 기준을 사전에 공유하는 것이 중요합니다.',
    strengths: ['위기 시 관계를 잃지 않고 질서를 회복', '팀 안정과 기준 준수를 함께 관리', '민감한 이슈에서 보호와 책임을 동시에 강조'],
    watch: '평상시 기대 기준을 명확히 말하지 않으면 단호한 개입이 갑작스럽게 느껴질 수 있습니다.',
    keywords: ['안정', '보호', '원칙', '관계 회복'],
  },
  AD: {
    name: '결정-참여 조율형 리더',
    subtitle: '듣되 필요할 때는 끝내 결정하는 리더',
    summary: '구성원의 의견을 폭넓게 듣고 참여를 만들면서도, 결정이 지연될 때는 리더가 직접 결론을 내릴 수 있는 조합입니다. 의사결정 규칙을 명확히 하면 매우 유연하지만, 참여와 지시의 전환 기준이 모호하면 팀이 혼란스러울 수 있습니다.',
    strengths: ['참여와 속도의 균형', '논의 후 결론을 만드는 능력', '상황에 따라 결정권을 조절'],
    watch: '어떤 사안이 합의 대상이고 어떤 사안이 리더 결정인지 사전에 구분하십시오.',
    keywords: ['참여', '결정', '타임박스', '조율'],
  },
  AE: {
    name: '고속 실행 리더',
    subtitle: '높은 기준과 빠른 실행을 동시에 끌어올리는 리더',
    summary: '성과 기준을 높게 두고 실행 속도를 끌어올리는 데 강한 조합입니다. 위기·런칭·턴어라운드에서는 힘이 크지만, 구성원의 숙련도와 회복 여력을 확인하지 않으면 단기간에 피로가 누적될 수 있습니다.',
    strengths: ['속도와 품질 기준을 동시에 명확화', '단기 성과를 빠르게 끌어올림', '책임과 결과 중심의 실행'],
    watch: '팀이 리더의 속도를 따라오지 못할 때 직접 가로채기보다 역량 차이를 진단하십시오.',
    keywords: ['속도', '성과', '기준', '실행력'],
  },
  AF: {
    name: '성과 교정 코치',
    subtitle: '기준을 세우고 성장까지 연결하는 리더',
    summary: '필요할 때는 분명하게 기준을 잡고, 이후에는 피드백과 코칭을 통해 다시 성장시키는 조합입니다. 성과 문제를 회피하지 않으면서도 개선 기회를 주기 좋습니다. 다만 지시와 코칭이 섞일 때 구성원이 “정답을 맞혀야 하는 질문”으로 느끼지 않도록 해야 합니다.',
    strengths: ['저성과 이슈를 성장 과제로 전환', '기대 수준과 개발 목표를 연결', '책임과 학습을 함께 관리'],
    watch: '코칭 대화에서는 이미 정한 답으로 유도하지 말고 실제 선택권을 남겨두십시오.',
    keywords: ['피드백', '개선', '책임', '성장'],
  },
  BC: {
    name: '관계 기반 비전 리더',
    subtitle: '사람의 공감을 통해 방향을 움직이는 리더',
    summary: '조직의 큰 방향을 제시하면서 관계와 정서적 신뢰를 통해 사람들을 움직이는 조합입니다. 변화 과정의 불안을 낮추고 메시지 수용성을 높이는 데 강점이 있습니다. 반면 어려운 성과 문제를 관계 보호 때문에 늦추지 않도록 주의가 필요합니다.',
    strengths: ['변화 메시지의 공감대 형성', '조직 분위기와 방향성을 함께 관리', '신뢰를 바탕으로 장기 변화 추진'],
    watch: '공감과 격려 뒤에는 반드시 목표·기한·책임을 구체적으로 연결하십시오.',
    keywords: ['공감', '비전', '신뢰', '변화'],
  },
  BD: {
    name: '참여형 변화 리더',
    subtitle: '방향은 제시하고 방법은 함께 만드는 리더',
    summary: '큰 방향을 선명하게 제시하되 실행 방법과 세부 해법은 구성원과 함께 설계하는 조합입니다. 변화관리와 조직 정렬에 특히 유리하며, 전문성이 높은 팀에서 강점을 보입니다.',
    strengths: ['비전과 현장 아이디어 연결', '변화 수용성 향상', '구성원의 주인의식 확보'],
    watch: '의견 수렴이 비전 자체를 끝없이 재협상하는 과정이 되지 않도록 의사결정 범위를 명확히 하십시오.',
    keywords: ['비전', '참여', '변화관리', '합의'],
  },
  BE: {
    name: '비전 실행 리더',
    subtitle: '큰 그림을 높은 실행 기준으로 현실화하는 리더',
    summary: '방향성과 성과 기준이 함께 강한 조합입니다. 전략을 실행으로 빠르게 번역하고 수준 높은 결과를 만들 가능성이 큽니다. 다만 목표가 높아질수록 과정의 학습과 구성원 회복을 놓치지 않아야 합니다.',
    strengths: ['전략과 실행의 연결', '높은 기준의 성과 문화', '목표를 구체적 행동으로 전환'],
    watch: '“왜”와 “얼마나 잘”은 선명하지만 “어떻게 성장할지”가 빠질 수 있으므로 코칭 요소를 의도적으로 추가하십시오.',
    keywords: ['전략', '실행', '성과', '정렬'],
  },
  BF: {
    name: '성장 설계형 리더',
    subtitle: '조직의 방향과 개인의 성장을 연결하는 리더',
    summary: '조직이 가야 할 방향을 제시하고 구성원의 장기 성장 목표를 그 방향과 연결하는 조합입니다. 인재육성·승계·역할 확장에 강점이 있으며, 장기적으로 자기주도적인 팀을 만드는 데 유리합니다.',
    strengths: ['비전과 개인 성장의 정렬', '장기 인재육성', '역할 확장과 승계 준비'],
    watch: '장기 성장 대화가 당장의 성과 책임을 흐리지 않도록 분기 목표와 연결하십시오.',
    keywords: ['성장', '비전', '육성', '정렬'],
  },
  CD: {
    name: '협업 촉진형 리더',
    subtitle: '관계와 참여를 통해 팀의 힘을 끌어내는 리더',
    summary: '팀의 관계적 신뢰와 구성원의 참여를 모두 중시하는 조합입니다. 협업, 갈등 조정, 아이디어 발굴에 강하고 구성원의 수용성이 높습니다. 반면 불편한 결론을 늦추거나 합의를 지나치게 기다리지 않도록 결정 규칙이 필요합니다.',
    strengths: ['심리적 안전감과 참여도 향상', '갈등 완화와 의견 수렴', '팀 기반 문제해결'],
    watch: '좋은 분위기와 좋은 의사결정을 동일시하지 말고, 반대 의견과 성과 기준을 별도로 관리하십시오.',
    keywords: ['협업', '신뢰', '참여', '심리적 안전'],
  },
  CE: {
    name: '팀 에너지 성과형 리더',
    subtitle: '분위기를 살리면서 높은 결과를 만드는 리더',
    summary: '구성원의 관계와 사기를 챙기면서도 높은 결과 기준을 놓치지 않는 조합입니다. 팀의 에너지를 성과로 연결할 수 있지만, 친밀한 관계 때문에 개인별 성과 차이를 명확히 다루지 못하는 상황을 경계해야 합니다.',
    strengths: ['팀 사기와 성과를 함께 관리', '고성과 팀의 결속 강화', '칭찬과 기준의 병행'],
    watch: '관계가 좋은 사람에게도 동일한 성과 기준을 적용하고 피드백의 객관성을 지키십시오.',
    keywords: ['에너지', '성과', '팀워크', '기준'],
  },
  CF: {
    name: '관계 코칭형 리더',
    subtitle: '신뢰를 기반으로 사람을 성장시키는 리더',
    summary: '정서적 신뢰와 장기 성장을 함께 중시하는 조합입니다. 1:1, 멘토링, 온보딩, 핵심인재 육성에 강점을 보입니다. 다만 공감과 코칭만으로 해결되지 않는 성과·규율 문제에는 다른 스타일을 의도적으로 보완해야 합니다.',
    strengths: ['신뢰 기반 피드백', '장기 육성과 정착', '개인별 강점 파악과 지원'],
    watch: '어려운 성과 문제를 “조금 더 기다려보자”로 미루지 않도록 기준과 기한을 명확히 하십시오.',
    keywords: ['신뢰', '코칭', '육성', '관계'],
  },
  DE: {
    name: '자율 성과형 리더',
    subtitle: '참여를 보장하되 높은 기준을 요구하는 리더',
    summary: '구성원의 전문성과 자율성을 존중하면서도 결과 기준은 높게 유지하는 조합입니다. 숙련된 전문가 조직에서 특히 효과적이며, 리더는 목표와 기준을 제시하고 실행 방법은 팀에 맡기는 방식으로 강점을 살릴 수 있습니다.',
    strengths: ['전문가의 자율성과 성과를 동시에 강화', '높은 주인의식', '빠른 학습과 실행'],
    watch: '숙련도가 낮은 구성원에게 같은 수준의 자율성과 기준을 요구하면 방치처럼 느껴질 수 있습니다.',
    keywords: ['자율', '성과', '전문성', '책임'],
  },
  DF: {
    name: '참여 성장형 리더',
    subtitle: '스스로 생각하고 성장하게 만드는 리더',
    summary: '의견 참여와 코칭을 결합해 구성원이 스스로 판단하고 성장하도록 돕는 조합입니다. 장기적으로 자율적인 팀을 만드는 데 강하지만, 위기 상황이나 초보자에게는 보다 선명한 방향과 지시가 필요할 수 있습니다.',
    strengths: ['자기주도적 문제해결', '학습 문화와 참여 확대', '권한 위임과 성장의 선순환'],
    watch: '질문과 토론이 길어질 때는 결정 시점과 최소 실행안을 분명히 하십시오.',
    keywords: ['참여', '성장', '자율', '학습'],
  },
  EF: {
    name: '고성과 육성형 리더',
    subtitle: '높은 기준을 성장의 기회로 바꾸는 리더',
    summary: '높은 성과 기준을 유지하면서 구성원이 그 기준에 도달할 수 있도록 개발하는 조합입니다. 성과와 육성을 동시에 추구할 수 있지만, 리더의 기대 수준이 지나치게 높아 코칭이 지속적인 압박으로 느껴지지 않도록 주의해야 합니다.',
    strengths: ['성과와 역량개발의 동시 추구', '고성과자 성장 가속', '명확한 피드백과 도전 과제'],
    watch: '도전 과제의 난이도와 지원 수준을 함께 조정해 “성장”이 “과부하”가 되지 않게 하십시오.',
    keywords: ['고성과', '육성', '도전', '피드백'],
  },
};
const SITUATIONS = [
  { title: '위기 대응 · 즉각적 턴어라운드', keys: ['A', 'B'], desc: '속도를 확보하되 방향과 이유를 함께 제시해야 하는 상황' },
  { title: '조직 변화 · 새로운 방향 정립', keys: ['B', 'D'], desc: '비전을 제시하면서 현장의 참여와 수용성을 확보해야 하는 상황' },
  { title: '갈등 회복 · 팀 신뢰 재구축', keys: ['C', 'F'], desc: '감정과 관계를 회복하고 학습·성장으로 연결해야 하는 상황' },
  { title: '전문가 조직 · 자율적 실행', keys: ['D', 'E'], desc: '높은 기준을 유지하면서 실행 방법은 전문가에게 맡기는 상황' },
  { title: '단기 성과 · 높은 목표 달성', keys: ['E', 'A'], desc: '빠른 속도와 명확한 기준이 필요한 상황' },
  { title: '핵심인재 육성 · 역할 확장', keys: ['F', 'B'], desc: '개인의 성장과 조직의 장기 방향을 연결해야 하는 상황' },
];



// -------------------- V4 채점 엔진: 규준 백분위 환산 --------------------
// 사용자가 제공한 Leadership Style Profile 그래프의 원점수→Percentile point 위치를
// 픽셀 좌표로 역산한 앵커값이다. 현재 V4 설문은 각 스타일이 12회씩 노출되는 균형형 문항이므로,
// 선택 원점수를 그래프의 스타일별 raw scale 범위로 1차 투영한 뒤 구간 보간하여 백분위를 계산한다.
// 따라서 'Norm Raw'는 원 LSQ의 원점수 그 자체가 아니라, 현재 균형형 설문을 규준 그래프 축에 맞춘 등가 원점수다.
const NORM_TABLE = {
  A: { min:0,  max:10, points:{0:0,1:3,2:10,3:30,4:50,5:60,6:75,7:90,8:92,9:95,10:98} },
  B: { min:2,  max:10, points:{2:2,3:4,4:6,5:10,6:28,7:50,8:70,9:90,10:95} },
  C: { min:0,  max:9,  points:{0:0,1:3,2:10,3:30,4:50,5:70,6:90,7:95,8:97,9:98} },
  D: { min:1,  max:12, points:{1:1,2:3,3:4,4:7,5:10,6:20,7:33,8:60,9:75,10:90,11:97,12:99} },
  E: { min:1,  max:9,  points:{1:3,2:6,3:10,4:37,5:50,6:70,7:90,8:94,9:98} },
  F: { min:3,  max:12, points:{3:2,5:4,6:10,7:20,8:40,9:70,10:90,11:95,12:98} },
};

function normRawEquivalent_(key, raw, opportunityMax) {
  const n = NORM_TABLE[key];
  const ratio = opportunityMax > 0 ? Math.max(0, Math.min(1, Number(raw||0) / opportunityMax)) : 0;
  return n.min + ratio * (n.max - n.min);
}

function percentileFromNormRaw_(key, value) {
  const n = NORM_TABLE[key];
  const pts = Object.keys(n.points).map(Number).sort(function(a,b){return a-b;});
  const x = Math.max(pts[0], Math.min(pts[pts.length-1], Number(value||0)));
  if (n.points[x] !== undefined) return Number(n.points[x]);
  let lo = pts[0], hi = pts[pts.length-1];
  for (let i=0;i<pts.length-1;i++) {
    if (x > pts[i] && x < pts[i+1]) { lo=pts[i]; hi=pts[i+1]; break; }
  }
  if (x <= pts[0]) return Number(n.points[pts[0]]);
  if (x >= pts[pts.length-1]) return Number(n.points[pts[pts.length-1]]);
  const y0=Number(n.points[lo]), y1=Number(n.points[hi]);
  return Math.round((y0 + (x-lo)/(hi-lo)*(y1-y0))*10)/10;
}

function denseRanks_(rows, valueKey) {
  const vals = rows.map(function(r){return Number(r[valueKey]||0);}).sort(function(a,b){return b-a;});
  const unique=[]; vals.forEach(function(v){if(unique.indexOf(v)<0)unique.push(v);});
  const out={}; rows.forEach(function(r){out[r.key]=unique.indexOf(Number(r[valueKey]||0))+1;});
  return out;
}

function buildPercentileTiers_(sortedRows) {
  // Hay LSQ 해석문구의 '10 percentile points' 기준을 구조화:
  // 상위부터 내려가며 10점 이상 벌어지는 지점에서 계층을 나눈다.
  if (!sortedRows.length) return {dominant:[],backup:[],tiers:[]};
  const tiers=[]; let current=[sortedRows[0].key];
  for (let i=0;i<sortedRows.length-1;i++) {
    const gap = Number(sortedRows[i].pct) - Number(sortedRows[i+1].pct);
    if (gap >= 10) { tiers.push(current); current=[]; }
    current.push(sortedRows[i+1].key);
  }
  tiers.push(current);
  return { dominant:tiers[0]||[], backup:tiers[1]||[], tiers:tiers };
}



// v1.4.2: standalone embedded HTML removed; integrated Leadership_Index/Admin templates are used.
function setup() {
  const ss = getOrCreateSpreadsheet_();
  ensureResponseSheet_(ss);
  ensureHrNoteSheet_(ss);
  ensureSettingsSheet_(ss);
  migrateResponseIds_(ss);
  migrateScoringV4_(ss);
  ensureV43Defaults_(false);
  const key = String(PropertiesService.getScriptProperties().getProperty('ADMIN_ACCESS_KEY') || orbitLeadDefaultPassword_());
  Logger.log('응답 저장 스프레드시트: ' + ss.getUrl());
  Logger.log('관리자 페이지: ' + getAdminUrl_());
  Logger.log('관리자 접속키 설정 상태: ' + (key ? '설정됨' : '미설정'));
  Logger.log('설문 결과 메일 수신: ' + (orbitLeadDefaultEmail_()||'미설정') + ' / FULL');
  return { spreadsheetUrl:ss.getUrl(), adminAccessConfigured:!!key, adminUrl:getAdminUrl_(), notifyEmail:orbitLeadDefaultEmail_() };
}


/**
 * 관리자 접속 복구용 함수.
 * Apps Script 편집기에서 이 함수를 직접 실행하면 현재 프로젝트의 관리자 접속키를
 * ORBIT Script Properties에 설정된 관리자 접속키를 사용하고 현재 프로젝트 정보를 로그에 출력합니다.
 * 복구 후 관리자 설정에서 반드시 원하는 비밀번호로 다시 변경하세요.
 */
function repairAdminAccess() {
  const newKey = orbitLeadDefaultPassword_();
  if(!newKey) throw new Error('ORBIT_LEAD_ADMIN_PASSWORD가 설정되지 않았습니다. ORBIT HR Admin SSO를 사용하거나 Script Properties를 설정하세요.');
  const props = PropertiesService.getScriptProperties();
  props.setProperty('ADMIN_ACCESS_KEY', newKey);

  // 실제 저장 여부를 즉시 다시 읽어 검증한다.
  const stored = String(props.getProperty('ADMIN_ACCESS_KEY') || '');
  if (stored !== newKey) {
    throw new Error('ADMIN_ACCESS_KEY 저장 검증에 실패했습니다.');
  }

  let webAppUrl = '';
  try { webAppUrl = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  const info = {
    scriptId: ScriptApp.getScriptId(),
    webAppUrl: webAppUrl || '웹앱 배포가 없거나 URL을 가져오지 못했습니다.',
    adminUrl: webAppUrl ? webAppUrl + '?app=leadership-admin' : '배포 후 웹앱URL?app=leadership-admin',
    adminAccessConfigured: !!stored,
    keyLength: stored.length
  };

  Logger.log('=== 관리자 접속 복구 완료 ===');
  Logger.log('Script ID: ' + info.scriptId);
  Logger.log('이 프로젝트 웹앱 URL: ' + info.webAppUrl);
  Logger.log('관리자 URL: ' + info.adminUrl);
  Logger.log('관리자 접속키 설정 상태: ' + (info.adminAccessConfigured ? '설정됨' : '미설정'));
  Logger.log('※ 접속키 자체는 로그에 출력하지 않습니다. ORBIT HR Admin SSO 사용을 권장합니다.');
  return info;
}

/** 현재 프로젝트의 관리자 인증 상태만 확인하는 진단 함수. */
function diagnoseAdminAccess() {
  const props = PropertiesService.getScriptProperties();
  const stored = String(props.getProperty('ADMIN_ACCESS_KEY') || '');
  let webAppUrl = '';
  try { webAppUrl = ScriptApp.getService().getUrl() || ''; } catch (e) {}
  const info = {
    scriptId: ScriptApp.getScriptId(),
    webAppUrl: webAppUrl || '웹앱 배포가 없거나 URL을 가져오지 못했습니다.',
    adminUrl: webAppUrl ? webAppUrl + '?app=leadership-admin' : '배포 후 웹앱URL?app=leadership-admin',
    adminAccessConfigured: !!stored,
    keyLength: stored.length,
    responseSpreadsheetId: String(props.getProperty('RESPONSE_SPREADSHEET_ID') || '')
  };
  Logger.log(JSON.stringify(info, null, 2));
  return info;
}


/**
 * V4.6 결과 경험 업데이트.
 * 응답자 결과 페이지를 '평가'보다 '이해·활용·성장' 중심으로 재구성합니다.
 * 관리자 HR 정밀분석/관찰가이드는 그대로 유지합니다.
 */
function installV46() {
  const result = installV45();
  Logger.log('=== Leadership V4.6 Result Experience 적용 완료 ===');
  return result;
}

/** V4.5: 36번 문항 이후 명시적 제출 버튼 */
function installV45() {
  const result = installV441();
  Logger.log('=== Leadership V4.5 제출 플로우 적용 완료 ===');
  return result;
}

/**
 * V4.4.1 로고 핫픽스 설치.
 * 기존 데이터/설정은 유지하고 배포용 UI만 갱신합니다.
 */
function installV441() {
  const result = installV44();
  Logger.log('=== Leadership V4.4.1 로고 핫픽스 적용 완료 ===');
  Logger.log('메인/결과/관리자 화면의 LS 임시 마크를 브랜드 로고로 교체했습니다.');
  return result;
}

/** V4.4 설치/업데이트: V4.3 데이터·관리자·메일 설정을 유지하고 브랜드 UI를 적용합니다. */
function installV44() {
  const result = installV43();
  Logger.log('=== Leadership V4.4 브랜드 UI 적용 완료 ===');
  Logger.log('관리자 접속키 설정 상태: ' + (orbitLeadDefaultPassword_()?'설정됨':'미설정'));
  Logger.log('결과 수신 기본 이메일: ' + (orbitLeadDefaultEmail_()||'미설정'));
  return result;
}

/** V4.3 업그레이드: 초기 관리자키와 결과메일 기본값을 확실히 적용합니다. */
function installV43() {
  ensureV43Defaults_(true);
  const ss=getOrCreateSpreadsheet_();
  Logger.log('=== Leadership V4.3 설치 완료 ===');
  Logger.log('관리자 URL: ' + getAdminUrl_());
  Logger.log('관리자 접속키 설정 상태: ' + (orbitLeadDefaultPassword_()?'설정됨':'미설정'));
  Logger.log('결과 수신 이메일: ' + (orbitLeadDefaultEmail_()||'미설정') + ' / FULL');
  Logger.log('Google Sheet: ' + ss.getUrl());
  return {adminUrl:getAdminUrl_(),adminPasswordConfigured:!!orbitLeadDefaultPassword_(),notifyEmail:orbitLeadDefaultEmail_(),spreadsheetUrl:ss.getUrl()};
}

function getAdminUrl_(){
  let u=''; try{u=ScriptApp.getService().getUrl()||'';}catch(e){}
  return u ? u + '?page=admin' : '웹앱 배포 후 배포URL?page=admin';
}

function ensureV43Defaults_(force) {
  const props=PropertiesService.getScriptProperties();
  if(!force && props.getProperty(V43_MIGRATION_KEY)==='1') return;
  const ss=getOrCreateSpreadsheet_();
  const sh=ensureSettingsSheet_(ss);
  const email=orbitLeadDefaultEmail_(), key=orbitLeadDefaultPassword_();
  const current=getSettingsRowsRaw_(sh);
  if(email && !String(current.NOTIFY_EMAILS||'').trim()) setSetting_(sh,'NOTIFY_EMAILS',email);
  if(!String(current.NOTIFY_MODE||'').trim()) setSetting_(sh,'NOTIFY_MODE','FULL');
  if(email && !String(current.ADMIN_EMAILS||'').trim()) setSetting_(sh,'ADMIN_EMAILS',email);
  if(key && !String(props.getProperty('ADMIN_ACCESS_KEY')||'').trim()) props.setProperty('ADMIN_ACCESS_KEY',key);
  props.setProperty(V43_MIGRATION_KEY,'1');
}
function getSettingsRowsRaw_(sh){
  const vals=sh.getDataRange().getValues(),o={};
  for(let i=1;i<vals.length;i++)o[String(vals[i][0]||'')]=String(vals[i][1]||'');
  return o;
}

/** 편집기에서 직접 메일 권한/발송을 확인할 수 있는 테스트 함수. */
function testResultEmail() {
  ensureV43Defaults_(false);
  const quota=MailApp.getRemainingDailyQuota();
  const settings=getSettings_();
  const target=String(settings.NOTIFY_EMAILS||orbitLeadDefaultEmail_()||'').split(',').map(function(x){return x.trim();}).filter(String)[0];
  if(!target) throw new Error('결과 수신 이메일이 설정되지 않았습니다.');
  MailApp.sendEmail({
    to:target,
    subject:'[Leadership V4.3] 결과 메일 테스트',
    body:'Leadership Style Profile V4.3 결과 메일 테스트입니다. 이 메일을 받았다면 MailApp 권한과 수신 설정이 정상입니다.',
    htmlBody:'<div style="font-family:Arial,sans-serif;padding:24px"><h2>Leadership V4.3 메일 테스트</h2><p>이 메일을 받았다면 <b>설문 결과 메일 발송 권한과 수신 설정이 정상</b>입니다.</p><p>남은 일일 발송 한도: '+quota+'</p></div>',
    name:'Leadership Style Profile'
  });
  Logger.log('테스트 메일 발송 완료: '+target+' / 남은 한도 '+MailApp.getRemainingDailyQuota());
  return true;
}

function getSurveyDefinition() {
  const questions = buildQuestions_();
  const opportunities = getOpportunities_();
  const styles = STYLE_KEYS.map(function(key) {
    const s = STYLES[key];
    return { key:key, name:s.name, short:s.short, english:s.english, keyword:s.keyword, color:s.color };
  });
  const settings = getSettings_();
  return {
    title: settings.SURVEY_TITLE || CONFIG.SURVEY_TITLE,
    version: CONFIG.VERSION,
    questionCount: questions.length,
    questions: questions,
    opportunities: opportunities,
    styles: styles,
    privacy: {
      retentionPeriod: settings.RETENTION_PERIOD || CONFIG.RETENTION_PERIOD,
      companyName: settings.COMPANY_NAME || '',
      emailDomain: settings.ALLOWED_EMAIL_DOMAIN || ''
    }
  };
}

function submitSurvey(payload) {
  validatePayload_(payload);
  const quality = buildResponseQuality_(payload.answers, Number(payload.durationSec || 0));
  const report = analyzeAnswers_(payload.answers);
  report.responseQuality = quality;
  const responseId = Utilities.getUuid();
  let saved = false;
  let storageMessage = '';
  try {
    saveResponse_(responseId, payload, report, quality);
    saved = true;
  } catch (err) {
    console.error(err);
    storageMessage = '분석 결과는 정상 생성되었지만 응답 저장에 실패했습니다: ' + (err && err.message ? err.message : err);
  }
  let notification={sent:false,recipients:[],error:''};
  try { notification=sendAdminNotification_(responseId,payload,report,quality); }
  catch(mailErr){ console.error(mailErr); notification={sent:false,recipients:[],error:(mailErr&&mailErr.message?mailErr.message:String(mailErr))}; }
  // 중요: 직원 화면에는 HR 정밀분석/관리메모를 절대 반환하지 않는다.
  return {
    responseId: responseId,
    respondent: {
      name: String(payload.name || '').trim(),
      department: String(payload.department || '').trim(),
      position: String(payload.position || '').trim(),
    },
    saved: saved,
    storageMessage: storageMessage,
    notification: notification,
    report: report,
  };
}

function buildQuestions_() {
  const cursor = {A:0,B:0,C:0,D:0,E:0,F:0};
  return PAIR_SCHEDULE.map(function(pair, index) {
    const left = pair[0], right = pair[1];
    const leftText = STYLE_STATEMENTS[left][cursor[left]++];
    const rightText = STYLE_STATEMENTS[right][cursor[right]++];
    return { id:index+1, opt1:{text:leftText,cat:left}, opt2:{text:rightText,cat:right} };
  });
}

function getOpportunities_() {
  const out = {A:0,B:0,C:0,D:0,E:0,F:0};
  PAIR_SCHEDULE.forEach(function(pair){ out[pair[0]]++; out[pair[1]]++; });
  return out;
}

function validatePayload_(payload) {
  if (!payload || typeof payload !== 'object') throw new Error('응답 데이터가 없습니다.');
  ['name','department','position','email'].forEach(function(k){
    if (!String(payload[k] || '').trim()) throw new Error('이름, 부서, 직급/직책, 회사 이메일을 모두 입력해 주세요.');
  });
  const email = String(payload.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('이메일 주소 형식을 확인해 주세요.');
  const settings = getSettings_();
  const domain = String(settings.ALLOWED_EMAIL_DOMAIN || '').trim().replace(/^@/,'').toLowerCase();
  if (domain && email.split('@').pop().toLowerCase() !== domain) throw new Error('@' + domain + ' 회사 이메일을 입력해 주세요.');
  if (!payload.consent) throw new Error('개인정보 수집 및 이용 동의가 필요합니다.');
  if (!payload.acknowledged) throw new Error('결과 활용 안내 확인이 필요합니다.');
  if (!Array.isArray(payload.answers) || payload.answers.length !== PAIR_SCHEDULE.length) throw new Error('36문항 응답을 확인해 주세요.');
  payload.answers.forEach(function(answer,index){
    if (STYLE_KEYS.indexOf(answer) === -1) throw new Error((index+1)+'번 문항의 응답이 올바르지 않습니다.');
    const pair = PAIR_SCHEDULE[index];
    if (answer !== pair[0] && answer !== pair[1]) throw new Error((index+1)+'번 문항의 선택값이 문항 구성과 일치하지 않습니다.');
  });
}

function buildResponseQuality_(answers, durationSec) {
  // Q1~15와 Q16~30은 같은 스타일쌍을 좌우 순서만 바꿔 한 번 더 제시한다.
  let same = 0;
  const comparisons = 15;
  for (let i=0;i<comparisons;i++) if (answers[i] === answers[i+15]) same++;
  const consistencyPct = Math.round(same / comparisons * 100);
  const speedFlag = durationSec > 0 && durationSec < 90;
  const consistencyFlag = consistencyPct < 60;
  let status = '일반';
  let note = '반복 비교의 선택이 비교적 안정적으로 나타났습니다. 결과는 자기보고식 경향 참고자료로 해석하세요.';
  if (speedFlag || consistencyFlag) {
    status = '해석 시 참고';
    const bits=[];
    if (speedFlag) bits.push('응답 시간이 매우 짧았습니다');
    if (consistencyFlag) bits.push('반복 스타일쌍에서 선택 변동이 비교적 컸습니다');
    note = bits.join(' · ') + '. 결과를 무효로 판단하는 기준은 아니며, 관리자 면담이나 실제 행동 관찰과 함께 확인하는 것이 좋습니다.';
  }
  return { consistencyPct:consistencyPct, repeatedMatches:same, repeatedTotal:comparisons, durationSec:Math.round(durationSec||0), status:status, note:note };
}

function analyzeAnswers_(answers) {
  const opportunities = getOpportunities_();
  const raw = {A:0,B:0,C:0,D:0,E:0,F:0};
  answers.forEach(function(a){raw[a]++;});

  let scoreRows = STYLE_KEYS.map(function(key){
    const selectionPct = Math.round(raw[key]/opportunities[key]*1000)/10;
    const normRaw = Math.round(normRawEquivalent_(key, raw[key], opportunities[key])*10)/10;
    const pct = percentileFromNormRaw_(key, normRaw);
    return {
      key:key,
      raw:raw[key],
      max:opportunities[key],
      selectionPct:selectionPct,
      normRaw:normRaw,
      pct:pct,
      percentile:pct,
      level:levelOf_(pct)
    };
  });

  const rawRanks=denseRanks_(scoreRows,'raw');
  const pctRanks=denseRanks_(scoreRows,'pct');
  scoreRows.forEach(function(r){
    r.rawRank=rawRanks[r.key];
    r.percentileRank=pctRanks[r.key];
    r.rankDelta=r.rawRank-r.percentileRank;
  });

  const orderIndex={A:0,B:1,C:2,D:3,E:4,F:5};
  scoreRows.sort(function(a,b){
    return (b.pct-a.pct)||(b.raw-a.raw)||(orderIndex[a.key]-orderIndex[b.key]);
  });

  const scoreMap={}; scoreRows.forEach(function(r){scoreMap[r.key]=r.pct;});
  const tierInfo=buildPercentileTiers_(scoreRows);
  let dominantKeys=tierInfo.dominant.slice();
  let backupKeys=tierInfo.backup.slice();

  const noClearSeparation = tierInfo.tiers.length===1;
  if (noClearSeparation) {
    const topPct=scoreRows[0].pct;
    dominantKeys=scoreRows.filter(function(r){return Math.abs(r.pct-topPct)<0.0001;}).map(function(r){return r.key;});
    backupKeys=[];
  }

  const topTwo=scoreRows.slice(0,2).map(function(r){return r.key;});
  const lowTwo=scoreRows.slice().reverse().slice(0,2).map(function(r){return r.key;});
  const pairKey=getPairKey_(topTwo[0],topTwo[1]);
  const profile=(dominantKeys.length>=3 || noClearSeparation)?multiStyleProfile_():PAIR_PROFILES[pairKey];

  const details=STYLE_KEYS.map(function(key){
    const s=STYLES[key],row=scoreRows.find(function(x){return x.key===key;}),pct=scoreMap[key];
    return {
      key:key,name:s.name,short:s.short,english:s.english,keyword:s.keyword,color:s.color,
      score:pct,percentile:pct,raw:row.raw,max:row.max,normRaw:row.normRaw,selectionPct:row.selectionPct,
      rawRank:row.rawRank,percentileRank:row.percentileRank,rankDelta:row.rankDelta,
      level:levelOf_(pct),narrative:getDetailNarrative_(key,pct),strength:s.strength,risk:s.risk,
      bestFor:s.bestFor,overuse:s.overuse,underuse:s.underuse,phrase:s.phrase,actions:s.actions
    };
  });

  const rangeCount=scoreRows.filter(function(r){return r.pct>=40;}).length;
  const pcts=scoreRows.map(function(r){return r.pct;});
  const spread=Math.round((Math.max.apply(null,pcts)-Math.min.apply(null,pcts))*10)/10;
  const situations=SITUATIONS.map(function(sit){
    const avg=sit.keys.reduce(function(sum,key){return sum+scoreMap[key];},0)/sit.keys.length;
    const fit=round5_(avg);
    return {title:sit.title,keys:sit.keys,desc:sit.desc,score:fit,label:fit>=60?'현재 익숙한 편':fit>=40?'상황적 활용 가능':'의식적 전환 필요'};
  });

  return {
    generatedAt:new Date().toISOString(),
    scoringEngine:'PERCENTILE_NORM_V4',
    scores:scoreRows,scoreMap:scoreMap,
    dominantKeys:dominantKeys,backupKeys:backupKeys,
    topTwo:topTwo,lowTwo:lowTwo,rangeCount:rangeCount,spread:spread,
    profile:profile,details:details,
    percentileTiers:tierInfo.tiers,
    noClearSeparation:noClearSeparation,
    integratedInsights:getIntegratedInsights_(scoreMap),situations:situations,
    dominantGrowth:dominantKeys.map(function(key){return {key:key,name:STYLES[key].short,overuse:STYLES[key].overuse,actions:STYLES[key].actions};}),
    development:lowTwo.map(function(key){return {key:key,name:STYLES[key].short,underuse:STYLES[key].underuse,phrase:STYLES[key].phrase};}),
    notes:{
      score:'최종 점수는 단순 선택비율이 아니라 스타일별 규준곡선으로 환산한 백분위 점수입니다. 선택 원점수 → 규준 등가 원점수 → 백분위 순으로 계산하며, 따라서 원점수 순위와 최종 순위가 달라질 수 있습니다.',
      norm:'현재 설문은 6개 스타일을 각 12회씩 제시하도록 재균형화한 버전입니다. 따라서 Norm Raw는 제공된 LSQ 그래프 축에 현재 선택비율을 투영한 “규준 등가 원점수”이며, 원본 Hay LSQ의 원점수와 동일한 값은 아닙니다.',
      dominant:'Dominant/Backup은 원점수가 아니라 백분위 기준으로 정합니다. 상위 점수군 사이에 10 percentile point 이상 차이가 나는 지점을 기준으로 Dominant와 Backup 계층을 나눕니다.',
      interpretation:'본 결과는 자기보고식 강제선택 응답을 바탕으로 한 리더십 행동 경향 참고자료입니다. 개인의 능력·인성·성과·채용·승진·배치 적합성을 단독으로 판정하는 자료로 사용하지 마십시오.'
    }
  };
}

function levelOf_(pct){
  pct=Number(pct||0);
  if(pct>=90)return '매우 높은 백분위';
  if(pct>=75)return '높은 백분위';
  if(pct>=40)return '중간 백분위';
  if(pct>=15)return '낮은 백분위';
  return '매우 낮은 백분위';
}
function round5_(v){return Math.round(v/5)*5;}
function getPairKey_(a,b){return [a,b].sort().join('');}
function multiStyleProfile_(){return {name:'멀티스타일 리더',subtitle:'여러 행동 방식을 비슷한 수준으로 사용하는 리더',summary:'최고점 스타일이 여러 개로 분산되어 특정 한 방식에 강하게 고정되기보다 상황에 따라 접근을 바꾸는 경향이 나타납니다. 이 경우 중요한 것은 “다양성 자체”보다 어떤 상황에서 어떤 스타일로 전환하는지 기준을 명확히 하는 것입니다.',strengths:['상황 변화에 대한 유연성','다양한 팀과의 상호작용','한 가지 방식에 대한 과도한 의존 감소'],watch:'구성원이 리더의 기준을 예측하기 어렵지 않도록 전환 이유와 의사결정 원칙을 설명하십시오.',keywords:['유연성','다양성','상황 전환','행동 폭']};}
function getDetailNarrative_(key,pct){const s=STYLES[key];if(pct>=75)return s.short+' 스타일이 매우 선명합니다. 평소에도 자연스럽게 이 방식을 선택할 가능성이 높습니다. 강점은 빠르게 체감되지만, 상황과 무관하게 반복 사용하면 과사용 리스크가 커질 수 있습니다.';if(pct>=58)return s.short+' 스타일이 주요한 행동 자원으로 나타납니다. 관련 상황에서 비교적 편안하게 사용할 가능성이 높으며, 다른 상위 스타일과 결합될 때 실제 리더십 색깔이 결정됩니다.';if(pct>=42)return s.short+' 스타일을 필요에 따라 사용할 수 있는 범위로 보입니다. 주도 성향은 아니지만 상황이 요구하면 충분히 꺼내 쓸 수 있는 보조 자원입니다.';if(pct>=25)return s.short+' 스타일은 평소 우선 선택지는 아닐 가능성이 큽니다. 관련 상황에서 의식적으로 행동을 설계하면 리더십 폭을 넓히는 데 도움이 됩니다.';return s.short+' 스타일은 현재 응답 패턴에서 드물게 선택되었습니다. 이 방식이 약점이라는 의미는 아니며, 해당 상황에서 다른 리더십 방식을 먼저 사용하는 경향이 강하다는 뜻입니다.';}
function getIntegratedInsights_(scores){function avg(keys){return keys.reduce(function(sum,k){return sum+scores[k];},0)/keys.length;}function band(v,h,m,l){return v>=60?h:(v>=40?m:l);}const execution=avg(['A','E']),direction=avg(['B','D']),relationship=avg(['C','F']),autonomy=avg(['D','F']),performanceGrowth=avg(['E','F']);return [
{title:'의사결정 & 실행 속도',text:band(execution,'긴급도와 결과 기준을 빠르게 잡는 편입니다. 속도가 강점이지만, 비긴급 사안까지 동일한 압력으로 다루지 않도록 상황을 구분하는 것이 중요합니다.','상황에 따라 직접 결정과 숙의를 오갈 수 있는 편입니다. 실행이 지연될 때는 결정 시점과 책임자를 먼저 명확히 하면 강점이 살아납니다.','즉시 결정하기보다 충분한 맥락·참여·관계를 확인하는 경향이 있습니다. 위기 상황에서는 의도적으로 기한과 우선순위를 더 선명하게 제시할 필요가 있습니다.')},
{title:'방향 제시 & 변화관리',text:band(direction,'큰 방향을 설명하고 구성원의 참여를 끌어내는 성향이 강합니다. 변화 과제에서 “왜”와 “어떻게”를 연결하는 데 유리합니다.','방향 제시와 의견 수렴을 상황에 따라 사용할 수 있습니다. 변화가 길어질수록 반복적으로 목표의 의미를 재정렬하는 것이 효과적입니다.','큰 그림보다 당장의 실행·관계·성과에 먼저 집중할 수 있습니다. 변화 초기에는 목표의 이유와 최종 모습을 의도적으로 설명하는 것이 도움이 됩니다.')},
{title:'관계 & 신뢰 형성',text:band(relationship,'정서적 안정과 개인의 성장을 중요하게 다루는 편입니다. 신뢰가 필요한 1:1, 갈등 회복, 온보딩과 육성 상황에서 강점이 큽니다.','관계 지원과 과제 중심 접근을 균형 있게 사용할 수 있습니다. 성과 피드백 뒤에 감정 상태와 필요한 지원을 확인하면 관계적 신뢰가 더 안정적으로 유지됩니다.','관계보다 방향·속도·성과를 우선하기 쉽습니다. 긴장도가 높은 시기에는 업무 진행률만큼 팀의 부담과 갈등 신호를 정기적으로 확인하십시오.')},
{title:'자율성 & 참여',text:band(autonomy,'구성원이 스스로 생각하고 결정하는 과정을 중요하게 보는 편입니다. 숙련된 팀에서는 위임과 참여가 강한 몰입을 만들 수 있습니다.','사안에 따라 참여와 직접 지시를 조절할 수 있습니다. 의사결정권의 범위를 사전에 정하면 구성원의 혼란을 줄일 수 있습니다.','리더가 방향과 기준을 선명하게 정하는 방식을 더 편하게 느낄 수 있습니다. 전문성이 높은 구성원에게는 해결 방법까지 정해주기보다 결과 기준만 제시해보십시오.')},
{title:'성과 & 성장의 균형',text:band(performanceGrowth,'높은 기준을 제시하면서 사람을 성장시키는 방향을 함께 볼 가능성이 높습니다. 도전 과제와 지원 수준이 균형을 이루면 강한 육성형 성과 문화가 만들어질 수 있습니다.','성과 기준과 개발 지원을 상황에 따라 선택합니다. 단기 목표가 끝난 뒤 반드시 학습 포인트를 회고하면 두 영역이 더 잘 연결됩니다.','높은 목표를 강하게 밀거나 장기 코칭하는 방식 모두 우선순위가 낮을 수 있습니다. 기대 기준과 성장 피드백을 각각 명시적으로 설계하면 리더십 범위를 넓힐 수 있습니다.')}
];}

// -------------------- 관리자 인증 --------------------
function adminLogin(accessKey){
  const settings=getSettings_();
  const active=String(Session.getActiveUser().getEmail()||'').toLowerCase();
  const allowed=String(settings.ADMIN_EMAILS||'').split(',').map(function(x){return x.trim().toLowerCase();}).filter(String);
  const stored=String(PropertiesService.getScriptProperties().getProperty('ADMIN_ACCESS_KEY')||'');
  const emailOk=active && allowed.indexOf(active)>=0;
  const keyOk=stored && String(accessKey||'').trim()===stored;
  if(!emailOk && !keyOk) throw new Error('관리자 인증에 실패했습니다. ORBIT HR Admin SSO를 사용하거나 독립 관리자 접속키 설정을 확인해 주세요.');
  const token=Utilities.getUuid().replace(/-/g,'');
  orbitPutAuxSession_('LEAD_ADMIN',token,active||'KEY_LOGIN',21600);
  return {token:token,adminEmail:active||'접속키 인증',companyName:settings.COMPANY_NAME||'',surveyTitle:settings.SURVEY_TITLE||CONFIG.SURVEY_TITLE};
}
function assertAdmin_(token){if(!token||!orbitGetAuxSession_('LEAD_ADMIN',token))throw new Error('관리자 세션이 만료되었습니다. 다시 로그인해 주세요.');return true;}
function adminLogout(token){if(token)orbitRemoveAuxSession_('LEAD_ADMIN',token);return true;}

function adminGetDashboard(token){assertAdmin_(token);const rows=getResponseObjects_(false);const analytics=buildOrgAnalytics_(rows);return {kpi:{total:rows.length,thisMonth:countThisMonth_(rows),departments:unique_(rows.map(function(r){return r.department;})).length,qualityReview:rows.filter(function(r){return r.qualityStatus==='해석 시 참고';}).length},analytics:analytics,recent:rows.slice().sort(function(a,b){return new Date(b.timestamp)-new Date(a.timestamp);}).slice(0,8),spreadsheetUrl:getOrCreateSpreadsheet_().getUrl()};}
function adminGetResponses(token){assertAdmin_(token);return getResponseObjects_(false).sort(function(a,b){return new Date(b.timestamp)-new Date(a.timestamp);});}
function adminGetTrash(token){assertAdmin_(token);return getResponseObjects_(true).filter(function(r){return r.status==='DELETED';}).sort(function(a,b){return new Date(b.deletedAt||b.timestamp)-new Date(a.deletedAt||a.timestamp);});}
function adminGetOrgAnalytics(token){assertAdmin_(token);return buildOrgAnalytics_(getResponseObjects_(false));}

function adminGetResponseDetail(token,responseId){
  assertAdmin_(token);
  const row=findResponseById_(responseId); if(!row)throw new Error('응답을 찾을 수 없습니다.');
  const answers=JSON.parse(row.answersJson||'[]');
  const report=analyzeAnswers_(answers);
  report.responseQuality={consistencyPct:Number(row.consistency||0),durationSec:Number(row.durationSec||0),status:row.qualityStatus||'일반',note:buildQualityNoteFromRow_(row)};
  const respondent={id:row.id,timestamp:row.timestamp,name:row.name,department:row.department,position:row.position,email:row.email,status:row.status};
  const hrAnalysis=buildHrAnalysis_(report,respondent);
  const memo=getHrMemo_(responseId);
  return {respondent:respondent,report:report,hrAnalysis:hrAnalysis,memo:memo};
}

function buildHrAnalysis_(report,person){
  const s=report.scoreMap;
  function avg(keys){return Math.round(keys.reduce(function(sum,k){return sum+s[k];},0)/keys.length);}
  function band(v,hi,mid,lo){return v>=60?hi:(v>=40?mid:lo);}
  const cards=[
    {title:'종합 프로파일',interpretation:report.profile.summary,observe:'프로필 설명과 실제 업무 행동이 일치하는지 최근 2~3개의 구체적 사례로 확인합니다.'},
    {title:'업무수행 · 실행관리',interpretation:band(avg(['A','E']),'기한·기준·성과를 선명하게 두고 실행 속도를 끌어올리는 행동이 비교적 자연스러울 수 있습니다.','직접 통제와 자율적 실행을 상황에 맞춰 오갈 가능성이 있습니다.','속도보다 맥락·참여·관계를 먼저 확인할 수 있습니다.'),observe:'긴급 업무와 일반 업무에서 지시 강도가 실제로 달라지는지, 마감 직전 개입 방식은 어떤지 관찰합니다.'},
    {title:'협업 · 커뮤니케이션',interpretation:band(avg(['C','D']),'관계와 참여를 통해 의견을 모으고 수용성을 높이는 방식이 익숙할 수 있습니다.','관계 중심과 과제 중심 커뮤니케이션을 혼합해서 사용할 가능성이 있습니다.','회의·협업에서 관계보다 방향·성과 기준을 우선할 가능성이 있습니다.'),observe:'반대 의견이 나왔을 때 듣는 시간, 결론 방식, 갈등 후 후속 대화를 확인합니다.'},
    {title:'방향제시 · 변화관리',interpretation:band(avg(['B','D']),'변화의 이유와 방향을 설명하고 구성원의 참여를 만드는 행동이 강하게 나타날 수 있습니다.','방향 제시와 현장 의견 수렴을 필요에 따라 조절할 수 있습니다.','큰 그림 설명보다 즉시 실행이나 개별 과제에 먼저 초점을 둘 수 있습니다.'),observe:'변화 공지 시 “왜/무엇/어떻게”를 얼마나 명확히 설명하는지와 현장 피드백 반영 여부를 확인합니다.'},
    {title:'위임 · 자율성',interpretation:band(avg(['D','F']),'구성원의 판단과 성장 기회를 고려해 권한을 넘기는 방식이 비교적 자연스러울 수 있습니다.','업무 숙련도에 따라 직접 개입과 위임을 조절할 가능성이 있습니다.','결과 기준뿐 아니라 실행 방법까지 리더가 직접 정하는 경향이 나타날 수 있습니다.'),observe:'숙련된 구성원과 주니어에게 위임 범위가 어떻게 다른지, 실패 후 권한을 회수하는 패턴이 있는지 확인합니다.'},
    {title:'피드백 · 코칭',interpretation:band(avg(['F','C']),'피드백에서 성장과 정서적 수용성을 함께 고려할 가능성이 높습니다.','상황에 따라 직접 피드백과 코칭 질문을 혼합할 수 있습니다.','개발 대화보다 결과와 기준을 바로 전달하는 방식이 더 익숙할 수 있습니다.'),observe:'1:1에서 질문 비중, 피드백 후 다음 행동 합의, 구성원 스스로 대안을 말하게 하는지 확인합니다.'},
    {title:'동기부여 · 관계관리',interpretation:band(avg(['B','C','F']),'의미·관계·성장을 연결하여 동기를 높이는 접근을 활용할 가능성이 있습니다.','성과와 관계 요인을 균형 있게 고려할 수 있습니다.','명확한 기준과 결과를 통한 동기부여가 상대적으로 익숙할 수 있습니다.'),observe:'구성원별 동기요인을 다르게 다루는지, 인정·칭찬이 구체적 행동과 연결되는지 확인합니다.'},
    {title:'갈등 · 압박상황',interpretation:band(avg(['A','E']),'압박 상황에서 결론·기준·속도를 빠르게 높일 가능성이 있습니다.','갈등 강도에 따라 직접 개입과 조율을 오갈 수 있습니다.','압박 상황에서도 합의나 관계 회복을 우선할 가능성이 있습니다.'),observe:'문제 발생 직후 말투·의사결정 집중도·사후 회고 여부를 실제 사례로 확인합니다.'},
    {title:'강점 과사용 위험',interpretation:report.dominantKeys.map(function(k){return STYLES[k].short+': '+STYLES[k].overuse;}).join(' / '),observe:'주도 스타일이 효과적이지 않은 상황에서도 반복되는지, 팀원이 보완 행동을 요청한 사례가 있는지 확인합니다.'},
    {title:'성장 · 육성 포인트',interpretation:report.lowTwo.map(function(k){return STYLES[k].short+': '+STYLES[k].underuse;}).join(' / '),observe:'낮은 스타일이 필요한 상황을 하나 정해 4~6주 동안 행동 실험을 하고, 구성원 피드백과 결과를 기록합니다.'},
  ];
  return {summary:person.name+'님의 결과는 HR 판단의 결론이 아니라 면담·관찰을 위한 가설 자료입니다. 아래 항목은 실제 사례와 함께 확인해야 합니다.',cards:cards,quality:report.responseQuality};
}

function adminSaveHrMemo(token,responseId,memo){assertAdmin_(token);if(!findResponseById_(responseId))throw new Error('응답을 찾을 수 없습니다.');const ss=getOrCreateSpreadsheet_(),sheet=ensureHrNoteSheet_(ss),headers=getHeaders_(sheet),map=headerMap_(headers),rows=sheet.getDataRange().getValues();let rowNum=0;for(let i=1;i<rows.length;i++){if(String(rows[i][map['Response ID']]||'')===responseId){rowNum=i+1;break;}}const active=String(Session.getActiveUser().getEmail()||'')||'ADMIN';const vals=[responseId,String(memo.observationFacts||''),String(memo.employeeStatement||''),String(memo.hrInterpretation||''),String(memo.followUpAction||''),String(memo.nextReviewDate||''),new Date(),active];if(rowNum)sheet.getRange(rowNum,1,1,vals.length).setValues([vals]);else sheet.appendRow(vals);return getHrMemo_(responseId);}
function adminSoftDeleteResponse(token,responseId){assertAdmin_(token);updateResponseStatus_(responseId,'DELETED',new Date());return true;}
function adminRestoreResponse(token,responseId){assertAdmin_(token);updateResponseStatus_(responseId,'ACTIVE','');return true;}
function adminPermanentDeleteResponse(token,responseId){assertAdmin_(token);const ss=getOrCreateSpreadsheet_(),sheet=ensureResponseSheet_(ss),headers=getHeaders_(sheet),map=headerMap_(headers),vals=sheet.getDataRange().getValues();for(let i=vals.length-1;i>=1;i--){if(String(vals[i][map['ID']]||'')===responseId){sheet.deleteRow(i+1);break;}}const note=ensureHrNoteSheet_(ss),nvals=note.getDataRange().getValues(),nmap=headerMap_(getHeaders_(note));for(let i=nvals.length-1;i>=1;i--){if(String(nvals[i][nmap['Response ID']]||'')===responseId)note.deleteRow(i+1);}return true;}

function adminGetSettings(token){assertAdmin_(token);const s=getSettings_();s.SPREADSHEET_URL=getOrCreateSpreadsheet_().getUrl();s.DEFAULT_PASSWORD_ACTIVE=String(PropertiesService.getScriptProperties().getProperty('ADMIN_ACCESS_KEY')||'')===DEFAULT_ADMIN_PASSWORD;s.MAIL_QUOTA=MailApp.getRemainingDailyQuota();return s;}
function adminSaveSettings(token,input){assertAdmin_(token);const allowed=['COMPANY_NAME','SURVEY_TITLE','RETENTION_PERIOD','ALLOWED_EMAIL_DOMAIN','ADMIN_EMAILS','NOTIFY_EMAILS','NOTIFY_MODE','MIN_GROUP_SIZE'];const ss=getOrCreateSpreadsheet_(),sheet=ensureSettingsSheet_(ss);allowed.forEach(function(k){if(Object.prototype.hasOwnProperty.call(input,k))setSetting_(sheet,k,String(input[k]||''));});return adminGetSettings(token);}
function adminChangeAccessKey(token,newKey){assertAdmin_(token);newKey=String(newKey||'').trim();if(newKey.length<8)throw new Error('관리자 접속키는 8자 이상으로 설정해 주세요.');PropertiesService.getScriptProperties().setProperty('ADMIN_ACCESS_KEY',newKey);return true;}
function adminSendTestEmail(token){assertAdmin_(token);const s=getSettings_(),emails=String(s.NOTIFY_EMAILS||DEFAULT_NOTIFY_EMAIL).split(',').map(function(x){return x.trim();}).filter(String);if(!emails.length)throw new Error('결과 수신 이메일이 설정되어 있지 않습니다.');MailApp.sendEmail({to:emails.join(','),subject:'[Leadership V4.3] 관리자 테스트 메일',body:'Leadership Style Profile 관리자 결과메일 테스트입니다.',htmlBody:'<div style="font-family:Arial,sans-serif;padding:24px"><h2>Leadership V4.3 관리자 테스트</h2><p>결과 메일 수신 설정이 정상입니다.</p></div>',name:'Leadership Style Profile'});return {sent:true,message:'테스트 메일을 보냈습니다: '+emails.join(', ')};}

// -------------------- 조직 통계 --------------------
function buildOrgAnalytics_(rows){
  const active=rows.filter(function(r){return r.status!=='DELETED';});
  const avgs={A:0,B:0,C:0,D:0,E:0,F:0};
  STYLE_KEYS.forEach(function(k){avgs[k]=active.length?Math.round(active.reduce(function(sum,r){return sum+Number(r.scores[k]||0);},0)/active.length):0;});
  const dominantCounts=countBy_(active.map(function(r){return r.dominant||'없음';}));
  const profileCounts=countBy_(active.map(function(r){return r.profile||'미분류';}));
  const qualityCounts=countBy_(active.map(function(r){return r.qualityStatus||'일반';}));
  const rangeCounts={'1–2개':0,'3–4개':0,'5–6개':0};active.forEach(function(r){const n=Number(r.range||0);if(n<=2)rangeCounts['1–2개']++;else if(n<=4)rangeCounts['3–4개']++;else rangeCounts['5–6개']++;});
  const settings=getSettings_();const minN=Math.max(1,Number(settings.MIN_GROUP_SIZE||3));
  const byDept={};active.forEach(function(r){(byDept[r.department]=byDept[r.department]||[]).push(r);});
  const departments=Object.keys(byDept).sort().map(function(name){const list=byDept[name],scores={};STYLE_KEYS.forEach(function(k){scores[k]=Math.round(list.reduce(function(sum,r){return sum+Number(r.scores[k]||0);},0)/list.length);});return {name:name,count:list.length,scores:list.length>=minN?scores:null,hidden:list.length<minN};});
  const recentMonths={};active.forEach(function(r){const d=new Date(r.timestamp);if(!isNaN(d)){const key=Utilities.formatDate(d,Session.getScriptTimeZone()||'Asia/Seoul','yyyy-MM');recentMonths[key]=(recentMonths[key]||0)+1;}});
  return {total:active.length,averageScores:avgs,dominantCounts:dominantCounts,profileCounts:profileCounts,qualityCounts:qualityCounts,rangeCounts:rangeCounts,departments:departments,minGroupSize:minN,monthly:recentMonths};
}
function countBy_(arr){const o={};arr.forEach(function(x){o[x]=(o[x]||0)+1;});return o;}
function unique_(arr){return Array.from(new Set(arr.filter(Boolean)));}
function countThisMonth_(rows){const now=new Date(),y=now.getFullYear(),m=now.getMonth();return rows.filter(function(r){const d=new Date(r.timestamp);return d.getFullYear()===y&&d.getMonth()===m;}).length;}

// -------------------- 저장 구조 --------------------
const RESPONSE_HEADERS=['ID','Timestamp','Name','Department','Position','Email',
'A Raw','B Raw','C Raw','D Raw','E Raw','F Raw',
'A Norm Raw','B Norm Raw','C Norm Raw','D Norm Raw','E Norm Raw','F Norm Raw',
'A Score','B Score','C Score','D Score','E Score','F Score',
'A Raw Rank','B Raw Rank','C Raw Rank','D Raw Rank','E Raw Rank','F Raw Rank',
'A Percentile Rank','B Percentile Rank','C Percentile Rank','D Percentile Rank','E Percentile Rank','F Percentile Rank',
'Dominant','Backup','Range','Spread','Profile','Top 2','Scoring Engine','Consistency','Duration Sec','Quality Status','Answers JSON','Version','Status','Deleted At'];
const HR_NOTE_HEADERS=['Response ID','Observation Facts','Employee Statement','HR Interpretation','Follow-up Action','Next Review Date','Updated At','Updated By'];
const SETTINGS_DEFAULTS={COMPANY_NAME:'',SURVEY_TITLE:'리더십 스타일 진단',RETENTION_PERIOD:'관리자가 정한 기간 동안 보관',ALLOWED_EMAIL_DOMAIN:'',ADMIN_EMAILS:'',NOTIFY_EMAILS:'',NOTIFY_MODE:'FULL',MIN_GROUP_SIZE:'3'};

function getOrCreateSpreadsheet_(){const props=PropertiesService.getScriptProperties();const id=props.getProperty('RESPONSE_SPREADSHEET_ID');if(id){try{return SpreadsheetApp.openById(id);}catch(e){props.deleteProperty('RESPONSE_SPREADSHEET_ID');}}let ss=null;try{ss=SpreadsheetApp.getActiveSpreadsheet();}catch(e){}if(!ss)ss=SpreadsheetApp.create(CONFIG.RESPONSE_SPREADSHEET_NAME);props.setProperty('RESPONSE_SPREADSHEET_ID',ss.getId());return ss;}
function ensureHeaders_(sheet,headers){if(sheet.getLastRow()===0){sheet.getRange(1,1,1,headers.length).setValues([headers]);sheet.getRange(1,1,1,headers.length).setFontWeight('bold').setBackground('#EEF2FF');sheet.setFrozenRows(1);return sheet;}const existing=getHeaders_(sheet);const missing=headers.filter(function(h){return existing.indexOf(h)<0;});if(missing.length){sheet.getRange(1,existing.length+1,1,missing.length).setValues([missing]).setFontWeight('bold').setBackground('#EEF2FF');}return sheet;}
function ensureResponseSheet_(ss){let sh=ss.getSheetByName(CONFIG.RESPONSE_SHEET_NAME);if(!sh)sh=ss.insertSheet(CONFIG.RESPONSE_SHEET_NAME);return ensureHeaders_(sh,RESPONSE_HEADERS);}
function ensureHrNoteSheet_(ss){let sh=ss.getSheetByName('HR Notes');if(!sh)sh=ss.insertSheet('HR Notes');return ensureHeaders_(sh,HR_NOTE_HEADERS);}
function ensureSettingsSheet_(ss){let sh=ss.getSheetByName('Settings');if(!sh)sh=ss.insertSheet('Settings');ensureHeaders_(sh,['Key','Value','Description']);const vals=sh.getDataRange().getValues(),exists={};for(let i=1;i<vals.length;i++)exists[String(vals[i][0]||'')]=true;Object.keys(SETTINGS_DEFAULTS).forEach(function(k){if(!exists[k])sh.appendRow([k,SETTINGS_DEFAULTS[k],settingDescription_(k)]);});return sh;}
function settingDescription_(k){return {COMPANY_NAME:'응답자/관리자 화면에 표시할 회사명',SURVEY_TITLE:'설문 제목',RETENTION_PERIOD:'개인정보 보관 안내 문구',ALLOWED_EMAIL_DOMAIN:'회사 이메일 도메인. 비워두면 제한 없음',ADMIN_EMAILS:'Google 로그인 이메일 허용 목록(쉼표 구분)',NOTIFY_EMAILS:'새 응답 알림 수신 이메일(쉼표 구분)',NOTIFY_MODE:'OFF / SUMMARY / FULL',MIN_GROUP_SIZE:'부서별 조직통계 공개 최소 인원'}[k]||'';}
function getSettings_(){ensureV43Defaults_(false);const ss=getOrCreateSpreadsheet_(),sh=ensureSettingsSheet_(ss),vals=sh.getDataRange().getValues(),o={};for(let i=1;i<vals.length;i++)o[String(vals[i][0]||'')]=String(vals[i][1]||'');return Object.assign({},SETTINGS_DEFAULTS,o);}
function setSetting_(sheet,key,value){const vals=sheet.getDataRange().getValues();for(let i=1;i<vals.length;i++){if(String(vals[i][0]||'')===key){sheet.getRange(i+1,2).setValue(value);return;}}sheet.appendRow([key,value,settingDescription_(key)]);}
function getHeaders_(sheet){return sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0].map(String);}
function headerMap_(headers){const o={};headers.forEach(function(h,i){o[h]=i;});return o;}
function migrateResponseIds_(ss){const sh=ensureResponseSheet_(ss),headers=getHeaders_(sh),map=headerMap_(headers),vals=sh.getDataRange().getValues();for(let i=1;i<vals.length;i++){if(!vals[i][map['ID']])sh.getRange(i+1,map['ID']+1).setValue(Utilities.getUuid());if(!vals[i][map['Status']])sh.getRange(i+1,map['Status']+1).setValue('ACTIVE');}}
function migrateScoringV4_(ss){
  const sh=ensureResponseSheet_(ss),headers=getHeaders_(sh),map=headerMap_(headers),vals=sh.getDataRange().getValues();
  if(vals.length<=1)return;
  const setCell=function(rowIndex,h,v){if(map[h]!==undefined)sh.getRange(rowIndex+1,map[h]+1).setValue(v);};
  for(let i=1;i<vals.length;i++){
    const answersJson=String(vals[i][map['Answers JSON']]||'');
    if(!answersJson)continue;
    let answers;try{answers=JSON.parse(answersJson);}catch(e){continue;}
    if(!Array.isArray(answers)||answers.length!==PAIR_SCHEDULE.length)continue;
    let report;try{report=analyzeAnswers_(answers);}catch(e){continue;}
    const byKey={};report.scores.forEach(function(r){byKey[r.key]=r;});
    STYLE_KEYS.forEach(function(k){
      setCell(i,k+' Raw',byKey[k].raw);
      setCell(i,k+' Norm Raw',byKey[k].normRaw);
      setCell(i,k+' Score',byKey[k].pct);
      setCell(i,k+' Raw Rank',byKey[k].rawRank);
      setCell(i,k+' Percentile Rank',byKey[k].percentileRank);
    });
    setCell(i,'Dominant',report.dominantKeys.map(function(k){return STYLES[k].short;}).join(' + '));
    setCell(i,'Backup',report.backupKeys.map(function(k){return STYLES[k].short;}).join(' + '));
    setCell(i,'Range',report.rangeCount);setCell(i,'Spread',report.spread);setCell(i,'Profile',report.profile.name);
    setCell(i,'Top 2',report.topTwo.map(function(k){return STYLES[k].short;}).join(' + '));
    setCell(i,'Scoring Engine',report.scoringEngine);
    setCell(i,'Version',CONFIG.VERSION);
  }
}


function saveResponse_(responseId,payload,report,quality){
  const lock=LockService.getScriptLock();lock.waitLock(10000);
  try{
    const ss=getOrCreateSpreadsheet_(),sh=ensureResponseSheet_(ss),headers=getHeaders_(sh),map=headerMap_(headers),row=new Array(headers.length).fill(''),byKey={};
    report.scores.forEach(function(r){byKey[r.key]=r;});
    const set=function(h,v){if(map[h]!==undefined)row[map[h]]=v;};
    set('ID',responseId);set('Timestamp',new Date());set('Name',String(payload.name).trim());set('Department',String(payload.department).trim());set('Position',String(payload.position).trim());set('Email',String(payload.email).trim());
    STYLE_KEYS.forEach(function(k){
      set(k+' Raw',byKey[k].raw);
      set(k+' Norm Raw',byKey[k].normRaw);
      set(k+' Score',byKey[k].pct);
      set(k+' Raw Rank',byKey[k].rawRank);
      set(k+' Percentile Rank',byKey[k].percentileRank);
    });
    set('Dominant',report.dominantKeys.map(function(k){return STYLES[k].short;}).join(' + '));
    set('Backup',report.backupKeys.map(function(k){return STYLES[k].short;}).join(' + '));
    set('Range',report.rangeCount);set('Spread',report.spread);set('Profile',report.profile.name);
    set('Top 2',report.topTwo.map(function(k){return STYLES[k].short;}).join(' + '));
    set('Scoring Engine',report.scoringEngine||'PERCENTILE_NORM_V4');
    set('Consistency',quality.consistencyPct);set('Duration Sec',quality.durationSec);set('Quality Status',quality.status);
    set('Answers JSON',JSON.stringify(payload.answers));set('Version',CONFIG.VERSION);set('Status','ACTIVE');
    sh.appendRow(row);
  }finally{lock.releaseLock();}
}
function getResponseObjects_(includeDeleted){
  const sh=ensureResponseSheet_(getOrCreateSpreadsheet_()),headers=getHeaders_(sh),map=headerMap_(headers),vals=sh.getDataRange().getValues(),out=[];
  for(let i=1;i<vals.length;i++){
    const r=vals[i],status=String(r[map['Status']]||'ACTIVE');if(!includeDeleted&&status==='DELETED')continue;
    const scores={},rawScores={},normRaw={},rawRanks={},pctRanks={};
    STYLE_KEYS.forEach(function(k){
      scores[k]=Number(r[map[k+' Score']]||0);
      rawScores[k]=Number(r[map[k+' Raw']]||0);
      normRaw[k]=map[k+' Norm Raw']!==undefined?Number(r[map[k+' Norm Raw']]||0):0;
      rawRanks[k]=map[k+' Raw Rank']!==undefined?Number(r[map[k+' Raw Rank']]||0):0;
      pctRanks[k]=map[k+' Percentile Rank']!==undefined?Number(r[map[k+' Percentile Rank']]||0):0;
    });
    out.push({
      id:String(r[map['ID']]||''),timestamp:toIsoString_(r[map['Timestamp']]),name:String(r[map['Name']]||''),department:String(r[map['Department']]||''),position:String(r[map['Position']]||''),email:String(r[map['Email']]||''),
      scores:scores,rawScores:rawScores,normRaw:normRaw,rawRanks:rawRanks,percentileRanks:pctRanks,
      dominant:String(r[map['Dominant']]||''),backup:String(r[map['Backup']]||''),range:Number(r[map['Range']]||0),spread:Number(r[map['Spread']]||0),profile:String(r[map['Profile']]||''),top2:String(r[map['Top 2']]||''),
      scoringEngine:map['Scoring Engine']!==undefined?String(r[map['Scoring Engine']]||''):'',
      consistency:Number(r[map['Consistency']]||0),durationSec:Number(r[map['Duration Sec']]||0),qualityStatus:String(r[map['Quality Status']]||''),answersJson:String(r[map['Answers JSON']]||'[]'),version:String(r[map['Version']]||''),status:status,deletedAt:toIsoString_(r[map['Deleted At']])
    });
  }
  return out;
}
function findResponseById_(id){return getResponseObjects_(true).find(function(r){return r.id===id;})||null;}
function updateResponseStatus_(id,status,deletedAt){const sh=ensureResponseSheet_(getOrCreateSpreadsheet_()),headers=getHeaders_(sh),map=headerMap_(headers),vals=sh.getDataRange().getValues();for(let i=1;i<vals.length;i++){if(String(vals[i][map['ID']]||'')===id){sh.getRange(i+1,map['Status']+1).setValue(status);sh.getRange(i+1,map['Deleted At']+1).setValue(deletedAt||'');return;}}throw new Error('응답을 찾을 수 없습니다.');}
function getHrMemo_(responseId){const sh=ensureHrNoteSheet_(getOrCreateSpreadsheet_()),headers=getHeaders_(sh),map=headerMap_(headers),vals=sh.getDataRange().getValues();for(let i=1;i<vals.length;i++){if(String(vals[i][map['Response ID']]||'')===responseId)return {observationFacts:String(vals[i][map['Observation Facts']]||''),employeeStatement:String(vals[i][map['Employee Statement']]||''),hrInterpretation:String(vals[i][map['HR Interpretation']]||''),followUpAction:String(vals[i][map['Follow-up Action']]||''),nextReviewDate:formatDateInput_(vals[i][map['Next Review Date']]),updatedAt:toIsoString_(vals[i][map['Updated At']]),updatedBy:String(vals[i][map['Updated By']]||'')};}return {observationFacts:'',employeeStatement:'',hrInterpretation:'',followUpAction:'',nextReviewDate:'',updatedAt:'',updatedBy:''};}
function toIsoString_(v){if(!v)return '';if(v instanceof Date)return v.toISOString();const d=new Date(v);return isNaN(d)?String(v):d.toISOString();}
function formatDateInput_(v){if(!v)return '';if(v instanceof Date)return Utilities.formatDate(v,Session.getScriptTimeZone()||'Asia/Seoul','yyyy-MM-dd');return String(v).slice(0,10);}
function buildQualityNoteFromRow_(r){return r.qualityStatus==='해석 시 참고'?'반복 스타일쌍의 선택 일관성 또는 응답시간을 실제 면담·행동 관찰과 함께 확인하는 것이 좋습니다.':'반복 스타일쌍의 선택이 비교적 안정적으로 나타났습니다. 자기보고식 결과라는 한계를 함께 고려하세요.';}

function sendAdminNotification_(responseId,payload,report,quality){
  const s=getSettings_();
  const mode=String(s.NOTIFY_MODE||'FULL').toUpperCase();
  const emails=String(s.NOTIFY_EMAILS||DEFAULT_NOTIFY_EMAIL).split(',').map(function(x){return x.trim();}).filter(String);
  if(mode==='OFF') return {sent:false,recipients:emails,error:'알림 모드가 OFF입니다.'};
  if(!emails.length) return {sent:false,recipients:[],error:'결과 수신 이메일이 없습니다.'};
  const dom=report.dominantKeys.map(function(k){return STYLES[k].short;}).join(' + ')||'없음';
  const backup=report.backupKeys.map(function(k){return STYLES[k].short;}).join(' + ')||'없음';
  const scoreLines=STYLE_KEYS.map(function(k){const row=report.scores.find(function(x){return x.key===k;});return STYLES[k].short+': '+row.pct+' percentile (Raw '+row.raw+'/'+row.max+', '+row.percentileRank+'위)';});
  const body='리더십 스타일 설문이 완료되었습니다.\n\n이름: '+payload.name+'\n부서: '+payload.department+'\n직급/직책: '+payload.position+'\n이메일: '+payload.email+'\n프로필: '+report.profile.name+'\nDominant: '+dom+'\nBackup: '+backup+'\nLeadership Range: '+report.rangeCount+'/6\n응답품질: '+quality.status+' / 반복 일관성 '+quality.consistencyPct+'%\n\n'+(mode==='FULL'?'스타일 백분위\n'+scoreLines.join('\n')+'\n\n':'')+'Response ID: '+responseId;
  const rows=STYLE_KEYS.map(function(k){const row=report.scores.find(function(x){return x.key===k;});return '<tr><td style="padding:8px 10px;border-bottom:1px solid #eee"><b>'+STYLES[k].short+'</b></td><td style="padding:8px 10px;border-bottom:1px solid #eee;text-align:right">'+row.pct+'</td><td style="padding:8px 10px;border-bottom:1px solid #eee;text-align:right">'+row.raw+'/'+row.max+'</td><td style="padding:8px 10px;border-bottom:1px solid #eee;text-align:right">'+row.percentileRank+'위</td></tr>';}).join('');
  const html='<div style="font-family:Arial,Apple SD Gothic Neo,sans-serif;background:#f4f5f8;padding:26px"><div style="max-width:680px;margin:auto;background:white;border-radius:24px;padding:28px"><div style="font-size:12px;font-weight:700;color:#4f46e5">LEADERSHIP STYLE PROFILE · RESULT</div><h2 style="margin:8px 0 4px">'+escapeEmail_(payload.name)+'님의 리더십 진단 결과</h2><p style="color:#667085;margin-top:0">'+escapeEmail_(payload.department)+' · '+escapeEmail_(payload.position)+' · '+escapeEmail_(payload.email)+'</p><div style="padding:18px;border-radius:18px;background:linear-gradient(135deg,#eef4ff,#faf5ff);margin:20px 0"><div style="font-size:12px;color:#667085">ORGANIZATIONAL PROFILE</div><div style="font-size:24px;font-weight:800;margin:5px 0">'+escapeEmail_(report.profile.name)+'</div><div style="line-height:1.6;color:#475467">Dominant <b>'+escapeEmail_(dom)+'</b> · Backup <b>'+escapeEmail_(backup)+'</b> · Range <b>'+report.rangeCount+'/6</b></div></div>'+(mode==='FULL'?'<h3>6대 스타일 백분위</h3><table style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;padding:8px 10px;background:#f8fafc">스타일</th><th style="text-align:right;padding:8px 10px;background:#f8fafc">Percentile</th><th style="text-align:right;padding:8px 10px;background:#f8fafc">Raw</th><th style="text-align:right;padding:8px 10px;background:#f8fafc">순위</th></tr></thead><tbody>'+rows+'</tbody></table>':'')+'<div style="margin-top:20px;padding:14px 16px;border-radius:14px;background:#f8fafc;color:#475467;line-height:1.65"><b>응답품질</b> · '+escapeEmail_(quality.status)+'<br>반복 선택 일관성 '+quality.consistencyPct+'% · 응답시간 '+Math.floor(quality.durationSec/60)+'분 '+(quality.durationSec%60)+'초</div><p style="font-size:11px;color:#98a2b3;margin-top:20px">Response ID: '+escapeEmail_(responseId)+' · 본 결과는 리더십 행동 경향 참고자료입니다.</p></div></div>';
  MailApp.sendEmail({to:emails.join(','),subject:'[Leadership Result] '+payload.name+' · '+report.profile.name,body:body,htmlBody:html,name:'Leadership Style Profile'});
  return {sent:true,recipients:emails,error:''};
}
function escapeEmail_(s){return String(s==null?'':s).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',"'":'&#039;'}[c];});}



  return {
    normRawEquivalent_: normRawEquivalent_,
    percentileFromNormRaw_: percentileFromNormRaw_,
    denseRanks_: denseRanks_,
    buildPercentileTiers_: buildPercentileTiers_,
    doGet: doGet,
    setup: setup,
    repairAdminAccess: repairAdminAccess,
    diagnoseAdminAccess: diagnoseAdminAccess,
    installV46: installV46,
    installV45: installV45,
    installV441: installV441,
    installV44: installV44,
    installV43: installV43,
    getAdminUrl_: getAdminUrl_,
    ensureV43Defaults_: ensureV43Defaults_,
    testResultEmail: testResultEmail,
    getSurveyDefinition: getSurveyDefinition,
    submitSurvey: submitSurvey,
    buildQuestions_: buildQuestions_,
    getOpportunities_: getOpportunities_,
    validatePayload_: validatePayload_,
    buildResponseQuality_: buildResponseQuality_,
    analyzeAnswers_: analyzeAnswers_,
    levelOf_: levelOf_,
    round5_: round5_,
    getPairKey_: getPairKey_,
    multiStyleProfile_: multiStyleProfile_,
    getDetailNarrative_: getDetailNarrative_,
    getIntegratedInsights_: getIntegratedInsights_,
    adminLogin: adminLogin,
    assertAdmin_: assertAdmin_,
    adminLogout: adminLogout,
    adminGetDashboard: adminGetDashboard,
    adminGetResponses: adminGetResponses,
    adminGetTrash: adminGetTrash,
    adminGetOrgAnalytics: adminGetOrgAnalytics,
    adminGetResponseDetail: adminGetResponseDetail,
    buildHrAnalysis_: buildHrAnalysis_,
    adminSaveHrMemo: adminSaveHrMemo,
    adminSoftDeleteResponse: adminSoftDeleteResponse,
    adminRestoreResponse: adminRestoreResponse,
    adminPermanentDeleteResponse: adminPermanentDeleteResponse,
    adminGetSettings: adminGetSettings,
    adminSaveSettings: adminSaveSettings,
    adminChangeAccessKey: adminChangeAccessKey,
    adminSendTestEmail: adminSendTestEmail,
    buildOrgAnalytics_: buildOrgAnalytics_,
    countBy_: countBy_,
    unique_: unique_,
    countThisMonth_: countThisMonth_,
    getOrCreateSpreadsheet_: getOrCreateSpreadsheet_,
    ensureHeaders_: ensureHeaders_,
    ensureResponseSheet_: ensureResponseSheet_,
    ensureHrNoteSheet_: ensureHrNoteSheet_,
    ensureSettingsSheet_: ensureSettingsSheet_,
    settingDescription_: settingDescription_,
    getSettings_: getSettings_,
    setSetting_: setSetting_,
    getHeaders_: getHeaders_,
    headerMap_: headerMap_,
    migrateResponseIds_: migrateResponseIds_,
    migrateScoringV4_: migrateScoringV4_,
    saveResponse_: saveResponse_,
    getResponseObjects_: getResponseObjects_,
    findResponseById_: findResponseById_,
    updateResponseStatus_: updateResponseStatus_,
    getHrMemo_: getHrMemo_,
    toIsoString_: toIsoString_,
    formatDateInput_: formatDateInput_,
    buildQualityNoteFromRow_: buildQualityNoteFromRow_,
    sendAdminNotification_: sendAdminNotification_,
    escapeEmail_: escapeEmail_,
    CONFIG: CONFIG
  };
})();

function lead_getSurveyDefinition(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.getSurveyDefinition.apply(null, arguments); }
function lead_submitSurvey(payload){ throw new Error('ORBIT 직원 포털 로그인 후 진단해 주세요.'); }
function lead_adminLogin(){ throw new Error('ORBIT HR Admin SSO로 접속해 주세요.'); }
function lead_adminLogout(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminLogout.apply(null, arguments); }
function lead_adminGetDashboard(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminGetDashboard.apply(null, arguments); }
function lead_adminGetResponses(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminGetResponses.apply(null, arguments); }
function lead_adminGetTrash(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminGetTrash.apply(null, arguments); }
function lead_adminGetOrgAnalytics(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminGetOrgAnalytics.apply(null, arguments); }
function lead_adminGetResponseDetail(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminGetResponseDetail.apply(null, arguments); }
function lead_adminSaveHrMemo(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminSaveHrMemo.apply(null, arguments); }
function lead_adminSoftDeleteResponse(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminSoftDeleteResponse.apply(null, arguments); }
function lead_adminRestoreResponse(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminRestoreResponse.apply(null, arguments); }
function lead_adminPermanentDeleteResponse(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminPermanentDeleteResponse.apply(null, arguments); }
function lead_adminGetSettings(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminGetSettings.apply(null, arguments); }
function lead_adminSaveSettings(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminSaveSettings.apply(null, arguments); }
function lead_adminChangeAccessKey(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminChangeAccessKey.apply(null, arguments); }
function lead_adminSendTestEmail(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.adminSendTestEmail.apply(null, arguments); }
function lead_setup(){ orbitApplyLeadershipRuntimeConfig_(); return ORBIT_LEAD.setup(); }

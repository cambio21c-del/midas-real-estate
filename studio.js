const fieldNotes = [
  {
    match: /사무실.*(이전|이사)|오피스.*이전/,
    sections: [
      ['평면도에 좌석부터 놓아 보세요', '현재 인원과 입주 뒤 늘어날 인원을 따로 적어 보세요. 평면도에 책상, 회의실, 복합기를 놓고 출입구에서 각 자리로 걸어가는 동선을 따라가면 실제로 쓸 수 있는 면적이 보입니다.'],
      ['한 달 비용을 같은 기준으로 비교하세요', '월세 옆에 관리비, 냉난방비, 주차비를 한 줄씩 적습니다. 야근이 잦다면 저녁 시간 냉난방을 켤 수 있는지, 별도 비용은 얼마인지 관리실에 물어보세요.'],
      ['두 사무실의 일정을 한 달력에 적으세요', '새 공간의 공사 가능일과 인터넷 개통일, 기존 사무실의 원상복구일과 열쇠 반환일을 표시하세요. 두 공간의 임대료가 겹치는 기간까지 보여야 실제 이전 예산을 잡을 수 있습니다.']
    ]
  },
  {
    match: /카페.*(창업|입지|상가)|커피숍.*(창업|입지)/,
    sections: [
      ['손님이 오는 길을 걸어 보세요', '평일 점심과 오후에 가장 가까운 역이나 큰길에서 매장까지 걸어 보세요. 간판이 처음 보이는 위치, 횡단보도 대기 시간, 테이크아웃 손님이 설 자리를 사진에 표시하면 후보지를 비교하기 쉽습니다.'],
      ['머신을 놓을 자리에서 설비를 확인하세요', '사용할 커피 머신과 제빙기의 규격을 적어 현장에 가져가세요. 바 안쪽의 급수·배수 위치와 전기 용량을 시공 담당자와 확인하고, 추가 공사가 필요한 항목은 견적을 따로 받으세요.'],
      ['인수할 물건을 한 줄씩 적으세요', '냉장고, 에어컨, 가구를 사진과 함께 목록으로 만드세요. 판매자 소유인지 렌탈인지, 고장 시 수리 주체는 누구인지 확인하면 매장 인수 비용을 구체적으로 비교할 수 있습니다.']
    ]
  },
  {
    match: /관리비|임대.*고정비/,
    sections: [
      ['고지서에서 포함 항목을 찾으세요', '같은 관리비라도 청소비와 승강기 유지비만 포함한 건물도 있고 수도 사용료까지 묶은 곳도 있습니다. 관리 주체에 최근 고지서 예시를 요청해 정액 항목과 사용량 정산 항목을 나누세요.'],
      ['내 영업시간에 맞춰 계산하세요', '야간 냉난방, 휴일 출입, 추가 주차처럼 운영 시간에 따라 달라지는 비용을 확인하세요. 한 달에 몇 번 이용할지 적고 후보마다 같은 이용 횟수로 비교해 보세요.'],
      ['첫 달 정산 기준을 남기세요', '인도일에 계량기 번호와 수치를 촬영하고 이전 사용분을 누가 부담하는지 기록하세요. 월 중간에 입주한다면 정액 관리비를 어느 날짜부터 어떤 방식으로 나누는지도 확인하세요.']
    ]
  }
];

export const example = makeArticle('사무실 이전', fieldNotes[0].sections);
export const byId = id => document.getElementById(id);
export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function makeArticle(title, pairs, sources = []) {
  return {title, sections: pairs.map(([heading, body]) => ({heading, body})), sources};
}

function terms(text) {
  return [...new Set((text.toLowerCase().match(/[가-힣a-z0-9]{2,}/g) || [])
    .map(word => word.replace(/(?:에서|으로|에는|이란|이랑|하기|하는|하는법|이란)$/u, ''))
    .filter(word => word.length > 1 && !['정리','주제','방법','준비','체크리스트','알아보기','소개','가이드'].includes(word)))];
}

let faq;
async function relevantQuestions(topic) {
  const keywords = terms(topic);
  if (!keywords.length) return [];
  if (!faq) {
    const response = await fetch('faq.html');
    if (!response.ok) throw Error('상담 자료를 불러오지 못했습니다.');
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    faq = [...doc.querySelectorAll('.faqgroup details')].map(item => {
      const answer = item.querySelector('p').cloneNode(true);
      answer.querySelectorAll('a').forEach(a => a.remove());
      return [item.querySelector('summary').textContent.trim(), answer.textContent.trim()];
    });
  }
  return faq.map(([q,a]) => ({
    q, a, score: keywords.reduce((score, word) => score + (q.includes(word) ? 4 : a.includes(word) ? 1 : 0), 0)
  })).filter(entry => entry.score >= 4).sort((a,b) => b.score - a.score)
    .slice(0,3).map(entry => [entry.q,entry.a]);
}

async function encyclopedia(topic) {
  const url = new URL('https://ko.wikipedia.org/w/api.php');
  const query = terms(topic).join(' ') || topic;
  url.search = new URLSearchParams({action:'query', generator:'search', gsrsearch:query,
    gsrlimit:'3', prop:'extracts|info', inprop:'url', exintro:'1', explaintext:'1',
    exlimit:'3', format:'json', formatversion:'2', origin:'*'});
  const response = await fetch(url, {signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('자료 검색에 실패했습니다.');
  const data = await response.json();
  const pages = (data.query?.pages || []).sort((a,b) => a.index-b.index);
  const pairs = [], sources = [];
  for (const page of pages) {
    const sentences = (page.extract || '').replace(/\s+/g,' ').match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/gu) || [];
    const body = sentences.slice(0,2).join('').trim();
    if (!body || body.length > 550 || !page.fullurl || !terms(query).some(word => (page.title+' '+body).includes(word))) continue;
    pairs.push([page.title, body]);
    sources.push({label:'한국어 위키백과 · '+page.title, url:page.fullurl});
  }
  return makeArticle(topic, pairs, sources);
}

export async function compose(topic, notes) {
  const points = notes.split(/\n+/).map(s => s.trim()).filter(Boolean);
  // A writer's detailed notes take precedence over public reference material.
  if (points.length) {
    if (points.length > 8) throw Error('핵심 내용은 8개 문단까지 입력할 수 있습니다. 서로 관련된 내용을 한 줄로 모아 주세요.');
    return makeArticle(topic, points.map((line,i) => {
      const divider = line.indexOf(' — ');
      return divider > 0 ? [line.slice(0,divider),line.slice(divider+3)] : ['포인트 '+(i+1),line];
    }));
  }
  const pack = fieldNotes.find(entry => entry.match.test(topic));
  if (pack) return makeArticle(topic,pack.sections);
  const answers = await relevantQuestions(topic);
  if (answers.length) return makeArticle(topic,answers,[{label:'마이다스 상담 FAQ',url:new URL('faq.html',location.href).href}]);
  let article;
  try { article = await encyclopedia(topic); } catch { /* Offer an offline input path. */ }
  if (article?.sections.length) return article;
  throw Error('관련 자료를 찾지 못했습니다. 주제를 짧은 핵심어로 바꾸거나 ‘포함할 내용 추가’에 본문에 쓸 내용을 입력해 주세요.');
}

export function setupComposer(render, reset) {
  const form = byId('composer'), topic = byId('topic'), notes = byId('notes');
  const generate = byId('generate'), status = byId('status');
  let revision = 0;
  function invalidate() {
    revision++;
    reset();
    status.textContent = '';
    byId('preview-label').textContent = '새 주제 입력 중';
  }
  topic.addEventListener('input',invalidate);
  notes.addEventListener('input',invalidate);
  form.querySelectorAll('.suggestions button').forEach(button => {
    button.onclick = () => {topic.value = button.textContent; invalidate(); topic.focus();};
  });
  form.onsubmit = async event => {
    event.preventDefault();
    if (!topic.value.trim()) {status.textContent = '주제를 입력해 주세요.'; topic.focus(); return;}
    if (generate.disabled) return;
    const submits = [...form.querySelectorAll('[type="submit"]')];
    submits.forEach(button => {button.disabled=true;});
    const current = ++revision;
    reset();
    status.textContent = '주제에 맞는 내용을 구성하고 있습니다…';
    try {
      const article = await compose(topic.value.trim(),notes.value.trim());
      if (current !== revision) return;
      await render(article,event.submitter?.id);
      byId('preview-label').textContent = '생성 완료';
      status.textContent = '';
    } catch (error) {
      if (current === revision) status.textContent = error.message;
    } finally {
      submits.forEach(button => {button.disabled=false;});
    }
  };
}

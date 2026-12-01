import {byId, element, example, setupComposer} from './studio.js';

const owner = 'cambio21c-del';
const repo = owner + '/midas-real-estate';
const api = 'https://api.github.com/repos/' + repo + '/issues';
const marker = '<!-- midas-blog-v1 -->';
const status = byId('publish-status');
const archive = byId('posts');
let draft;
let posting = false;

function sourceLink(source) {
  let url;
  try { url = new URL(source.url); } catch { return null; }
  if (!['http:','https:'].includes(url.protocol)) return null;
  const link = element('a',source.label);
  link.href = url.href;
  return link;
}

function showArticle(article, date) {
  const paper = byId('paper');
  paper.replaceChildren();
  if (date) paper.append(element('time',date,'post-date'));
  paper.append(element('h2',article.title));
  for (const section of article.sections) paper.append(element('h3',section.heading),element('p',section.body));
  if (article.sources.length) {
    const refs = element('div','참고 자료','refs');
    for (const source of article.sources) {
      const link = sourceLink(source);
      if (link) refs.append(document.createElement('br'),link);
    }
    if (article.sources.some(source => source.url.startsWith('https://ko.wikipedia.org/'))) {
      refs.append(document.createTextNode(' · 발췌 및 재구성 · '),sourceLink({label:'CC BY-SA 4.0',url:'https://creativecommons.org/licenses/by-sa/4.0/'}));
    }
    paper.append(refs);
  }
}

function payload(article) {
  const parts = [marker, ...article.sections.map(s => '## '+s.heading+'\n\n'+s.body)];
  if (article.sources.length) {
    parts.push('## 참고 자료\n\n'+article.sources.map(s => s.label+' <'+s.url+'>').join('\n'));
  }
  return {title:article.title,body:parts.join('\n\n')};
}

function published(issue) {
  if (!issue || issue.pull_request || issue.state !== 'open' || issue.user?.login !== owner ||
    !issue.body?.startsWith(marker+'\n')) return null;
  try {
    const blocks = issue.body.replace(/\r\n/g,'\n').split(/^## /m).slice(1);
    const article={title:issue.title,sections:[],sources:[]};
    for (const block of blocks) {
      const [heading,...lines]=block.trim().split('\n');
      const body=lines.join('\n').trim();
      if (!body) continue;
      if (heading === '참고 자료' && /^.+ <https?:\/\//m.test(body)) {
        for (const line of lines) {
          const match=line.match(/^(.+) <(https?:\/\/[^>]+)>$/);
          if (match) article.sources.push({label:match[1],url:match[2]});
        }
      } else article.sections.push({heading,body});
    }
    return article.sections.length ? article : null;
  } catch { return null; }
}

function permalink(number) {
  return 'blog-studio.html?post='+encodeURIComponent(number);
}

let loadVersion = 0;
async function listPosts() {
  const version = ++loadVersion;
  const list = element('ul');
  let page = 1;
  async function load() {
    const response = await fetch(api+'?state=open&creator='+owner+'&per_page=50&page='+page,{cache:'no-cache'});
    if (!response.ok) throw Error();
    const issues = await response.json();
    if (version !== loadVersion) return;
    for (const issue of issues) {
      const article = published(issue);
      if (!article) continue;
      const link = element('a',article.title);
      link.href = permalink(issue.number);
      const item = element('li');
      item.append(link,element('small',' · '+issue.created_at.slice(0,10),'post-date'));
      list.append(item);
    }
    archive.replaceChildren(list);
    if ((response.headers.get('link') || '').includes('rel="next"')) {
      const more = element('button','이전 글 더 보기','text-button');
      more.onclick = async () => {
        more.disabled = true; page++;
        try {await load();} catch {page--; more.disabled=false; more.textContent='다시 불러오기';}
      };
      archive.append(more);
    } else if (!list.children.length) archive.textContent = '아직 발행된 글이 없습니다.';
  }
  archive.textContent = '글 목록을 불러오는 중…';
  try {await load();} catch {if (version === loadVersion) archive.textContent = '글 목록을 불러오지 못했습니다. 잠시 후 새로고침해 주세요.';}
}

async function publish() {
  if (!draft || posting) return;
  const article = draft;
  const post = payload(article), keyField = byId('publisher-key');
  const key = keyField.value.trim();
  if (!key) {
    const url = new URL('https://github.com/'+repo+'/issues/new');
    url.search = new URLSearchParams(post);
    let instruction=' · 운영자 계정으로 Create를 누르면 홈페이지에 게시됩니다.';
    if (url.href.length > 7600) {
      try {await navigator.clipboard.writeText(post.body);} catch {
        const copy = element('textarea');
        copy.value=post.body;copy.readOnly=true;copy.setAttribute('aria-label','발행 본문 복사');
        status.replaceChildren(document.createTextNode('본문을 복사한 뒤 GitHub 발행 화면에 붙여 넣으세요. '),copy);
        url.search=new URLSearchParams({title:post.title});
        const open=element('a','GitHub 발행 화면 열기');
        open.href=url.href;open.target='_blank';open.rel='noopener';status.append(open);return;
      }
      url.search=new URLSearchParams({title:post.title});
      instruction=' · 복사된 본문을 붙여 넣고 Create를 누르면 게시됩니다.';
    }
    const link = element('a','GitHub에서 발행 완료하기');
    link.href=url.href; link.target='_blank'; link.rel='noopener noreferrer';
    status.replaceChildren(link, document.createTextNode(instruction));
    link.focus();
    return;
  }
  posting = true;
  byId('publish').disabled = true;
  status.textContent = '홈페이지에 발행하는 중…';
  try {
    const headers = {Authorization:'Bearer '+key, Accept:'application/vnd.github+json'};
    const who = await fetch('https://api.github.com/user',{headers});
    if (!who.ok || (await who.json()).login !== owner) throw Error('저장소 운영자 계정의 토큰을 확인해 주세요.');
    const response = await fetch(api,{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(post)});
    if (!response.ok) throw Error('발행하지 못했습니다. 토큰의 저장소 선택과 Issues 쓰기 권한을 확인해 주세요.');
    const issue = await response.json();
    const link = element('a','발행한 글 열기');
    link.href = permalink(issue.number);
    status.replaceChildren(document.createTextNode('발행했습니다. '),link);
    if (draft === article) draft = null;
    await listPosts();
  } catch (err) {
    status.textContent = err instanceof TypeError ? '연결이 끊겼습니다. 다시 발행하기 전에 글 목록을 새로고침해 주세요.' : err.message;
  } finally {
    posting = false;
    byId('publish').disabled = !draft;
  }
}

byId('refresh').onclick = listPosts;
listPosts();
const number = new URLSearchParams(location.search).get('post');
if (number !== null) {
  byId('composer').hidden = true;
  document.querySelector('.studio-grid').classList.add('reader');
  byId('preview-label').parentElement.hidden = true;
  const intro = document.querySelector('.studio-intro');
  const back = element('a','← 블로그스튜디오');
  back.href='blog-studio.html';
  intro.replaceChildren(back);
  byId('paper').textContent='글을 불러오는 중…';
  try {
    if (!/^[1-9]\d{0,9}$/.test(number)) throw Error();
    const response = await fetch(api+'/'+number);
    if (!response.ok) throw Error();
    const issue = await response.json(), article = published(issue);
    if (!article) throw Error();
    showArticle(article,issue.created_at.slice(0,10));
    document.title = article.title+' | 마이다스 블로그';
  } catch { byId('paper').textContent='공개된 글을 불러올 수 없습니다. 아래 글 목록을 확인해 주세요.'; }
} else {
  showArticle(example);
  byId('publish').onclick = publish;
  setupComposer(async (article,action) => {
    draft=article; showArticle(article);
    byId('publish').disabled = posting;
    byId('publish-actions').hidden=false;
    if (action==='generate-publish') await publish();
  }, () => {
    draft=null; status.textContent=''; byId('publish-actions').hidden=true;
  });
}

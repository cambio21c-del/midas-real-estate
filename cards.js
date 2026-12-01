import {byId, element, example, setupComposer} from './studio.js';

const palettes = {
  wine:['#39131e','#f7efe5','#d69c79'],
  forest:['#173c34','#edf2e8','#afc85e'],
  ink:['#182e47','#eef1f5','#8dbbda']
};
const font = '"Malgun Gothic","Apple SD Gothic Neo",sans-serif';
let current = example, generated = false, canvases = [];
const office = new Image();
office.onload = () => drawDeck();
office.src = 'assets/gangnam-office.jpg';

function lines(ctx, text, width) {
  const rows = [];
  let row = '';
  for (const word of text.trim().split(/\s+/)) {
    const next = row ? row+' '+word : word;
    if (ctx.measureText(next).width <= width) { row=next; continue; }
    if (row) rows.push(row);
    row = '';
    for (const letter of word) {
      if (row && ctx.measureText(row+letter).width > width) {rows.push(row); row='';}
      row += letter;
    }
  }
  if (row) rows.push(row);
  return rows;
}

function textBlock(ctx, text, top, height, size, weight) {
  let rows;
  do {
    ctx.font = weight+' '+size+'px '+font;
    rows=lines(ctx,text,908);
    if (rows.length*size*1.45 <= height) break;
    size-=2;
  } while (size>15);
  ctx.textBaseline='top';
  rows.forEach((line,i) => ctx.fillText(line,86,top+i*size*1.45));
  return rows.length*size*1.45;
}

function slides(article) {
  const result = [{heading:article.title,body:''}];
  for (const section of article.sections) {
    // Keep long notes readable by distributing them across consecutive cards.
    let remaining = section.body;
    while (remaining) {
      let end = Math.min(180,remaining.length);
      if (end < remaining.length) {
        const boundary = remaining.lastIndexOf(' ',end);
        if (boundary > 100) end=boundary;
      }
      result.push({heading:section.heading,body:remaining.slice(0,end).trim()});
      remaining=remaining.slice(end).trimStart();
    }
  }
  return result;
}

function draw(slide,index,total) {
  const canvas = element('canvas');
  canvas.width=1080; canvas.height=1350;
  canvas.setAttribute('role','img');
  canvas.setAttribute('aria-label',slide.heading+' '+slide.body);
  const ctx=canvas.getContext('2d');
  const [dark,paper,accent]=palettes[byId('palette').value];
  const cover=index===0;
  ctx.fillStyle=cover?dark:paper; ctx.fillRect(0,0,1080,1350);
  ctx.fillStyle=cover?paper:dark; ctx.textBaseline='top'; ctx.font='600 30px '+font;
  ctx.fillText('MIDAS  /  REAL ESTATE',86,70);
  ctx.textAlign='right';ctx.fillText(String(index+1).padStart(2,'0')+' / '+String(total).padStart(2,'0'),994,70);ctx.textAlign='left';
  ctx.fillStyle=cover?accent:dark;ctx.fillRect(86,143,908,3);
  if (cover) {
    ctx.fillStyle=paper;
    textBlock(ctx,slide.heading,235,480,108,750);
    const photo = /사무실|상가|임대|임차|부동산|창업|건물|건축/.test(current.title) && office.naturalWidth;
    if (photo) {
      const ratio=Math.max(1080/office.width,485/office.height);
      const sw=1080/ratio, sh=485/ratio;
      ctx.drawImage(office,(office.width-sw)/2,(office.height-sh)/2,sw,sh,0,746,1080,485);
      ctx.fillStyle=dark;ctx.globalAlpha=.22;ctx.fillRect(0,746,1080,485);ctx.globalAlpha=1;
    } else {
      ctx.save();ctx.beginPath();ctx.rect(0,746,1080,485);ctx.clip();
      ctx.lineWidth=5;ctx.strokeStyle=accent;
      for(let i=0;i<11;i++){ctx.beginPath();ctx.arc(865,1280,115+i*57,0,2*Math.PI);ctx.stroke();}
      ctx.restore();
    }
  } else {
    ctx.fillStyle=accent;ctx.fillRect(86,230,64,14);
    ctx.fillStyle=dark;
    const headHeight=textBlock(ctx,slide.heading,295,365,82,700);
    const y=335+headHeight;
    textBlock(ctx,slide.body,y,1170-y,49,450);
  }
  ctx.fillStyle=cover?paper:dark;ctx.font='400 26px '+font;ctx.textBaseline='top';
  const wiki=current.sources.some(s=>s.url.startsWith('https://ko.wikipedia.org/'));
  ctx.fillText(wiki?'한국어 위키백과 발췌 · CC BY-SA 4.0':'마이다스부동산중개법인',86,1266);
  return canvas;
}

function download(blob,name) {
  const link=element('a');
  const url=URL.createObjectURL(blob);
  link.href=url;link.download=name;link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function png(canvas) {
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('PNG를 만들 수 없습니다.')),'image/png'));
}
function nameFor(i){return 'card-'+String(i+1).padStart(2,'0')+'.png';}
function drawDeck() {
  const cards=slides(current);
  const deck=byId('deck'); deck.replaceChildren();
  canvases=cards.map((slide,i)=>{
    const canvas=draw(slide,i,cards.length);
    const figure=element('figure'), caption=element('figcaption');
    caption.append(element('span',i===0?'표지':(i+1)+'쪽'));
    if(generated){
      const save=element('button','PNG 저장','text-button');
      save.type='button';save.setAttribute('aria-label',(i+1)+'쪽 PNG 저장');
      save.onclick=async()=>{try{download(await png(canvas),nameFor(i));}catch(err){byId('status').textContent=err.message;}};
      caption.append(save);
    }
    figure.append(canvas,caption);deck.append(figure);
    return canvas;
  });
  byId('card-tools').hidden=!generated;
}

// PNG is already compressed. Use ZIP's stored-file format for a single portable download.
function zip(files) {
  const chunks=[], directory=[];
  let offset=0, directorySize=0;
  const table=Array.from({length:256},(_,byte)=>{
    for(let n=0;n<8;n++) byte=byte&1?(byte>>>1)^0xedb88320:byte>>>1;
    return byte>>>0;
  });
  for(const [filename,bytes] of files){
    let crc=0xffffffff;
    for(const byte of bytes) crc=(crc>>>8)^table[(crc^byte)&255];
    crc=(crc^0xffffffff)>>>0;
    const name=new TextEncoder().encode(filename);
    const local=new DataView(new ArrayBuffer(30)), central=new DataView(new ArrayBuffer(46));
    local.setUint32(0,0x04034b50,true);central.setUint32(0,0x02014b50,true);central.setUint16(4,20,true);
    for(const [header,shift] of [[local,0],[central,2]]){
      header.setUint16(4+shift,20,true);header.setUint16(12+shift,33,true);
      header.setUint32(14+shift,crc,true);header.setUint32(18+shift,bytes.length,true);
      header.setUint32(22+shift,bytes.length,true);header.setUint16(26+shift,name.length,true);
    }
    central.setUint32(42,offset,true);
    chunks.push(local.buffer,name,bytes);directory.push(central.buffer,name);
    offset+=30+name.length+bytes.length;directorySize+=46+name.length;
  }
  const end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);
  end.setUint32(12,directorySize,true);end.setUint32(16,offset,true);
  return new Blob([...chunks,...directory,end.buffer],{type:'application/zip'});
}

byId('save-all').onclick=async event=>{
  const button=event.currentTarget;
  button.disabled=true;
  const article=current;
  try{
    const files=await Promise.all(canvases.map(async (c,i)=>[nameFor(i),new Uint8Array(await (await png(c)).arrayBuffer())]));
    if(article.sources.length){
      const sources=article.sources.map(s=>s.label+' '+s.url).join('\n');
      const licence=article.sources.some(s=>s.url.startsWith('https://ko.wikipedia.org/'))?'\nCC BY-SA 4.0 · https://creativecommons.org/licenses/by-sa/4.0/':'';
      files.push(['sources.txt',new TextEncoder().encode(sources+licence)]);
    }
    download(zip(files),'카드뉴스-'+article.title.replace(/[^가-힣a-zA-Z0-9 -]/g,'').slice(0,45)+'.zip');
  }catch{byId('status').textContent='파일을 만들지 못했습니다. 각 카드의 PNG 저장을 이용해 주세요.';}
  finally{button.disabled=false;}
};
byId('palette').onchange=drawDeck;
setupComposer(article=>{current=article;generated=true;drawDeck();},()=>{generated=false;drawDeck();});
drawDeck();

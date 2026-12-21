'use strict';
const $=id=>document.getElementById(id);
const names=$('names'),wheel=$('wheel'),canvas=$('disc'),panel=$('panel'),sheet=$('sheet'),main=document.querySelector('main');
const mobile=matchMedia('(max-width:760px),(max-width:1000px) and (orientation:portrait),(max-height:480px) and (orientation:landscape)');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const sample=['Alex','Mia','Leo','Zoe','Max','Ava','Finn','Ruby'];
const key='spin.picker.v1';
let saved;
try{saved=JSON.parse(localStorage.getItem(key))}catch{}
let historyList=Array.isArray(saved?.results)?saved.results:[];
let seconds=saved?.time||10, sound=saved?.sound!==false;
let angle=0, busy=false, winner=-1, entries=[], duplicates=false, folded=false, resultsOpen=false;
let undoAction,toastTimer,audioContext,paintFrame,clearedNames;
let savedNames=typeof saved?.list==='string'?saved.list:sample.join('\n');
names.value=savedNames;
function persist(){
  try{localStorage.setItem(key,JSON.stringify({list:savedNames,results:historyList,time:seconds,sound}))}catch{}
}
function resetToast(){
  clearTimeout(toastTimer);$('toast').hidden=true;undoAction=null;
}
function notify(message,undo){
  resetToast();
  const toast=$('toast');
  toast.firstElementChild.textContent=message;
  undoAction=undo;
  $('undo').hidden=!undo;
  (sheet.open?sheet:document.body).append(toast);
  toast.hidden=false;
  toastTimer=setTimeout(resetToast,5500);
}
$('undo').onclick=()=>{undoAction?.();resetToast()};
function paint(){
  cancelAnimationFrame(paintFrame);
  paintFrame=requestAnimationFrame(()=>disc(canvas,entries,winner));
}
function rotate(a){
  angle=a;
  canvas.style.transform='rotate('+a+'rad)';
}
function syncDots(){
  $('dots').style.transform='translateY('+(-names.scrollTop)+'px)';
}
let caretFrame;
function revealCaret(){
  cancelAnimationFrame(caretFrame);
  caretFrame=requestAnimationFrame(()=>{
    if(document.activeElement!==names||!names.clientHeight||names.selectionStart!==names.selectionEnd)return;
    const end=names.selectionEnd;
    if(end===names.value.length){
      names.scrollTop=names.scrollHeight;
    }else{
      // With wrap off each newline advances exactly one row, including blank lines.
      const pitch=parseFloat(getComputedStyle(names).lineHeight);
      const top=(names.value.slice(0,end).split('\n').length-1)*pitch;
      const bottom=top+pitch;
      if(top<names.scrollTop)names.scrollTop=Math.floor(top);
      else if(bottom>names.scrollTop+names.clientHeight)names.scrollTop=Math.ceil(bottom-names.clientHeight);
    }
    syncDots();
  });
}
function scan(value){
  const first=new Map(),repeated=new Set(),lines=[];
  for(const raw of value.split(/\r?\n/)){
    const name=raw.trim();
    const key=name.replace(/\s+/gu,' ').toLowerCase().normalize('NFC');
    const repeat=first.has(key);
    if(repeat)repeated.add(first.get(key));
    else if(name)first.set(key,name);
    lines.push({name,repeat,idx:first.size-1});
  }
  return {unique:[...first.values()],repeated:[...repeated],lines};
}
function repeatMessage(repeated){
  if(!repeated.length)return '';
  const labels=repeated.slice(0,3).map(name=>name.length>32?Array.from(name).slice(0,30).join('')+'…':name);
  const more=repeated.length>3?' and '+(repeated.length-3)+' more':'';
  return 'Repeated '+(repeated.length===1?'name':'names')+': '+labels.join(', ')+more;
}
function editor(){
  const {unique,lines,repeated}=scan(names.value);
  duplicates=repeated.length>0;
  // Invalid drafts stay editable without replacing the last valid wheel.
  if(!duplicates){
    savedNames=names.value;entries=unique;
    rotate(0);paint();persist();
  }
  const frag=document.createDocumentFragment();
  for(const {name,repeat,idx} of lines){
    const dot=document.createElement('i');
    if(repeat)dot.className='duplicate';
    else if(name)dot.style.setProperty('--dot',color(idx,unique.length));
    frag.append(dot);
  }
  $('dots').replaceChildren(frag);
  syncDots();
  $('warning').firstElementChild.textContent=repeatMessage(repeated);
  $('warning').hidden=resultsOpen||!duplicates;
  names.setAttribute('aria-invalid',String(duplicates));
  for(const el of document.querySelectorAll('.count')){
    el.textContent=panel.contains(el)?unique.length:entries.length;
  }
  buttons();
}
function buttons(){
  names.readOnly=busy;
  const empty=!names.value.trim();
  if(!empty)clearedNames=null;
  $('quick').hidden=resultsOpen||!empty;
  if($('quick').hidden)customRange(false);
  $('restore').hidden=resultsOpen||!empty||!clearedNames;
  $('clear').hidden=!resultsOpen&&empty;
  $('shuffle').disabled=busy||(!duplicates&&entries.length<2);
  $('shuffle').hidden=resultsOpen||(!duplicates&&!entries.length);
  $('sample').hidden=resultsOpen||duplicates||!!entries.length;
  $('clear').disabled=busy||!(resultsOpen?historyList.length:names.value);
  $('config').disabled=$('time').disabled=wheel.disabled=busy;
  $('edit').disabled=busy;
  wheel.classList.toggle('ready',!busy&&!duplicates&&entries.length>=2);
  $('hub').textContent=duplicates?'Edit':entries.length<2?'+':'Spin';
  wheel.setAttribute('aria-label',busy?'Spinning…':duplicates?'Edit repeated names':entries.length<2?'Add entries':'Spin the wheel');
}
function updateList(values){
  resetToast();
  names.value=values.join('\n');names.scrollTop=names.scrollLeft=0;editor();
}
names.oninput=()=>{resetToast();editor();revealCaret()};
names.onscroll=syncDots;
names.addEventListener('selectionchange',revealCaret);
new ResizeObserver(revealCaret).observe(names);
$('dedupe').onclick=()=>{updateList(scan(names.value).unique);names.focus()};
$('sample').onclick=()=>updateList(sample);
function customRange(open){
  $('rangeForm').hidden=!open;
  $('ranges').hidden=open;
  $('custom').textContent=open?'Cancel':'Custom';
  $('custom').setAttribute('aria-expanded',String(open));
  if(open){$('lastNumber').focus();$('lastNumber').select()}
}
$('custom').onclick=()=>customRange($('rangeForm').hidden);
function fillNumbers(count){
  if(busy||resultsOpen||names.value.trim()||!Number.isInteger(count)||count<2||count>1000)return;
  $('lastNumber').blur();
  updateList(Array.from({length:count},(_,i)=>String(i+1)));
  if(sheet.open)sheet.close();
  wheel.focus({preventScroll:true});
}
for(const button of $('ranges').children)button.onclick=()=>fillNumbers(+button.value);
$('rangeForm').onsubmit=e=>{e.preventDefault();fillNumbers($('lastNumber').valueAsNumber)};
$('restore').onclick=()=>{
  if(clearedNames&&!names.value.trim())updateList(clearedNames.split('\n'));
};
$('shuffle').onclick=()=>{
  const list=names.value.split('\n').filter(s=>s.trim());
  for(let i=list.length-1;i>0;i--){
    const j=randomInt(i+1);[list[i],list[j]]=[list[j],list[i]];
  }
  updateList(list);
};
$('clear').onclick=()=>{
  if(resultsOpen){
    const prior=historyList;
    historyList=[];historyView();persist();buttons();
    notify('Results cleared',()=>{historyList=prior;historyView();persist();buttons()});
  }else{
    clearedNames=names.value;
    names.blur();updateList([]);
  }
};
function historyView(){
  const ol=$('history').querySelector('ol');
  ol.replaceChildren();
  historyList.forEach((entry,i)=>{
    const li=document.createElement('li'),no=document.createElement('b');
    no.textContent='#'+(historyList.length-i);
    li.append(no,document.createTextNode(entry));ol.append(li);
  });
}
function tab(results){
  resultsOpen=results;
  $('entries').setAttribute('aria-pressed',String(!results));
  $('results').setAttribute('aria-pressed',String(results));
  $('editor').hidden=results;
  $('history').hidden=!results;
  $('warning').hidden=results||!duplicates;
  if(results)historyView();
  buttons();
}
$('entries').onclick=()=>{tab(false);if(!busy)names.focus()};
$('results').onclick=()=>tab(true);
function placePanel(){
  if(sheet.open)sheet.close();
  if(mobile.matches)sheet.append(panel);
  else main.append(panel);
  const collapsed=!mobile.matches&&folded;
  panel.hidden=collapsed;main.classList.toggle('folded',collapsed);
  $('reopen').hidden=!collapsed;
  const label=mobile.matches?'Done':'Collapse panel';
  $('collapse').title=label;$('collapse').setAttribute('aria-label',label);
}
function openPanel(focus=false){
  document.body.classList.remove('focus');syncScreen();
  resetToast();folded=false;placePanel();tab(false);
  if(mobile.matches){
    restHeight=innerHeight;
    sheet.showModal();
    fitSheet();
  }
  if(focus)names.focus();
}
$('collapse').onclick=()=>{
  if(sheet.open)sheet.close();
  else{folded=true;placePanel();$('reopen').focus()}
};
$('edit').onclick=$('reopen').onclick=()=>openPanel();
mobile.addEventListener('change',placePanel);
const viewport=window.visualViewport;
let restHeight=0,settleTimer,editing=false;
function fitSheet(){
  if(!sheet.open)return;
  const height=viewport?.height||innerHeight;
  const top=Math.max(0,viewport?.offsetTop||0);
  const resized=Math.max(restHeight,innerHeight)-height>90;
  // Some in-app browsers overlay the keyboard without resizing either viewport.
  const overlay=editing&&!resized&&navigator.maxTouchPoints>0&&Math.min(innerWidth,innerHeight)<600;
  const available=overlay?Math.round(height*.5):height;
  sheet.classList.toggle('fitted',resized||overlay);
  sheet.classList.toggle('compact',available<250);
  sheet.style.setProperty('--view-top',top+'px');
  sheet.style.setProperty('--view-height',Math.floor(available)+'px');
  revealCaret();
}
names.onfocus=()=>{
  clearTimeout(settleTimer);
  editing=true;
  revealCaret();
  // iOS may finish positioning the keyboard after the last resize event.
  settleTimer=setTimeout(fitSheet,350);
};
names.onblur=()=>{
  clearTimeout(settleTimer);
  editing=false;
  // Let a tap on a sheet action complete before moving its target.
  settleTimer=setTimeout(fitSheet,200);
};
sheet.onclose=()=>{
  customRange(false);
  clearTimeout(settleTimer);editing=false;
  sheet.classList.remove('fitted','compact');
  resetToast();document.body.append($('toast'));
};
$('lastNumber').onfocus=names.onfocus;
$('lastNumber').onblur=names.onblur;
viewport?.addEventListener('resize',fitSheet);
viewport?.addEventListener('scroll',fitSheet);
window.addEventListener('resize',fitSheet);
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelector('.dismiss')?.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
}
function refreshTime(){
  $('time').querySelector('span').textContent=seconds===60?'1 min':seconds+' sec';
  $('config').title='Spin settings · '+seconds+' sec';
}
function matchTime(){
  for(const option of $('choices').children)option.setAttribute('aria-pressed',String(+option.value===+$('seconds').value));
}
for(const s of [5,10,15,30]){
  const b=document.createElement('button');
  b.type='button';b.value=s;b.textContent=s+' sec';
  b.onclick=()=>{$('seconds').value=s;matchTime()};
  $('choices').append(b);
}
$('time').onclick=$('config').onclick=()=>{
  $('seconds').value=seconds;matchTime();$('preferences').showModal();
};
$('seconds').oninput=matchTime;
$('prefs').onsubmit=e=>{
  e.preventDefault();seconds=+$('seconds').value;refreshTime();persist();$('preferences').close();
};
function soundIcon(){
  $('sound').querySelector('use').setAttribute('href',sound?'#speaker':'#silent');
  $('sound').setAttribute('aria-pressed',String(sound));$('sound').title=sound?'Mute':'Unmute';
}
function armAudio(){
  if(!sound)return;
  try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();audioContext.resume().catch(()=>{})}catch{}
}
function note(hz,length,delay=0,level=.06){
  if(!sound||!audioContext)return;
  const ctx=audioContext,t=ctx.currentTime+delay,osc=ctx.createOscillator(),g=ctx.createGain();
  osc.type='triangle';osc.frequency.value=hz;
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(level,t+.003);
  g.gain.exponentialRampToValueAtTime(.0001,t+length);
  osc.connect(g);g.connect(ctx.destination);osc.start(t);osc.stop(t+length);
}
$('sound').onclick=()=>{sound=!sound;soundIcon();persist();armAudio();note(760,.13)};
const full=$('fullscreen');
function syncScreen(){
  const active=!!document.fullscreenElement||document.body.classList.contains('focus');
  full.querySelector('use').setAttribute('href',active?'#shrink':'#expand');
  full.title=active?'Exit full screen':document.fullscreenEnabled?'Full screen':'Focus mode';
  full.setAttribute('aria-label',full.title);
}
full.onclick=async()=>{
  try{
    if(document.body.classList.contains('focus'))document.body.classList.remove('focus');
    else if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen();
    else document.body.classList.toggle('focus');
  }catch{document.body.classList.toggle('focus')}
  syncScreen();
};
document.addEventListener('fullscreenchange',syncScreen);
function spin(){
  if(busy||document.querySelector('dialog[open]'))return;
  if(entries.length<2||duplicates){
    openPanel(!!entries.length||duplicates);
    if(entries.length===1&&!duplicates)notify('Enter at least two names to spin.');
    return;
  }
  resetToast();names.blur();armAudio();
  const n=entries.length,index=randomInt(n),start=wrap(angle),distance=travel(start,n,index,seconds);
  const startTime=performance.now(),duration=seconds*1000;
  let last=pointed(start,n),tick=-100,kick=-100;
  busy=true;buttons();wheel.classList.add('running');
  function frame(now){
    const t=Math.max(0,Math.min(1,(now-startTime)/duration));
    const a=start+distance*easing(t);
    const current=pointed(a,n);
    if(!reduced.matches||t===1)rotate(a);
    if(reduced.matches){
      const remaining=Math.ceil((1-t)*seconds)+'s';
      if($('hub').textContent!==remaining)$('hub').textContent=remaining;
    }
    if(last!==current){
      if(now-tick>42){note(850,.044,0,.037);tick=now}
      if(!reduced.matches&&now-kick>76){
        $('pointer').animate?.([{transform:'rotate(0)'},{transform:'rotate(-12deg)'},{transform:'rotate(0)'}],{duration:94});
        kick=now;
      }
      last=current;
    }
    if(t<1)requestAnimationFrame(frame);
    else{
      rotate(wrap(a));winner=index;paint();
      historyList.unshift(entries[index]);persist();
      [523,659,784,1047].forEach((hz,i)=>note(hz,.36,i*.085));
      setTimeout(announce,460);
    }
  }
  requestAnimationFrame(frame);
}
function announce(){
  const win=$('winner');
  $('picked').textContent=entries[winner];
  win.style.setProperty('--win',color(winner,entries.length));
  $('confetti').replaceChildren();
  if(!reduced.matches)for(let i=0;i<54;i++){
    const bit=document.createElement('i');
    bit.style.cssText='background:'+colors[i%colors.length]+';left:'+Math.random()*100+'%;animation-delay:'+Math.random()*.55+'s;animation-duration:'+(1.3+Math.random()*1.8)+'s';
    $('confetti').append(bit);
  }
  win.showModal();
}
$('remove').onclick=()=>$('winner').close('remove');
$('winner').onclose=()=>{
  const remove=$('winner').returnValue==='remove',idx=winner;
  $('winner').returnValue='';
  winner=-1;busy=false;wheel.classList.remove('running');
  if(remove){
    const prior=entries.slice();
    updateList(entries.filter((_,i)=>i!==idx));
    notify('Winner removed',()=>updateList(prior));
  }else{paint();buttons()}
  if(resultsOpen)historyView();
};
wheel.onclick=spin;
document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&window.scrollY<8&&!e.repeat&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&!e.target.closest('textarea,input,button,dialog,#guide')){
    e.preventDefault();spin();
  }
});
// Older versions stored duplicate lines. Keep them in the editor for review.
const initial=scan(savedNames);
if(initial.repeated.length){
  entries=initial.unique;savedNames=entries.join('\n');persist();paint();
}
placePanel();refreshTime();soundIcon();syncScreen();editor();
new ResizeObserver(paint).observe(wheel);
document.fonts.ready.then(paint);

// app.js — Color Pop To-Dos (vanilla)
// Data model: {id,title,notes,done,priority,due,tags,color,createdAt,updatedAt}

const LS_KEY = 'color_pop_todos_v1';
const COLORS = ['violet','sky','lime','amber','rose'];
const PRIORITY_ORDER = {high:3,med:2,low:1};

// Utils
function uid(){return Math.random().toString(36).slice(2)+Date.now().toString(36)}
function safeParse(s){try{return JSON.parse(s)}catch{return null}}
function dateISO(d){if(!d) return ''; const dt = new Date(d); if(isNaN(dt)) return ''; return dt.toISOString().slice(0,10)}
function daysUntil(iso){if(!iso) return null; const d=new Date(iso+'T00:00:00'); if(isNaN(d)) return null; const now=new Date(); const n0=new Date(now.getFullYear(),now.getMonth(),now.getDate()); const diff=d.getTime()-n0.getTime(); return Math.round(diff/(1000*60*60*24))}
function clamp(s,n=120){if(!s) return ''; return s.length>n? s.slice(0,n-1)+'…':s}

// State
let state = {
  items: [],
  theme: 'violet',
  compact: false,
  tab: 'tasks',
  query: '',
  filter: 'all',
  sort: 'smart',
  selectedId: null
};

// Elements
const el = (sel)=>document.querySelector(sel);
const listEl = el('#list');
const totalEl = el('#total');
const showingEl = el('#showing');
const qEl = el('#q');
const filterEl = el('#filter');
const sortEl = el('#sort');
const clearDoneBtn = el('#clear-done');
const addBtn = el('#add-btn');
const form = el('#task-form');
const fTitle = el('#f-title');
const fNotes = el('#f-notes');
const fPriority = el('#f-priority');
const fDue = el('#f-due');
const fTags = el('#f-tags');
const fColors = el('#f-colors');
const detailEl = el('#detail');
const detailInner = el('#detail-inner');
const tabs = document.querySelectorAll('.tab');

// Persistence
function save(){localStorage.setItem(LS_KEY,JSON.stringify({items:state.items,theme:state.theme,compact:state.compact,v:1}))}
function load(){const raw=localStorage.getItem(LS_KEY);const parsed=safeParse(raw);if(parsed?.items?.length){state.items=parsed.items;state.theme=parsed.theme||state.theme;state.compact=!!parsed.compact}else{seedSample()}}

function seedSample(){const now=Date.now();state.items=[
  {id:uid(),title:'Plan the week',notes:'Pick 3 high‑impact tasks and block time.',done:false,priority:'high',due:dateISO(now+2*86400000),tags:['focus'],color:'sky',createdAt:now,updatedAt:now},
  {id:uid(),title:'Walk + hydrate',notes:'10 minutes outside. Refill water bottle.',done:true,priority:'low',due:dateISO(now),tags:['health'],color:'lime',createdAt:now-86400000,updatedAt:now-3600000},
  {id:uid(),title:'Ship a tiny improvement',notes:'Small win > big plan. Make it delightful.',done:false,priority:'med',due:dateISO(now+6*86400000),tags:['momentum'],color:'rose',createdAt:now-2*86400000,updatedAt:now-2*86400000}
];save()}

// Render
function render(){renderList();renderCounts();renderInsights();save();}

function renderList(){const q=state.query.trim().toLowerCase();let list=[...state.items];
  if(state.filter==='open') list=list.filter(t=>!t.done);
  if(state.filter==='done') list=list.filter(t=>t.done);
  if(q) list=list.filter(t=>(`${t.title} ${t.notes||''} ${(t.tags||[]).join(' ')}`).toLowerCase().includes(q));

  const sorters = {
    smart:(a,b)=>{
      const aDone=a.done?1:0,bDone=b.done?1:0;if(aDone!==bDone) return aDone-bDone;
      const ad=daysUntil(a.due),bd=daysUntil(b.due);const aOver=ad!==null&&ad<0?1:0,bOver=bd!==null&&bd<0?1:0;if(aOver!==bOver) return bOver-aOver;
      const aNear=ad===null?9999:Math.abs(ad),bNear=bd===null?9999:Math.abs(bd);if(aNear!==bNear) return aNear-bNear;
      const pr=(PRIORITY_ORDER[b.priority]||0)-(PRIORITY_ORDER[a.priority]||0);if(pr) return pr;return (b.updatedAt||0)-(a.updatedAt||0);
    },
    due:(a,b)=>{const ad=a.due?new Date(a.due+'T00:00:00').getTime():Infinity;const bd=b.due?new Date(b.due+'T00:00:00').getTime():Infinity;return ad-bd},
    priority:(a,b)=>((PRIORITY_ORDER[b.priority]||0)-(PRIORITY_ORDER[a.priority]||0)),
    created:(a,b)=>(b.createdAt||0)-(a.createdAt||0)
  };
  list.sort(sorters[state.sort]||sorters.smart);

  listEl.innerHTML='';
  if(list.length===0){listEl.innerHTML='<div class="empty">No matches — try a different search or add a task.</div>';updateCounts(0);return}
  for(const t of list){const it=document.createElement('div');it.className='item';it.tabIndex=0;
    it.innerHTML=`<div class="checkbox" data-id="${t.id}" aria-label="Mark done">${t.done? '✓':''}</div>
      <div class="left">
        <div class="title-row"><div class="title ${t.done?'done':''}">${escapeHtml(t.title)}</div>
          <div class="meta"><span class="pill">${escapeHtml(priorityLabel(t.priority))}</span> <span class="due">${dueLabel(t.due)}</span> <span class="color-dot ${swClass(t.color)}"></span></div></div>
        <div class="note">${escapeHtml(clamp(t.notes, state.compact?60:120) || '—')}</div>
        <div class="tags">${(t.tags||[]).slice(0,4).map(tag=>`<span class="pill">#${escapeHtml(tag)}</span>`).join(' ')}</div>
      </div>`;
    // checkbox click
    it.querySelector('.checkbox').addEventListener('click',e=>{e.stopPropagation();toggleDone(t.id)});
    it.addEventListener('click',()=>openDetail(t.id));
    listEl.appendChild(it);
  }
  updateCounts(list.length);
}

function updateCounts(showing){totalEl.textContent=state.items.length;showingEl.textContent=showing}

function renderCounts(){/* placeholder - counts updated in renderList */}

function renderInsights(){const total=state.items.length;const done=state.items.filter(t=>t.done).length;const pct=total===0?0:Math.round((done/total)*100);
  el('#ins-completion').innerHTML=`<div style="font-size:28px;font-weight:700">${pct}%</div><div style="color:rgba(255,255,255,0.7)">${done} / ${total}</div>`;
  // priority mix
  const counts = state.items.reduce((acc,t)=>{acc[t.priority]=(acc[t.priority]||0)+1;return acc},{low:0,med:0,high:0});
  el('#ins-priority').innerHTML=`<div>High: ${counts.high}</div><div>Medium: ${counts.med}</div><div>Low: ${counts.low}</div>`;
  // due buckets
  const open = state.items.filter(t=>!t.done);
  const buckets={overdue:0,today:0,soon:0,later:0,none:0};
  for(const t of open){const d=daysUntil(t.due);if(d===null) buckets.none++;else if(d<0) buckets.overdue++;else if(d===0) buckets.today++;else if(d<=3) buckets.soon++;else buckets.later++}
  el('#ins-due').innerHTML=Object.entries(buckets).map(([k,v])=>`<div>${k}: ${v}</div>`).join('');
}

// helpers
function escapeHtml(s){if(!s) return '';return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;"})[c])}
function priorityLabel(k){return k==='high'?'High':k==='med'?'Medium':'Low'}
function swClass(c){return 'sw-'+(COLORS.includes(c)?c:'violet')}
function dueLabel(iso){const d=daysUntil(iso);if(d===null) return 'No due date'; if(d===0) return 'Due today'; if(d===1) return 'Due tomorrow'; if(d>1) return `Due in ${d} days`; return `Overdue by ${Math.abs(d)} days`}

// Actions
function toggleDone(id){state.items=state.items.map(t=>t.id===id?{...t,done:!t.done,updatedAt:Date.now()}:t);render()}
function openDetail(id){state.selectedId=id;const t=state.items.find(x=>x.id===id);if(!t) return;detailEl.setAttribute('aria-hidden','false');detailInner.innerHTML=detailHtml(t);bindDetailActions(t);}

function detailHtml(t){return `
  <div class="detail-head"><div style="font-weight:700">${escapeHtml(t.title)}</div><div style="color:rgba(255,255,255,0.7);font-size:12px">Created: ${new Date(t.createdAt).toLocaleString()} · Updated: ${new Date(t.updatedAt||t.createdAt).toLocaleString()}</div></div>
  <label>Title<input id="d-title" value="${escapeHtml(t.title)}" /></label>
  <label>Notes<textarea id="d-notes">${escapeHtml(t.notes||'')}</textarea></label>
  <div class="row">
    <label>Priority<select id="d-priority"><option value="low" ${t.priority==='low'?'selected':''}>Low</option><option value="med" ${t.priority==='med'?'selected':''}>Medium</option><option value="high" ${t.priority==='high'?'selected':''}>High</option></select></label>
    <label>Due<input id="d-due" type="date" value="${t.due||''}" /></label>
  </div>
  <label>Tags<input id="d-tags" value="${(t.tags||[]).join(', ')}" /></label>
  <label>Color</label>
  <div class="colors">${COLORS.map(c=>`<button class="color ${swClass(c)}" data-color="${c}" ${c===t.color?'aria-pressed="true"':''}></button>`).join('')}</div>
  <div style="display:flex;gap:8px;margin-top:10px"><button id="d-delete" class="btn danger">Delete</button><button id="d-dup" class="btn">Duplicate</button><button id="d-save" class="btn primary">Save</button><button id="d-close" class="btn">Close</button></div>
`}

function bindDetailActions(t){el('#d-close').addEventListener('click',()=>{detailEl.setAttribute('aria-hidden','true');state.selectedId=null});
  el('#d-delete').addEventListener('click',()=>{state.items=state.items.filter(x=>x.id!==t.id);state.selectedId=null;detailEl.setAttribute('aria-hidden','true');render();});
  el('#d-dup').addEventListener('click',()=>{const now=Date.now();const copy={...t,id:uid(),title:t.title+ ' (copy)',done:false,createdAt:now,updatedAt:now};state.items=[copy,...state.items];state.selectedId=copy.id;render();});
  el('#d-save').addEventListener('click',()=>{const title=el('#d-title').value.trim();if(!title) return alert('Title required');const notes=el('#d-notes').value;const priority=el('#d-priority').value;const due=el('#d-due').value;const tags=el('#d-tags').value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,10);const color=Array.from(detailInner.querySelectorAll('.color[aria-pressed]')).map(b=>b.dataset.color)[0]||t.color;state.items=state.items.map(x=>x.id===t.id?{...x,title,notes,priority,due,tags,color,updatedAt:Date.now()}:x);detailEl.setAttribute('aria-hidden','true');state.selectedId=null;render();});
  // color toggles inside detail
  for(const b of detailInner.querySelectorAll('.color')){b.addEventListener('click',()=>{for(const o of detailInner.querySelectorAll('.color')) o.removeAttribute('aria-pressed');b.setAttribute('aria-pressed','true');});}
  // simple inputs autoclose on enter
}

// Form actions
addBtn.addEventListener('click',()=>{const title=fTitle.value.trim();if(!title) return;const notes=fNotes.value;const priority=fPriority.value;const due=fDue.value;const tags=fTags.value.split(',').map(s=>s.trim()).filter(Boolean).slice(0,6);const color=Array.from(fColors.querySelectorAll('.color[aria-checked]')).map(b=>b.dataset.color)[0]||'violet';const now=Date.now();const it={id:uid(),title,notes,done:false,priority,due,tags,color,createdAt:now,updatedAt:now};state.items=[it,...state.items];fTitle.value='';fNotes.value='';fDue.value='';fTags.value='';for(const b of fColors.querySelectorAll('.color')) b.removeAttribute('aria-checked');fColors.querySelector('.color')?.setAttribute('aria-checked','true');render();});

// color selection in composer
for(const b of fColors.querySelectorAll('.color')){b.addEventListener('click',()=>{for(const o of fColors.querySelectorAll('.color')) o.removeAttribute('aria-checked');b.setAttribute('aria-checked','true');});}

// search/filter/sort
qEl.addEventListener('input',e=>{state.query=e.target.value;render()});filterEl.addEventListener('change',e=>{state.filter=e.target.value;render()});sortEl.addEventListener('change',e=>{state.sort=e.target.value;render()});clearDoneBtn.addEventListener('click',()=>{state.items=state.items.filter(t=>!t.done);if(state.selectedId && !state.items.find(t=>t.id===state.selectedId)) state.selectedId=null;render()});

// tabs
tabs.forEach(b=>b.addEventListener('click',()=>{const tab=b.dataset.tab;tabs.forEach(x=>x.setAttribute('aria-selected','false'));b.setAttribute('aria-selected','true');document.querySelectorAll('.view').forEach(v=>v.classList.remove('view-active'));el('#view-'+tab).classList.add('view-active');state.tab=tab;render()}));

// export/import/reset
el('#export').addEventListener('click',()=>{const data=JSON.stringify({items:state.items,theme:state.theme,compact:state.compact,v:1},null,2);const blob=new Blob([data],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='todos.json';a.click();URL.revokeObjectURL(url);});
el('#import-file').addEventListener('change',e=>{const f=e.target.files[0];if(!f) return;const r=new FileReader();r.onload=()=>{const parsed=safeParse(r.result);if(parsed?.items?.length){state.items=parsed.items;state.theme=parsed.theme||state.theme;state.compact=!!parsed.compact;render();}};r.readAsText(f);});
el('#reset').addEventListener('click',()=>{localStorage.removeItem(LS_KEY);state.items=[];render();});

// helpers for theme and compact
for(const b of document.querySelectorAll('#s-colors .color')){b.addEventListener('click',()=>{state.theme=b.dataset.color;document.documentElement.style.setProperty('--accent',getComputedStyle(b).backgroundImage);for(const o of document.querySelectorAll('#s-colors .color')) o.removeAttribute('aria-pressed');b.setAttribute('aria-pressed','true');});}

document.getElementById('compact').addEventListener('change',e=>{state.compact=e.target.checked;render()});

// init
load();render();

// helper: on load, set initial composer color selected
fColors.querySelector('.color')?.setAttribute('aria-checked','true');

// small utility to ensure keyboard accessibility
listEl.addEventListener('keydown',e=>{const it=document.activeElement; if(it && it.classList.contains('item')){if(e.key==='Enter') it.click(); if(e.key===' '){const cb=it.querySelector('.checkbox'); cb.click(); e.preventDefault();}}});

console.log('Color Pop To-Dos ready');

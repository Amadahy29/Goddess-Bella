/* Shared helpers: content loading, item rendering, login (client-side gate). */

async function sha256Hex(str){
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,'0')).join('');
}

async function loadContent(){
  try{
    const r = await fetch('content.json?'+Date.now());
    return await r.json();
  }catch(e){ return []; }
}

function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function safeUrl(u){ u=(u||'').trim(); if(/^https?:\/\//i.test(u)) return u; if(/^(javascript|data):/i.test(u)||u==='') return '#'; return u; }
function isVideoFile(u){ return /\.(mp4|webm|mov|m4v)(\?|$)/i.test(u||''); }

/* unlocked=false -> blurred teaser + buy button; unlocked=true -> clear preview + open button */
function renderItem(i, unlocked){
  const type = i.type==='video' ? '🎬 VIDEO' : '📷 PICS';
  const thumb = i.thumb ? `style="background-image:url('${esc(i.thumb)}')"` : '';
  const price = i.price ? `<span class="price">${esc(i.price)}</span>` : '';
  let action;
  if(unlocked && i.url && isVideoFile(i.url)){
    action = `<video controls playsinline preload="metadata" style="width:100%;border-radius:6px" src="${esc(safeUrl(i.url))}"></video>`;
  }else if(unlocked && i.url){
    action = `<a class="btn primary" href="${esc(safeUrl(i.url))}" target="_blank" rel="noopener">Open</a>`;
  }else if(i.buyUrl){
    action = `<a class="btn primary" href="${esc(safeUrl(i.buyUrl))}" target="_blank" rel="noopener">Buy ${i.price?('· '+esc(i.price)):''}</a>`;
  }else{
    action = `<a class="btn primary" href="https://t.me/GoddessBellaBot" target="_blank" rel="noopener">Ask the Bot</a>`;
  }
  return `<div class="item">
    <div class="wrapthumb"><span class="badge">${type}</span>
      ${unlocked?'':'<div class="lock">🔒</div>'}
      <div class="thumb ${unlocked?'':'locked'}" ${thumb}></div></div>
    <div class="meta"><b>${esc(i.title)}</b><small style="color:var(--muted)">${esc(i.date||'')}</small>${price}${action}</div>
  </div>`;
}

/* ---- session ---- */
function getSession(){ try{return JSON.parse(sessionStorage.getItem('bella_session')||'null');}catch(e){return null;} }
function setSession(s){ try{sessionStorage.setItem('bella_session',JSON.stringify(s));}catch(e){} }
function logout(){ try{sessionStorage.removeItem('bella_session');}catch(e){} location.reload(); }

async function tryLogin(username, password){
  const r = await fetch('users.json?'+Date.now());
  const users = await r.json();
  const u = users.find(x=>x.u.toLowerCase()===username.trim().toLowerCase());
  if(!u) return null;
  const h = await sha256Hex(u.salt+':'+password);
  if(h!==u.h) return null;
  const s = {u:u.u, role:u.role, t:Date.now()};
  setSession(s); return s;
}

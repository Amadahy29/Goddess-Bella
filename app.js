/* Shared helpers (Supabase edition + per-video purchases). Needs supabase-js + config.js loaded first. */
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function safeUrl(u){ return /^https?:\/\//i.test(u||'') ? u : '#'; }
function money(p){ if(p===null||p===undefined||p==='') return ''; const n=Number(p); return CURRENCY_SYMBOL+(n%1?n.toFixed(2):n); }
function teaserUrl(path){ return path ? sb.storage.from('teasers').getPublicUrl(path).data.publicUrl : ''; }
function refOf(p){ return p.id.replace(/-/g,'').slice(0,6).toUpperCase(); }

async function loadPublic(){
  const {data} = await sb.from('public_items').select('*').order('created_at',{ascending:false}).limit(8);
  return data || [];
}

/* Everything a logged-in member needs: items + their own purchases + files they are allowed to see. */
async function loadVault(me){
  const [c,p,f] = await Promise.all([
    sb.from('content').select('*').order('created_at',{ascending:false}),
    sb.from('purchases').select('*').eq('user_id',me.id),
    sb.from('content_files').select('*')   // row-level security returns only unlocked ones
  ]);
  const purchases={}; (p.data||[]).forEach(x=>purchases[x.content_id]=x);
  const files={}; (f.data||[]).forEach(x=>files[x.content_id]=x);
  return (c.data||[]).map(i=>({item:i, purchase:purchases[i.id]||null, file:files[i.id]||null,
    paid: me.role==='admin' || (purchases[i.id]&&purchases[i.id].status==='paid')}));
}

/* entry = {item, purchase, file, paid}  |  null -> public (not logged in) card */
function renderItem(i, entry){
  const item = entry ? entry.item : i;
  const type = item.type==='video' ? '🎬 VIDEO' : '📷 PICS';
  const t = teaserUrl(item.teaser_path);
  const thumb = t ? `style="background-image:url('${esc(t)}')"` : '';
  const unlocked = !!(entry && entry.paid);
  const price = item.price!=null ? `<span class="price">${esc(money(item.price))}</span>` : '';
  const date = item.created_at ? item.created_at.slice(0,10) : '';
  let action;
  if(!entry){
    action = item.buy_url
      ? `<a class="btn primary" href="${esc(safeUrl(item.buy_url))}" target="_blank" rel="noopener">Buy</a>`
      : `<a class="btn primary" href="members.html">Log in to buy</a>`;
  }else if(unlocked){
    const f = entry.file;
    if(f && f.vault_path) action = `<button class="btn primary" data-vault="${esc(f.vault_path)}" data-type="${esc(item.type)}">${item.type==='video'?'▶ Play':'Open'}</button>`;
    else if(f && f.external_url) action = `<a class="btn primary" href="${esc(safeUrl(f.external_url))}" target="_blank" rel="noopener">Open</a>`;
    else action = `<span class="sub" style="margin:0">Unlocked ✓</span>`;
  }else if(entry.purchase){
    action = `<button class="btn ghost" data-buy="${esc(item.id)}">⏳ Awaiting confirmation · payment details</button>`;
  }else{
    action = `<button class="btn primary" data-buy="${esc(item.id)}">Buy ${price?('· '+esc(money(item.price))):''}</button>`;
  }
  return `<div class="item">
    <div class="wrapthumb"><span class="badge">${type}</span>
      ${unlocked?'':'<div class="lock">🔒</div>'}
      <div class="thumb ${unlocked?'':'locked'}" ${thumb}></div></div>
    <div class="meta"><b>${esc(item.title)}</b><small style="color:var(--muted)">${esc(date)}</small>${price}${action}</div>
  </div>`;
}

/* ---- opening unlocked files (1-hour signed link; works only if RLS says this member paid) ---- */
async function openVault(path,type){
  const {data,error} = await sb.storage.from('vault').createSignedUrl(path, 3600);
  if(error||!data){ alert('Could not open this item. Please log in again, or contact Bella if you already paid.'); return; }
  if(type==='video'){
    closeModal();
    const bg=document.createElement('div'); bg.className='modal-bg'; bg.id='modalbg';
    bg.innerHTML=`<div class="modal" style="max-width:720px"><video controls controlsList="nodownload noremoteplayback" disablePictureInPicture oncontextmenu="return false" playsinline autoplay style="width:100%;border-radius:6px" src="${esc(data.signedUrl)}"></video>
      <button class="btn ghost" style="margin-top:12px" data-close>Close</button></div>`;
    document.body.appendChild(bg);
  }else window.open(data.signedUrl,'_blank','noopener');
}

/* ---- payment flow ---- */
function closeModal(){ const m=document.getElementById('modalbg'); if(m) m.remove(); }

async function startPurchase(contentId){
  const me = await currentRole(); if(!me){ location.href='members.html'; return; }
  let {data:p} = await sb.from('purchases').select('*').eq('user_id',me.id).eq('content_id',contentId).maybeSingle();
  if(!p){
    const r = await sb.from('purchases').insert({user_id:me.id,content_id:contentId}).select().single();
    if(r.error){ alert('Could not start this purchase. Please try again.'); return; }
    p = r.data;
  }
  if(p.status==='paid'){ location.reload(); return; }
  const {data:item} = await sb.from('content').select('title,price').eq('id',contentId).single();
  showPayModal(item,p,me);
  if(typeof onPurchaseChanged==='function') onPurchaseChanged();
}

function showPayModal(item,p,me){
  closeModal();
  const ref = refOf(p), amt = Number(item.price||0);
  const rev = (REVOLUT_USER && amt>0)
    ? `https://revolut.me/${encodeURIComponent(REVOLUT_USER)}?amount=${Math.round(amt*100)}&currency=${encodeURIComponent(CURRENCY)}&note=${encodeURIComponent(ref)}`
    : '';
  const bg=document.createElement('div'); bg.className='modal-bg'; bg.id='modalbg';
  bg.innerHTML=`<div class="modal">
    <h3>${esc(item.title)}</h3>
    <div class="amt">${esc(money(amt))}</div>
    <p>1. Pay with Revolut. <b>Put this reference in the payment note</b> so your payment can be matched:</p>
    <div class="ref">${esc(ref)}</div>
    ${rev?`<a class="btn primary" href="${esc(rev)}" target="_blank" rel="noopener">Pay ${esc(money(amt))} with Revolut</a>`:''}
    <p>2. After paying, your video unlocks as soon as Bella confirms the payment. Come back to this page and refresh. Your username: <b>${esc(me.username)}</b></p>
    <p>Prefer to tip another way? <a href="${esc(THRONE_URL)}" target="_blank" rel="noopener">Throne</a> — then message the <a href="${esc(SUPPORT_BOT)}" target="_blank" rel="noopener">bot</a> with your username and reference <b>${esc(ref)}</b>.</p>
    <button class="btn ghost" data-close>Close</button>
  </div>`;
  document.body.appendChild(bg);
}

document.addEventListener('click',e=>{
  const v=e.target.closest('[data-vault]'); if(v){ openVault(v.dataset.vault, v.dataset.type); return; }
  const b=e.target.closest('[data-buy]'); if(b){ startPurchase(b.dataset.buy); return; }
  if(e.target.closest('[data-close]') || e.target.id==='modalbg') closeModal();
});

/* ---- auth ---- */
async function currentUser(){
  const {data} = await sb.auth.getSession();
  return data.session ? data.session.user : null;
}
async function currentRole(){
  const u = await currentUser(); if(!u) return null;
  const {data} = await sb.from('profiles').select('role,username').eq('id',u.id).single();
  return data ? {id:u.id, role:data.role, username:data.username} : null;
}
async function login(username, password){
  let name = username.trim().toLowerCase();
  const email = name.includes('@') ? name : name+'@'+LOGIN_DOMAIN;
  const {error} = await sb.auth.signInWithPassword({email, password});
  return !error;
}
async function logout(){ await sb.auth.signOut(); location.reload(); }

/* ---- live ---- */
async function getLive(){
  const {data} = await sb.from('live_state').select('*').eq('id',1).maybeSingle();
  return data;
}

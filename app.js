let db = {players:[], sessions:[]}, currentPage = "home", selectedPlayer = null, deferredPrompt = null;
let supabaseClient = null, authUser = null, linkedPlayerId = null, authReady = false, adminPlayerCatalog = [];

function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function initials(n) { return String(n||"?").split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase(); }
function avatarMarkup(player, extraClass="") { const url=player?.avatarUrl||player?.avatar_url; return url ? `<span class="avatar ${extraClass}"><img src="${esc(url)}" alt="Foto ${esc(player.name||"pemain")}" loading="lazy"></span>` : `<span class="avatar ${extraClass}">${initials(player?.name)}</span>`; }
function total(p) { return (p.wins||0)+(p.losses||0)+(p.draws||0); }
function rate(p) { return total(p) ? (p.wins/total(p)*100).toFixed(1) : "0.0"; }
function communityPoints(p) { return Number(p.allTimePoints ?? p.all_time_points ?? 0); }
function sortedPlayers() {
  return [...db.players].sort((a,b)=>(communityPoints(b)-communityPoints(a))||((b.wins||0)-(a.wins||0))||a.name.localeCompare(b.name));
}
function playerRank(player) {
  const sorted=sortedPlayers(); let rank=0, previous=null;
  for(let i=0;i<sorted.length;i++){
    const pts=communityPoints(sorted[i]), wins=sorted[i].wins||0; if(!previous||pts!==previous.pts||wins!==previous.wins) rank=i+1;
    if(sorted[i].id===player.id) return rank; previous={pts,wins};
  }
  return 0;
}
function fmtDate(d) { if(!d)return "Date not set"; const dt=/^\d{4}-\d{2}-\d{2}$/.test(d)?new Date(d+"T00:00:00"):new Date(d); return Number.isNaN(dt.getTime())?"Date not set":dt.toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"}); }
function toast(msg) { const el=document.querySelector("#toast"); if(!el)return; el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2400); }
function go(page) {
  if(page === "profile" && !authUser) { openAuth(); return; }
  if(page === "profile" && authUser && !linkedPlayerId) { openAuth(true); return; }
  currentPage=page;
  document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+page));
  document.querySelectorAll(".nav-item,.desktop-nav-item").forEach(x=>x.classList.toggle("active",x.dataset.nav===page));
  render(); window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click",e=>{const n=e.target.closest("[data-nav]");if(n){e.preventDefault();go(n.dataset.nav);}});
function render() { renderHome(); renderPlayers(); renderSessions(); renderProfile(); renderPlayerDetail(); }

function renderHome() {
  const totals=db.players.reduce((a,p)=>({games:a.games+(p.games||0),wins:a.wins+(p.wins||0),losses:a.losses+(p.losses||0),ties:a.ties+(p.draws||p.ties||0)}),{games:0,wins:0,losses:0,ties:0});
  const decided=totals.wins+totals.losses+totals.ties;
  const winRate=decided?(totals.wins/decided*100).toFixed(1):"0.0";
  const stats=[
    ["GAMES",totals.games,"Total matches"],
    ["WINS",totals.wins,"Match victories"],
    ["LOSSES",totals.losses,"Match losses"],
    ["WIN RATE",`${winRate}%`,"Community win rate"]
  ];
  document.querySelector("#communityStats").innerHTML=stats.map(x=>`<div class="home-stat-card"><span>${x[0]}</span><strong>${esc(x[1])}</strong><small>${esc(x[2])}</small></div>`).join("");
  document.querySelector("#homeSessionCount").textContent=`${db.sessions.length} published sessions · ${db.players.length} registered players`;
  document.querySelector("#homeLeaderboard").innerHTML=sortedPlayers().slice(0,5).map(p=>`<div class="home-rank-row ${playerRank(p)===1?"rank-gold":playerRank(p)===2?"rank-silver":playerRank(p)===3?"rank-bronze":""}"><span class="home-rank-num">${String(playerRank(p)).padStart(2,"0")}</span>${avatarMarkup(p)}<div class="person-meta"><b>${esc(p.name)}</b></div><span class="home-mini-stat">${p.sessions||0}</span><span class="home-mini-stat">${p.games||0}</span><span class="home-mini-stat">${p.wins||0}</span><span class="home-mini-stat">${p.losses||0}</span><span class="home-mini-stat">${p.draws||0}</span><span class="home-mini-stat">${rate(p)}%</span><strong class="home-rank-score">${communityPoints(p)} <small>PTS</small></strong></div>`).join("")||'<p class="footer-note">Belum ada data leaderboard.</p>';
  document.querySelector("#homeSessions").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(s=>`<button class="home-session-card" type="button" data-session="${s.id}"><span class="home-session-date">${fmtDate(s.date)}</span><b>${esc(s.name)}</b><small>♙ ${s.players||0} pemain · ${esc(s.venue||"Venue TBA")}</small></button>`).join("")||'<p class="footer-note">Belum ada sesi tercatat.</p>';
  document.querySelectorAll('.home-session-card[data-session]').forEach(b=>b.addEventListener('click',()=>showSession(b.dataset.session)));
}

function renderPlayers() {
  const q=(document.querySelector("#playerSearch")?.value||"").toLowerCase();
  const arr=sortedPlayers().filter(p=>p.name.toLowerCase().includes(q));
  document.querySelector("#playerCount").textContent=`${arr.length} PLAYERS · ALL TIME`;
  const totals=db.players.reduce((a,p)=>({games:a.games+(p.games||0),wins:a.wins+(p.wins||0),losses:a.losses+(p.losses||0),draws:a.draws+(p.draws||0)}),{games:0,wins:0,losses:0,draws:0});
  const decided=totals.wins+totals.losses+totals.draws;
  const overallRate=decided?(totals.wins/decided*100).toFixed(1):"0.0";
  document.querySelector("#playerGrid").innerHTML=arr.length?`<section class="panel standing-panel"><div class="standing-caption"><div><p class="eyebrow">SERVE HOUSE RANKING</p><h3>All-Time Standing</h3><p class="standing-subtitle">+10 points per attendance and +20 per session win.</p></div><span class="standing-tag">ALL TIME</span></div><div class="standing-scroll"><table class="standing-table"><thead><tr><th>RANK</th><th>PLAYER</th><th>SESSIONS</th><th>G</th><th>W</th><th>L</th><th>T</th><th>WIN RATE</th><th class="points-head">TOTAL PTS</th></tr></thead><tbody>${arr.map(p=>`<tr data-player="${p.id}" tabindex="0"><td><span class="standing-rank ${playerRank(p)<=3?'top-rank':''}">${String(playerRank(p)).padStart(2,'0')}</span></td><td><div class="standing-player">${avatarMarkup(p)}<b>${esc(p.name)}</b></div></td><td>${p.sessions||0}</td><td>${p.games||0}</td><td>${p.wins||0}</td><td>${p.losses||0}</td><td>${p.draws||0}</td><td>${rate(p)}%</td><td class="points-cell">${communityPoints(p)} <small>PTS</small></td></tr>`).join("")}</tbody></table></div><p class="standing-footnote">All-Time Points = (jumlah sesi hadir × 10) + (jumlah sesi dengan P tertinggi × 20). Poin P pada setiap sesi tetap menjadi catatan historis dan tidak dijumlahkan ke All-Time.</p></section><aside class="panel standing-overview"><p class="eyebrow">COMMUNITY OVERVIEW</p><h3>Historical match stats</h3><p class="standing-subtitle">Ringkasan statistik yang tersedia dari recap sesi.</p><div class="overview-metrics"><div><span>GAMES</span><strong>${totals.games}</strong></div><div><span>WINS</span><strong>${totals.wins}</strong></div><div><span>LOSSES</span><strong>${totals.losses}</strong></div><div><span>WIN RATE</span><strong>${overallRate}%</strong></div></div><div class="overview-note"><span class="overview-dot"></span><span>${db.players.length} players across ${db.sessions.length} published sessions.</span></div></aside>`:'<div class="empty">Pemain tidak ditemukan.</div>';
  document.querySelectorAll("[data-player]").forEach(el=>{const open=()=>{selectedPlayer=el.dataset.player;go("player-detail");};el.onclick=open;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}};});
}

function renderSessions() {
  document.querySelector("#sessionList").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s=>`<article class="session-card"><div><span class="pill success">PUBLISHED</span><h3 style="margin-top:9px">${esc(s.name)}</h3><p>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBA")}</p><p style="margin-top:6px">${s.players} players · historical standings</p><p style="margin-top:4px;color:var(--muted);font-size:13px">Session leader${s.leaders.length>1?'s':''}: ${esc(s.leaders.join(" & "))}</p></div><button data-session="${s.id}">View standing ↗</button></article>`).join("")||'<div class="empty">Belum ada sesi.</div>';
  document.querySelectorAll("[data-session]").forEach(btn=>btn.onclick=()=>showSession(btn.dataset.session));
}

function showSession(id) {
  const s=db.sessions.find(x=>x.id===id);if(!s)return;
  const html=`<div class="page-intro"><p class="eyebrow">SESSION ARCHIVE</p><h1>${esc(s.name)}<span class="accent">.</span></h1><p>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBA")}</p></div><section class="panel"><div class="panel-heading"><div><p class="eyebrow">SESSION STANDING</p><h3>PDLUP leaderboard</h3></div><span class="pill success">PUBLISHED</span></div><div class="session-detail"><table><thead><tr><th>Rank</th><th>Player</th><th>G</th><th>W–L–T</th><th>Diff</th><th>+M</th><th>Pts</th></tr></thead><tbody>${s.standing.map((r,i)=>`<tr><td>${i===0||r[6]!==s.standing[i-1][6]?i+1:s.standing.findIndex(x=>x[6]===r[6])+1}</td><td>${esc(r[0])}</td><td>${r[7]}</td><td>${r[1]}–${r[2]}–${r[3]}</td><td>${r[4]}</td><td>${r[5]}</td><td>${r[6]}</td></tr>`).join("")}</tbody></table></div></section><p class="footer-note">Sumber: rekap historis Serve House. G = games; W–L–T = wins, losses, ties; Diff = point difference; +M = compensation; Pts = poin pada sesi ini saja, bukan All-Time Points.</p><button class="secondary-btn" style="margin-top:16px" onclick="go('sessions')">← Back to sessions</button>`;
  document.querySelector("#page-session-detail").innerHTML=html;go("session-detail");
}

function renderProfile() {
  if(!authUser) { document.querySelector("#profileContent").innerHTML = '<section class="panel"><h3>Login untuk membuka profil</h3><p class="muted">Profil personal terhubung ke akun Google lo.</p><button class="primary-btn" onclick="openAuth()">Continue with Google</button></section>'; return; }
  if(!linkedPlayerId) { document.querySelector("#profileContent").innerHTML = '<section class="panel"><h3>Klaim player profile</h3><p class="muted">Pilih nama yang sesuai dengan data rekap Serve House.</p><button class="primary-btn" onclick="openAuth(true)">Claim profile</button></section>'; return; }
  const p=db.players.find(x=>x.id===linkedPlayerId); if(!p){document.querySelector("#profileContent").innerHTML='<section class="panel"><h3>Profil belum tersedia</h3><p class="muted">Hubungi admin Serve House.</p></section>';return;}
  renderProfileCard(p,"#profileContent","MY PROFILE");
}
function renderPlayerDetail() {
  const p=db.players.find(x=>x.id===selectedPlayer)||sortedPlayers()[0];if(!p)return;
  renderProfileCard(p,"#playerDetailContent","PLAYER PROFILE");
}
function renderProfileCard(p,target,eyebrow) {
  const ranking=playerRank(p);
  const history=(p.sessionStats||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
  document.querySelector(target).innerHTML=`${eyebrow==="MY PROFILE"?`<section class="panel profile-edit-panel"><div class="panel-heading"><div><p class="eyebrow">ACCOUNT SETTINGS</p><h3>Edit profile</h3><p class="muted">Perbarui nama tampilan dan foto profil. Foto akan tampil sebagai avatar di leaderboard dan seluruh standing.</p></div></div><form id="playerProfileForm" class="profile-edit-form"><label>Nama pemain<input id="myProfileName" maxlength="80" required value="${esc(p.name)}"></label><div class="profile-photo-field"><label for="myProfilePhoto">Foto profil komunitas</label><div class="profile-photo-picker"><div id="profilePhotoPreview" class="profile-photo-preview">${avatarMarkup(p,"profile-photo-preview-avatar")}</div><div class="profile-photo-control"><input id="myProfilePhoto" type="file" accept="image/jpeg,image/png,image/webp"><small>Upload foto sendiri dari galeri HP atau komputer. Tidak mengambil foto akun Google. JPG, PNG, atau WebP · Maks. 3 MB.</small></div></div></div><div class="profile-edit-actions"><button class="primary-btn" type="submit" id="saveMyProfile">Simpan perubahan</button><button class="secondary-btn" type="button" id="removeMyPhoto" ${p.avatarUrl?"":"hidden"}>Hapus foto</button></div><p id="profileEditMessage" class="auth-error" aria-live="polite"></p></form></section>`:""}<div class="profile-hero">${avatarMarkup(p)}<div><p class="eyebrow">${eyebrow}</p><h1>${esc(p.name)}</h1><p>Serve House community player · Historical session record</p></div></div><div class="profile-grid"><div class="profile-stat"><small>GAMES PLAYED</small><strong>${p.games||0}</strong></div><div class="profile-stat"><small>WIN RATE</small><strong>${rate(p)}%</strong></div><div class="profile-stat"><small>WINS</small><strong>${p.wins||0}</strong></div><div class="profile-stat"><small>LOSSES</small><strong>${p.losses||0}</strong></div><div class="profile-stat"><small>TIES</small><strong>${p.draws||0}</strong></div><div class="profile-stat"><small>POINT DIFFERENCE</small><strong>${p.diff||0}</strong></div><div class="profile-stat"><small>ALL-TIME POINTS</small><strong>${communityPoints(p)}</strong></div></div><div class="profile-layout"><section class="panel"><div class="panel-heading"><div><p class="eyebrow">SESSION HISTORY</p><h3>Performance by session</h3></div></div>${history.length?`<div class="session-detail"><table><thead><tr><th>Session</th><th>W–L–T</th><th>G</th><th>Diff</th><th>+M</th><th>Pts</th></tr></thead><tbody>${history.map(h=>`<tr><td>${fmtDate(h.date)}<br><small>${esc(h.sessionName)}</small></td><td>${h.wins}–${h.losses}–${h.draws}</td><td>${h.games}</td><td>${h.diff}</td><td>${h.compensation}</td><td>${h.points}</td></tr>`).join("")}</tbody></table></div>`:'<p class="footer-note">Belum ada sesi tercatat.</p>'}</section><section class="panel"><p class="eyebrow">PLAYER SUMMARY</p><h3>At a glance</h3><div class="rank-row"><div class="person-meta"><b>All-Time rank</b><small>Based on attendance and session wins</small></div><div class="rank-value">#${ranking||"–"}</div></div><div class="rank-row"><div class="person-meta"><b>Sessions attended</b></div><div class="rank-value">${p.sessions||0}</div></div><div class="rank-row"><div class="person-meta"><b>Session wins</b></div><div class="rank-value">${p.sessionsWon||0}</div></div><div class="rank-row"><div class="person-meta"><b>Draws</b></div><div class="rank-value">${p.draws||0}</div></div><p class="footer-note">All-Time Points = hadir (+10) + menang sesi (+20). Poin P pada masing-masing sesi tidak ditambahkan ke All-Time.</p></section></div>`;
}

async function loadSupabaseData(){
  const [standingRes, sessionsRes, participantsRes, sessionStandingRes, playersCatalogRes] = await Promise.all([
    supabaseClient.from("sh_all_time_standings").select("player_id,full_name,display_name,sessions_attended,sessions_won,total_matches,total_match_wins,total_match_losses,total_match_ties,all_time_points,rank"),
    supabaseClient.from("sh_sessions").select("id,session_title,session_date,venue,status").eq("status","published").order("session_date",{ascending:false}),
    supabaseClient.from("sh_session_participants").select("session_id,player_id"),
    supabaseClient.from("sh_session_standings").select("session_id,player_id,games,wins,losses,ties,point_diff,bonus_points,session_points"),
    supabaseClient.from("players").select("id,full_name,display_name,avatar_url,is_active")
  ]);
  const errors=[standingRes,sessionsRes,participantsRes,sessionStandingRes,playersCatalogRes].filter(r=>r.error);
  if(errors.length) throw new Error(errors.map(r=>r.error.message).join(" | "));
  adminPlayerCatalog=(playersCatalogRes.data||[]).map(p=>({id:p.id,name:p.display_name||p.full_name,fullName:p.full_name,isActive:p.is_active,avatarUrl:p.avatar_url||null}));
  const alltime=new Map(standingRes.data.map(x=>[x.player_id,x]));
  const sessionById=new Map(sessionsRes.data.map(x=>[x.id,x]));
  const statsByPlayer=new Map();
  for(const row of sessionStandingRes.data){
    const sess=sessionById.get(row.session_id); if(!sess)continue;
    if(!statsByPlayer.has(row.player_id))statsByPlayer.set(row.player_id,{games:0,wins:0,losses:0,draws:0,diff:0,compensation:0,sessionStats:[]});
    const st=statsByPlayer.get(row.player_id);
    st.games+=row.games||0; st.wins+=row.wins||0; st.losses+=row.losses||0; st.draws+=row.ties||0; st.diff+=row.point_diff||0; st.compensation+=row.bonus_points||0;
    st.sessionStats.push({sessionId:sess.id,sessionName:sess.session_title,date:sess.session_date,wins:row.wins||0,losses:row.losses||0,draws:row.ties||0,diff:row.point_diff||0,compensation:row.bonus_points||0,points:row.session_points||0,games:row.games||0});
  }
  db.players=standingRes.data.map(row=>{
    const st=statsByPlayer.get(row.player_id)||{games:0,wins:0,losses:0,draws:0,diff:0,compensation:0,sessionStats:[]};
    const catalog=adminPlayerCatalog.find(x=>x.id===row.player_id); return {id:row.player_id,name:row.display_name||row.full_name,fullName:row.full_name,avatarUrl:catalog?.avatarUrl||null,sessions:Number(row.sessions_attended||0),sessionsWon:Number(row.sessions_won||0),allTimePoints:Number(row.all_time_points||0),rank:Number(row.rank||0),...st};
  });
  const attendanceBySession=new Map(); for(const row of participantsRes.data)attendanceBySession.set(row.session_id,(attendanceBySession.get(row.session_id)||0)+1);
  const standingsBySession=new Map();
  for(const row of sessionStandingRes.data){if(!standingsBySession.has(row.session_id))standingsBySession.set(row.session_id,[]);const pl=db.players.find(p=>p.id===row.player_id);if(pl)standingsBySession.get(row.session_id).push([pl.name,row.wins,row.losses,row.ties,row.point_diff,row.bonus_points,row.session_points,row.games]);}
  db.sessions=sessionsRes.data.map(sess=>{
    const standing=(standingsBySession.get(sess.id)||[]).sort((a,b)=>b[6]-a[6]||a[0].localeCompare(b[0]));
    const top=standing.length?standing[0][6]:null;
    return {id:sess.id,name:sess.session_title,date:sess.session_date,venue:sess.venue||"Venue TBA",time:new Date(sess.session_date).toLocaleTimeString("id-ID",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Jakarta"}),players:attendanceBySession.get(sess.id)||0,matches:null,leaders:top===null?[]:standing.filter(r=>r[6]===top).map(r=>r[0]),standing,rows:sessionStandingRes.data.filter(r=>r.session_id===sess.id).map(r=>({player_id:r.player_id,games:r.games,wins:r.wins,losses:r.losses,ties:r.ties,point_diff:r.point_diff,bonus_points:r.bonus_points,session_points:r.session_points}))};
  });
  render();
}

document.querySelector("#playerSearch").addEventListener("input",renderPlayers);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;document.querySelector("#installBtn").hidden=false;});
document.querySelector("#installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;document.querySelector("#installBtn").hidden=true;});
if("serviceWorker"in navigator&&location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js?v=10").catch(()=>{}));}
render();


// Google authentication + one-time player profile claim (Supabase Auth/RPC).
function supabaseConfigured(){return window.supabase && window.SUPABASE_URL && window.SUPABASE_ANON_KEY && !window.SUPABASE_URL.includes("PASTE_") && !window.SUPABASE_ANON_KEY.includes("PASTE_");}
function openAuth(showClaim=false){
  const panel=document.querySelector("#authScreen"); panel.hidden=false;
  if(!supabaseConfigured()){
    document.querySelector("#authTitle").textContent="Google login setup needed.";
    document.querySelector("#authCopy").textContent="Leaderboard tetap bisa dilihat publik. Login akan aktif setelah Supabase dikonfigurasi.";
    document.querySelector("#googleSignIn").disabled=true;
    document.querySelector("#authError").textContent="Isi supabase-config.js dan selesaikan setup Google OAuth terlebih dahulu.";
    return;
  }
  document.querySelector("#authError").textContent="";
  if(authUser && !linkedPlayerId){showClaimPanel();}
  else if(showClaim && authUser && linkedPlayerId){panel.hidden=true;go("profile");}
  else {document.querySelector("#authTitle").textContent="Welcome to the club.";document.querySelector("#authCopy").textContent="Login dengan Google untuk mengklaim player profile milik lo. Leaderboard dan arsip tetap bisa dilihat publik.";document.querySelector("#googleSignIn").hidden=!!authUser;document.querySelector("#claimPanel").hidden=true;}
}
function showClaimPanel(){
  document.querySelector("#authScreen").hidden=false;
  document.querySelector("#authTitle").textContent="Claim your player profile.";
  document.querySelector("#authCopy").textContent=`Login sebagai ${authUser?.email||"akun Google"}. Pilih satu nama yang sesuai dengan rekap.`;
  document.querySelector("#googleSignIn").hidden=true;
  document.querySelector("#claimPanel").hidden=false;
  renderClaimResults("");
}
function renderClaimResults(query){
  const list=document.querySelector("#claimResults"), q=query.trim().toLowerCase();
  const options=db.players.filter(p=>p.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));
  list.innerHTML=options.map(p=>`<button class="claim-option" type="button" data-claim-player="${esc(p.id)}">${avatarMarkup(p)}<span>${esc(p.name)}</span><span>Claim ↗</span></button>`).join("")||'<p class="muted">Nama tidak ditemukan.</p>';
  list.querySelectorAll("[data-claim-player]").forEach(btn=>btn.addEventListener("click",()=>claimPlayer(btn.dataset.claimPlayer)));
}
async function claimPlayer(playerId){
  if(!supabaseClient||!authUser)return;
  const btn=document.querySelector(`[data-claim-player="${CSS.escape(playerId)}"]`); if(btn)btn.disabled=true;
  const {data,error}=await supabaseClient.rpc("claim_player_profile",{p_player_id:playerId});
  if(error){document.querySelector("#authError").textContent=error.message.includes("already claimed")?"Profil ini sudah diklaim akun lain. Pilih nama lain atau hubungi admin.":error.message; if(btn)btn.disabled=false;return;}
  linkedPlayerId=data?.player_id||data; document.querySelector("#authScreen").hidden=true; document.querySelector("#accountBtn").textContent="My account"; toast("Profile berhasil diklaim."); go("profile");
}
let isAdminUser=false;
async function checkAdmin(){
  isAdminUser=false;
  if(!authUser||!supabaseClient)return;
  const {data,error}=await supabaseClient.from("admin_users").select("user_id").eq("user_id",authUser.id).maybeSingle();
  isAdminUser=!error&&!!data;
  const b=document.querySelector("#adminNavBtn"); if(b)b.hidden=!isAdminUser;
  if(isAdminUser){renderAdminPlayerRows();renderAdminManagement();renderAdminPlayers();}
}
function renderAdminPlayerRows(){
 const select=document.querySelector('#adminPlayerSelect'); if(!select)return;
 const used=new Set([...document.querySelectorAll('.admin-player-row')].map(el=>el.dataset.adminPlayer));
 const available=db.players.filter(p=>!used.has(p.id)).sort((a,b)=>a.name.localeCompare(b.name));
 select.innerHTML='<option value="">Pilih pemain existing...</option>'+available.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('');
 const host=document.querySelector('#adminPlayerRows');
 if(host&&!host.querySelector('.admin-player-row'))host.innerHTML='<p class="admin-empty">Belum ada pemain ditambahkan.</p>';
}
function adminAppendPlayer(player){
 if(!player||document.querySelector(`.admin-player-row[data-admin-player="${CSS.escape(player.id)}"]`))return;
 const host=document.querySelector('#adminPlayerRows');
 host.querySelector('.admin-empty')?.remove();
 const fields=[['games','G'],['wins','W'],['losses','L'],['ties','T'],['point_diff','DIFF'],['bonus_points','+M'],['session_points','P']];
 const row=document.createElement('div');row.className='admin-player-row';row.dataset.adminPlayer=player.id;
 row.innerHTML=`<div class="admin-player-name"><b>${esc(player.name)}</b><button type="button" class="admin-remove-player" aria-label="Hapus ${esc(player.name)}" title="Hapus pemain">×</button></div>${fields.map(([key,label])=>`<label>${label}<input class="admin-stat" data-field="${key}" type="number" step="1" inputmode="numeric" placeholder="—"></label>`).join('')}`;
 host.appendChild(row);renderAdminPlayerRows();
}
async function adminCreatePlayer(){
 const input=document.querySelector('#adminNewPlayerName'),name=input.value.trim();if(!name){input.focus();return;}
 const normalized=name.trim().toLocaleLowerCase();
 const existing=db.players.find(p=>p.name.trim().toLocaleLowerCase()===normalized);
 if(existing){toast(`Nama pemain “${existing.name}” sudah ada. Gunakan nama lain.`);input.focus();input.select();return;}
 const {data,error}=await supabaseClient.rpc('sh_admin_add_player',{p_full_name:name});
 if(error){toast('Gagal tambah pemain: '+error.message);return;}
 await loadSupabaseData();const player=db.players.find(p=>p.id===data)||db.players.find(p=>p.name.toLocaleLowerCase()===name.toLocaleLowerCase());
 if(player)adminAppendPlayer(player);input.value='';toast('Pemain baru berhasil dibuat dan ditambahkan.');
}
function makeSessionSourceKey(title,date,time){
 const slug=title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,55);
 return `${date.replaceAll('-','')}-${time.replace(':','')}-${slug}`;
}
async function adminSaveSession(){
 const msg=document.querySelector('#adminMessage'),btn=document.querySelector('#adminSaveSession');
 const title=document.querySelector('#adminSessionTitle').value.trim(),date=document.querySelector('#adminSessionDate').value,time=document.querySelector('#adminSessionTime').value,venue=document.querySelector('#adminVenue').value.trim();
 if(!title||!date||!time||!venue){msg.textContent='Lengkapi nama sesi, tanggal, jam, dan venue.';return;}
 const rows=[...document.querySelectorAll('.admin-player-row')].map(el=>{const vals={};el.querySelectorAll('.admin-stat').forEach(i=>vals[i.dataset.field]=i.value.trim()===''?0:Number(i.value));return {player_id:el.dataset.adminPlayer,attended:true,...vals};});
 if(!rows.length){msg.textContent='Tambahkan minimal satu pemain yang hadir.';return;}
 for(const r of rows){if(!Number.isInteger(r.games)||!Number.isInteger(r.wins)||!Number.isInteger(r.losses)||!Number.isInteger(r.ties)||r.games!==r.wins+r.losses+r.ties){msg.textContent='Validasi gagal: G harus sama dengan W + L + T. Pastikan semua angka berupa bilangan bulat.';return;}}
 const localDate=new Date(`${date}T${time}:00`);if(Number.isNaN(localDate.getTime())){msg.textContent='Tanggal atau jam tidak valid.';return;}
 const payload={session_id:document.querySelector("#adminEditingSessionId").value||null,session_title:title,session_date:localDate.toISOString(),venue,source_sheet:makeSessionSourceKey(title,date,time),rows};
 btn.disabled=true;msg.textContent='Menyimpan sesi...';
 const {error}=await supabaseClient.rpc('sh_admin_save_session_summary',{p_payload:payload});
 btn.disabled=false;
 if(error){msg.textContent=error.message;return;}
 msg.textContent=payload.session_id?'Perubahan sesi berhasil disimpan.':'Sesi berhasil disimpan dan dipublikasikan.';toast(payload.session_id?'Session updated.':'Session published.');
 document.querySelector('#adminSessionTitle').value='';document.querySelector('#adminSessionDate').value='';document.querySelector('#adminSessionTime').value='';document.querySelector('#adminVenue').value='';document.querySelector('#adminEditingSessionId').value='';document.querySelector('#adminSaveSession').textContent='Save & publish session ↗';document.querySelector('#adminPlayerRows').innerHTML='<p class="admin-empty">Belum ada pemain ditambahkan.</p>';renderAdminPlayerRows();
 await loadSupabaseData();renderAdminManagement();
}
function renderAdminManagement(){
 const host=document.querySelector('#adminSessionManageList'); if(!host)return;
 host.innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s=>`<article class="admin-manage-row"><div><b>${esc(s.name)}</b><small>${fmtDate(s.date)} · ${esc(s.venue)} · ${s.players} pemain</small></div><div class="admin-manage-actions"><button type="button" class="secondary-btn" data-edit-session="${s.id}">Edit</button><button type="button" class="admin-danger-btn" data-delete-session="${s.id}">Hapus</button></div></article>`).join('')||'<p class="admin-empty">Belum ada sesi published.</p>';
 filterAdminList('adminSessionSearch','adminSessionManageList');
 host.querySelectorAll('[data-edit-session]').forEach(b=>b.onclick=()=>adminEditSession(b.dataset.editSession));
 host.querySelectorAll('[data-delete-session]').forEach(b=>b.onclick=()=>adminDeleteSession(b.dataset.deleteSession));
}
function filterAdminList(inputId,listId){
 const q=(document.querySelector('#'+inputId)?.value||'').trim().toLowerCase();
 document.querySelectorAll('#'+listId+' > article').forEach(row=>{row.hidden=!!q&&!row.textContent.toLowerCase().includes(q);});
}
function adminEditSession(id){
 const s=db.sessions.find(x=>x.id===id);if(!s)return;
 document.querySelector('#adminEditingSessionId').value=s.id;
 document.querySelector('#adminSessionTitle').value=s.name;
 const dt=new Date(s.date);const pad=n=>String(n).padStart(2,'0');
 const local=new Date(dt.getTime()-dt.getTimezoneOffset()*60000);
 document.querySelector('#adminSessionDate').value=`${local.getFullYear()}-${pad(local.getMonth()+1)}-${pad(local.getDate())}`;
 document.querySelector('#adminSessionTime').value=`${pad(local.getHours())}:${pad(local.getMinutes())}`;
 document.querySelector('#adminVenue').value=s.venue;
 document.querySelector('#adminPlayerRows').innerHTML='<p class="admin-empty">Memuat rekap...</p>';
 for(const r of (s.rows||[])){const pl=adminPlayerCatalog.find(x=>x.id===r.player_id)||db.players.find(x=>x.id===r.player_id);if(!pl)continue;adminAppendPlayer(pl);const el=document.querySelector(`.admin-player-row[data-admin-player="${CSS.escape(pl.id)}"]`);for(const [key,val] of Object.entries({games:r.games,wins:r.wins,losses:r.losses,ties:r.ties,point_diff:r.point_diff,bonus_points:r.bonus_points,session_points:r.session_points})){const input=el.querySelector(`[data-field="${key}"]`);if(input)input.value=val??0;}}
 document.querySelector('#adminSaveSession').textContent='Save changes ↗';document.querySelector('#adminMessage').textContent='Mode edit: perubahan akan mengganti rekap sesi ini.';go('admin');window.scrollTo({top:0,behavior:'smooth'});
}
async function adminDeleteSession(id){
 const s=db.sessions.find(x=>x.id===id);if(!s||!confirm(`Hapus sesi “${s.name}” beserta seluruh rekap pemainnya? Tindakan ini tidak bisa dibatalkan.`))return;
 const {error}=await supabaseClient.rpc('sh_admin_delete_session',{p_session_id:id});
 if(error){toast('Gagal menghapus sesi: '+error.message);return;}
 toast('Sesi dan rekapnya berhasil dihapus.');await loadSupabaseData();renderAdminManagement();
}
async function renderAdminPlayers(){
 const host=document.querySelector('#adminPlayerManageList');if(!host)return;host.innerHTML='<p class="admin-empty">Memuat data pemain...</p>';
 const {data,error}=await supabaseClient.rpc('sh_admin_list_players');
 if(error){host.innerHTML=`<p class="auth-error">${esc(error.message)}</p>`;return;}
 host.innerHTML=(data||[]).map(p=>`<article class="admin-player-manage-row" data-admin-manage-player="${p.player_id}"><div class="admin-player-edit-grid"><label>Nama pemain<input class="manage-player-name" value="${esc(p.full_name||'')}" /></label><label>Email akun Google<input class="manage-player-email" type="email" value="${esc(p.linked_email||'')}" placeholder="Kosongkan untuk melepas klaim" /></label><span class="admin-claim-state">${p.linked_email?'Terhubung':'Belum diklaim'} · ${p.is_active?'Aktif':'Nonaktif'}</span></div><div class="admin-manage-actions"><button class="secondary-btn" type="button" data-save-player="${p.player_id}">Simpan</button><button class="admin-danger-btn" type="button" data-unclaim-player="${p.player_id}">Lepas klaim</button><button class="admin-danger-btn" type="button" data-toggle-player="${p.player_id}" data-active="${p.is_active}">${p.is_active?'Nonaktifkan':'Aktifkan'}</button></div></article>`).join('')||'<p class="admin-empty">Belum ada profil pemain.</p>';
 filterAdminList('adminPlayerSearch','adminPlayerManageList');
 host.querySelectorAll('[data-save-player]').forEach(b=>b.onclick=()=>adminUpdatePlayer(b.dataset.savePlayer));
 host.querySelectorAll('[data-unclaim-player]').forEach(b=>b.onclick=()=>adminSetPlayerEmail(b.dataset.unclaimPlayer,''));
 host.querySelectorAll('[data-toggle-player]').forEach(b=>b.onclick=()=>adminTogglePlayer(b.dataset.togglePlayer,b.dataset.active==='true'));
}
async function adminUpdatePlayer(id){const row=document.querySelector(`[data-admin-manage-player="${CSS.escape(id)}"]`);const name=row.querySelector('.manage-player-name').value.trim(),email=row.querySelector('.manage-player-email').value.trim();if(!name){toast('Nama pemain wajib diisi.');return;}const duplicate=db.players.find(p=>p.id!==id&&p.name.trim().toLocaleLowerCase()===name.toLocaleLowerCase());if(duplicate){toast(`Nama pemain “${duplicate.name}” sudah ada. Gunakan nama lain.`);row.querySelector('.manage-player-name').focus();return;}const {error}=await supabaseClient.rpc('sh_admin_update_player',{p_player_id:id,p_full_name:name,p_email:email||null});if(error){toast('Gagal menyimpan: '+(error.message||'Terjadi kesalahan.'));return;}toast('Profil dan hubungan akun berhasil diperbarui.');await loadSupabaseData();await renderAdminPlayers();}
async function adminSetPlayerEmail(id,email){if(!confirm('Lepas hubungan akun Google dari profil ini? Profil tetap ada dan riwayat tidak dihapus.'))return;const row=document.querySelector(`[data-admin-manage-player="${CSS.escape(id)}"]`);const name=row.querySelector('.manage-player-name').value.trim();const {error}=await supabaseClient.rpc('sh_admin_update_player',{p_player_id:id,p_full_name:name,p_email:email||null});if(error){toast('Gagal melepas klaim: '+error.message);return;}toast('Klaim berhasil dilepas.');await renderAdminPlayers();}
async function adminTogglePlayer(id,isActive){if(!confirm(isActive?'Nonaktifkan profil ini? Riwayat sesi tetap disimpan.':'Aktifkan kembali profil ini?'))return;const {error}=await supabaseClient.rpc('sh_admin_set_player_active',{p_player_id:id,p_is_active:!isActive});if(error){toast('Gagal mengubah status: '+error.message);return;}toast('Status profil diperbarui.');await loadSupabaseData();await renderAdminPlayers();}

function setAdminTab(tab){
  const dashboard=document.querySelector("#adminDashboard");
  const back=document.querySelector("#adminBackDashboard");
  const tabs=document.querySelector(".admin-tabs");
  if(dashboard)dashboard.hidden=true;
  if(back)back.hidden=false;
  if(tabs)tabs.hidden=false;
  document.querySelectorAll('[data-admin-tab]').forEach(b=>b.classList.toggle('active',b.dataset.adminTab===tab));
  document.querySelectorAll('[data-admin-panel]').forEach(p=>p.classList.toggle('active',p.dataset.adminPanel===tab));
  if(tab==='sessions')renderAdminManagement();
  if(tab==='players')renderAdminPlayers();
}
function showAdminDashboard(){
  const dashboard=document.querySelector("#adminDashboard");
  const back=document.querySelector("#adminBackDashboard");
  const tabs=document.querySelector(".admin-tabs");
  if(dashboard)dashboard.hidden=false;
  if(back)back.hidden=true;
  if(tabs)tabs.hidden=true;
  document.querySelectorAll('[data-admin-panel]').forEach(p=>p.classList.remove('active'));
}


function previewMyProfilePhoto(){
  const input=document.querySelector('#myProfilePhoto');
  const preview=document.querySelector('#profilePhotoPreview');
  const file=input?.files?.[0];
  if(!preview||!file)return;
  if(!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>3*1024*1024)return;
  const reader=new FileReader();
  reader.onload=()=>{preview.innerHTML=`<span class="avatar profile-photo-preview-avatar"><img src="${reader.result}" alt="Preview foto profil"></span>`;};
  reader.readAsDataURL(file);
}

async function saveMyProfile(event){
  event.preventDefault(); if(!authUser||!linkedPlayerId||!supabaseClient)return;
  const name=document.querySelector('#myProfileName').value.trim();
  const file=document.querySelector('#myProfilePhoto').files[0];
  const msg=document.querySelector('#profileEditMessage'), btn=document.querySelector('#saveMyProfile');
  if(!name){msg.textContent='Nama pemain wajib diisi.';return;}
  const duplicate=db.players.find(p=>p.id!==linkedPlayerId&&p.name.trim().toLocaleLowerCase()===name.toLocaleLowerCase());
  if(duplicate){msg.textContent=`Nama “${duplicate.name}” sudah digunakan. Gunakan nama lain.`;return;}
  if(file && (!/^image\/(jpeg|png|webp)$/.test(file.type)||file.size>3*1024*1024)){msg.textContent='Pilih foto JPG, PNG, atau WebP maksimal 3 MB.';return;}
  btn.disabled=true; btn.textContent='Menyimpan…'; msg.textContent='';
  try{
    let avatarUrl=db.players.find(p=>p.id===linkedPlayerId)?.avatarUrl||null;
    if(file){
      const ext=({ 'image/jpeg':'jpg','image/png':'png','image/webp':'webp'})[file.type];
      const path=`${authUser.id}/${Date.now()}.${ext}`;
      const {error:uploadError}=await supabaseClient.storage.from('player-avatars').upload(path,file,{upsert:true,contentType:file.type,cacheControl:'3600'});
      if(uploadError)throw uploadError;
      const {data}=supabaseClient.storage.from('player-avatars').getPublicUrl(path); avatarUrl=data.publicUrl;
    }
    const {error}=await supabaseClient.rpc('sh_update_my_profile',{p_full_name:name,p_avatar_url:avatarUrl});
    if(error)throw error;
    toast('Profil berhasil diperbarui.'); await loadSupabaseData(); renderProfile();
  }catch(error){msg.textContent=error.message||'Gagal menyimpan profil.';}
  finally{btn.disabled=false;btn.textContent='Simpan perubahan';}
}
async function removeMyProfilePhoto(){
  if(!authUser||!linkedPlayerId)return;
  const {error}=await supabaseClient.rpc('sh_update_my_profile',{p_full_name:db.players.find(p=>p.id===linkedPlayerId)?.name,p_avatar_url:null});
  if(error){toast('Gagal menghapus foto: '+error.message);return;}
  await loadSupabaseData();renderProfile();toast('Foto profil dihapus.');
}

async function initAuthentication(){
  if(!supabaseConfigured()){
    document.querySelector("#accountBtn").textContent="Login setup needed";
    document.querySelector("#accountBtn").addEventListener("click",()=>{openAuth();document.querySelector("#authError").textContent="Supabase belum dikonfigurasi. Isi URL dan anon key di supabase-config.js, lalu aktifkan Google provider.";document.querySelector("#googleSignIn").disabled=true;});
    document.querySelector("#authClose").addEventListener("click",()=>document.querySelector("#authScreen").hidden=true);
    document.querySelector("#claimSearch").addEventListener("input",e=>renderClaimResults(e.target.value));
    return;
  }
  supabaseClient=window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY);
  try { await loadSupabaseData(); }
  catch(error) { console.error("Supabase data load failed:",error); toast("Data Supabase gagal dimuat: "+error.message); }
  const {data:{session}}=await supabaseClient.auth.getSession(); await applySession(session);
  supabaseClient.auth.onAuthStateChange((_event,session)=>{setTimeout(()=>applySession(session),0);});
  document.querySelector("#accountBtn").addEventListener("click",()=>authUser?signOut():openAuth());
  document.querySelector("#adminNavBtn").addEventListener("click",()=>{if(isAdminUser){showAdminDashboard();go("admin");}});
  document.querySelectorAll("[data-admin-tab]").forEach(b=>b.addEventListener("click",()=>setAdminTab(b.dataset.adminTab)));
  document.querySelectorAll("[data-admin-open]").forEach(b=>b.addEventListener("click",()=>setAdminTab(b.dataset.adminOpen)));
  document.querySelector("#adminBackDashboard")?.addEventListener("click",showAdminDashboard);
  document.querySelector("#adminSessionSearch").addEventListener("input",()=>filterAdminList("adminSessionSearch","adminSessionManageList"));
  document.querySelector("#adminPlayerSearch").addEventListener("input",()=>filterAdminList("adminPlayerSearch","adminPlayerManageList"));
  document.querySelector("#adminAddSelectedPlayer").addEventListener("click",()=>{const id=document.querySelector('#adminPlayerSelect').value;const player=db.players.find(p=>p.id===id);if(player)adminAppendPlayer(player);});
  document.querySelector("#adminCreatePlayer").addEventListener("click",adminCreatePlayer);
  document.querySelector("#adminNewPlayerName").addEventListener("keydown",e=>{if(e.key==='Enter'){e.preventDefault();adminCreatePlayer();}});
  document.querySelector("#adminPlayerRows").addEventListener("click",e=>{const b=e.target.closest('.admin-remove-player');if(b){b.closest('.admin-player-row').remove();renderAdminPlayerRows();}});
  ['adminSessionDate','adminSessionTime'].forEach(id=>{const el=document.querySelector('#'+id);el.addEventListener('keydown',e=>e.preventDefault());el.addEventListener('paste',e=>e.preventDefault());});
  document.querySelector("#adminSaveSession").addEventListener("click",adminSaveSession);
  document.querySelector("#adminRefreshManagement").addEventListener("click",async()=>{await loadSupabaseData();renderAdminManagement();await renderAdminPlayers();});
  document.querySelector("#googleSignIn").addEventListener("click",async()=>{
    document.querySelector("#authError").textContent="";
    const {error}=await supabaseClient.auth.signInWithOAuth({provider:"google",options:{redirectTo:location.origin+location.pathname}});
    if(error)document.querySelector("#authError").textContent=error.message;
  });
  document.querySelector("#authClose").addEventListener("click",()=>document.querySelector("#authScreen").hidden=true);
  document.querySelector("#claimSearch").addEventListener("input",e=>renderClaimResults(e.target.value));
  document.querySelector("#profileContent").addEventListener("submit",e=>{if(e.target.id==="playerProfileForm")saveMyProfile(e);});
  document.querySelector("#profileContent").addEventListener("change",e=>{if(e.target.id==="myProfilePhoto")previewMyProfilePhoto();});
  document.querySelector("#profileContent").addEventListener("click",e=>{if(e.target.id==="removeMyPhoto")removeMyProfilePhoto();});
}
async function applySession(session){
  authUser=session?.user||null; linkedPlayerId=null;
  if(authUser){
    const {data,error}=await supabaseClient.from("player_claims").select("player_id").eq("user_id",authUser.id).maybeSingle();
    if(!error&&data)linkedPlayerId=data.player_id;
    document.querySelector("#accountBtn").textContent="Sign out";
    if(!linkedPlayerId)showClaimPanel(); else document.querySelector("#authScreen").hidden=true;
  } else {document.querySelector("#accountBtn").textContent="Sign in";document.querySelector("#authScreen").hidden=true;}
  await checkAdmin();
  render();
  if(currentPage==="profile"&&(!authUser||!linkedPlayerId))openAuth(!!authUser);
}
async function signOut(){await supabaseClient.auth.signOut();go("home");toast("Signed out.");}
initAuthentication();

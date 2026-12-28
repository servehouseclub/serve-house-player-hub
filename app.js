let db = {players:[], sessions:[]}, currentPage = "home", selectedPlayer = null, deferredPrompt = null;
let supabaseClient = null, authUser = null, linkedPlayerId = null, authReady = false, adminPlayerCatalog = [];

function esc(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function initials(n) { return String(n||"?").split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase(); }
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
function go(page, options={}) {
  if(page === "profile" && !authUser) { openAuth(); return; }
  if(page === "profile" && authUser && !linkedPlayerId) { openAuth(true); return; }
  const validPages=["home","players","sessions","admin","profile","player-detail","session-detail"];
  if(!validPages.includes(page)) page="home";
  currentPage=page;
  document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+page));
  const navPage=["player-detail"].includes(page)?"players":(["session-detail"].includes(page)?"sessions":page);
  document.querySelectorAll(".nav-item,.desktop-nav-item").forEach(x=>x.classList.toggle("active",x.dataset.nav===navPage));
  if(!options.fromHistory && location.hash!=="#"+page) history.pushState({page},"","#"+page);
  render();
  window.scrollTo({top:0,left:0,behavior:"instant"});
}
window.addEventListener("popstate",()=>{const page=(location.hash||"#home").slice(1);go(page,{fromHistory:true});});
document.addEventListener("click",e=>{const n=e.target.closest("[data-nav]");if(n){e.preventDefault();go(n.dataset.nav);}});
function render() { renderHome(); renderPlayers(); renderSessions(); renderProfile(); renderPlayerDetail(); if(currentPage==='matchmaker')tmPickerRender(); }

function sessionVenueImage(venue) {
  const v=String(venue||"").toLowerCase();
  if(v.includes("terre")) return "venue-terre-arena.webp";
  if(v.includes("rekket")) return "venue-rekket-space.webp";
  if(v.includes("seiss")) return "venue-seiss-tennis-club.webp";
  return "serve-house-court-hero.png";
}

function renderHome() {
  // Current historical recap contains doubles sessions: each match is represented in four players' G totals.
  // Convert player-game appearances into actual matches instead of presenting the summed G as match count.
  const totalPlayerGames=db.players.reduce((sum,p)=>sum+(Number(p.games)||0),0);
  const totalMatches=Math.round(totalPlayerGames/4);
  const playedPlayers=db.players.filter(p=>(Number(p.sessions)||0)>0).length;
  const totalAttendances=db.players.reduce((sum,p)=>sum+(Number(p.sessions)||0),0);
  const stats=[
    ["TOTAL MATCHES",totalMatches,"Matches played across sessions"],
    ["PLAYERS PLAYED",playedPlayers,"Unique players who joined"],
    ["SESSIONS HELD",db.sessions.length,"Published club sessions"],
    ["TOTAL ATTENDANCES",totalAttendances,"Accumulated player attendance"]
  ];
  document.querySelector("#communityStats").innerHTML=stats.map(x=>`<div class="home-stat-card"><span>${x[0]}</span><strong>${esc(x[1])}</strong><small>${esc(x[2])}</small></div>`).join("");
  document.querySelector("#homeSessionCount").textContent=`${playedPlayers} players have joined ${db.sessions.length} published sessions.`;
  document.querySelector("#homeLeaderboard").innerHTML=sortedPlayers().slice(0,5).map(p=>`<div class="home-rank-row ${playerRank(p)===1?"rank-gold":playerRank(p)===2?"rank-silver":playerRank(p)===3?"rank-bronze":""}"><span class="home-rank-num">${String(playerRank(p)).padStart(2,"0")}</span><span class="avatar">${initials(p.name)}</span><div class="person-meta"><b>${esc(p.name)}</b></div><strong class="home-rank-score">${communityPoints(p)} <small>PTS</small></strong><span class="home-mini-stat">${p.games||0}</span><span class="home-mini-stat">${p.sessions||0}</span><span class="home-mini-stat">${p.wins||0}</span><span class="home-mini-stat">${p.losses||0}</span><span class="home-mini-stat">${p.draws||0}</span><span class="home-mini-stat">${rate(p)}%</span></div>`).join("")||'<p class="footer-note">Belum ada data leaderboard.</p>';
  document.querySelector("#homeSessions").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(s=>`<button class="home-session-card" type="button" data-session="${s.id}" style="--session-photo:url('${sessionVenueImage(s.venue)}')"><span class="home-session-date">${fmtDate(s.date)}</span><b>${esc(s.name)}</b><small>♙ ${s.players||0} pemain · ${esc(s.venue||"Venue TBA")}</small></button>`).join("")||'<p class="footer-note">Belum ada sesi tercatat.</p>';
  document.querySelectorAll('.home-session-card[data-session]').forEach(b=>b.addEventListener('click',()=>showSession(b.dataset.session)));
}

function renderPlayers() {
  const q=(document.querySelector("#playerSearch")?.value||"").toLowerCase();
  const arr=sortedPlayers().filter(p=>p.name.toLowerCase().includes(q));
  document.querySelector("#playerCount").textContent=`${arr.length} PLAYERS · ALL TIME`;
  const totalPlayerGames=db.players.reduce((sum,p)=>sum+(Number(p.games)||0),0);
  const totalMatches=Math.round(totalPlayerGames/4);
  const playedPlayers=db.players.filter(p=>(Number(p.sessions)||0)>0).length;
  const totalAttendances=db.players.reduce((sum,p)=>sum+(Number(p.sessions)||0),0);
  document.querySelector("#playerGrid").innerHTML=arr.length?`<section class="panel standing-panel"><div class="standing-caption"><div><p class="eyebrow">SERVE HOUSE RANKING</p><h3>All-Time Standing</h3><p class="standing-subtitle">+10 points per attendance and +20 per session win.</p></div><span class="standing-tag">ALL TIME</span></div><div class="standing-scroll"><table class="standing-table"><thead><tr><th>RANK</th><th>PLAYER</th><th class="points-head">TOTAL PTS</th><th>G</th><th>SESSIONS</th><th>W</th><th>L</th><th>T</th><th>WIN RATE</th></tr></thead><tbody>${arr.map(p=>`<tr data-player="${p.id}" tabindex="0"><td><span class="standing-rank ${playerRank(p)<=3?'top-rank':''}">${String(playerRank(p)).padStart(2,'0')}</span></td><td><div class="standing-player"><span class="avatar">${initials(p.name)}</span><b>${esc(p.name)}</b></div></td><td class="points-cell">${communityPoints(p)} <small>PTS</small></td><td>${p.games||0}</td><td>${p.sessions||0}</td><td>${p.wins||0}</td><td>${p.losses||0}</td><td>${p.draws||0}</td><td>${rate(p)}%</td></tr>`).join("")}</tbody></table></div><p class="standing-footnote">All-Time Points = (jumlah sesi hadir × 10) + (jumlah sesi dengan P tertinggi × 20). Poin P pada setiap sesi tetap menjadi catatan historis dan tidak dijumlahkan ke All-Time.</p></section><aside class="panel standing-overview"><p class="eyebrow">COMMUNITY OVERVIEW</p><h3>Club at a glance</h3><p class="standing-subtitle">Ringkasan aktivitas komunitas Serve House.</p><div class="overview-metrics"><div><span>TOTAL MATCHES</span><strong>${totalMatches}</strong></div><div><span>PLAYERS PLAYED</span><strong>${playedPlayers}</strong></div><div><span>SESSIONS HELD</span><strong>${db.sessions.length}</strong></div><div><span>TOTAL ATTENDANCES</span><strong>${totalAttendances}</strong></div></div><div class="overview-note"><span class="overview-dot"></span><span>${playedPlayers} players across ${db.sessions.length} published sessions.</span></div></aside>`:'<div class="empty">Pemain tidak ditemukan.</div>';
  document.querySelectorAll("[data-player]").forEach(el=>{const open=()=>{selectedPlayer=el.dataset.player;go("player-detail");};el.onclick=open;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();open();}};});
}

function renderSessions() {
  document.querySelector("#sessionList").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s=>`<article class="session-card" style="--session-photo:url('${sessionVenueImage(s.venue)}')"><div class="session-card-content"><span class="pill success">PUBLISHED</span><h3>${esc(s.name)}</h3><p>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBA")}</p><p class="session-card-meta">${s.players} players · historical standings</p><p class="session-card-leader">Session leader${s.leaders.length>1?'s':''}: ${esc(s.leaders.join(" & "))}</p></div><button data-session="${s.id}">View standing ↗</button></article>`).join("")||'<div class="empty">Belum ada sesi.</div>';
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
  document.querySelector(target).innerHTML=`<div class="profile-hero"><span class="avatar">${initials(p.name)}</span><div><p class="eyebrow">${eyebrow}</p><h1>${esc(p.name)}</h1><p>Serve House community player · Historical session record</p></div></div><div class="profile-grid"><div class="profile-stat"><small>GAMES PLAYED</small><strong>${p.games||0}</strong></div><div class="profile-stat"><small>WIN RATE</small><strong>${rate(p)}%</strong></div><div class="profile-stat"><small>WINS</small><strong>${p.wins||0}</strong></div><div class="profile-stat"><small>LOSSES</small><strong>${p.losses||0}</strong></div><div class="profile-stat"><small>TIES</small><strong>${p.draws||0}</strong></div><div class="profile-stat"><small>POINT DIFFERENCE</small><strong>${p.diff||0}</strong></div><div class="profile-stat"><small>ALL-TIME POINTS</small><strong>${communityPoints(p)}</strong></div></div><div class="profile-layout"><section class="panel"><div class="panel-heading"><div><p class="eyebrow">SESSION HISTORY</p><h3>Performance by session</h3></div></div>${history.length?`<div class="session-detail"><table><thead><tr><th>Session</th><th>W–L–T</th><th>G</th><th>Diff</th><th>+M</th><th>Pts</th></tr></thead><tbody>${history.map(h=>`<tr><td>${fmtDate(h.date)}<br><small>${esc(h.sessionName)}</small></td><td>${h.wins}–${h.losses}–${h.draws}</td><td>${h.games}</td><td>${h.diff}</td><td>${h.compensation}</td><td>${h.points}</td></tr>`).join("")}</tbody></table></div>`:'<p class="footer-note">Belum ada sesi tercatat.</p>'}</section><section class="panel"><p class="eyebrow">PLAYER SUMMARY</p><h3>At a glance</h3><div class="rank-row"><div class="person-meta"><b>All-Time rank</b><small>Based on attendance and session wins</small></div><div class="rank-value">#${ranking||"–"}</div></div><div class="rank-row"><div class="person-meta"><b>Sessions attended</b></div><div class="rank-value">${p.sessions||0}</div></div><div class="rank-row"><div class="person-meta"><b>Session wins</b></div><div class="rank-value">${p.sessionsWon||0}</div></div><div class="rank-row"><div class="person-meta"><b>Draws</b></div><div class="rank-value">${p.draws||0}</div></div><p class="footer-note">All-Time Points = hadir (+10) + menang sesi (+20). Poin P pada masing-masing sesi tidak ditambahkan ke All-Time.</p></section></div>`;
}

async function loadSupabaseData(){
  const [standingRes, sessionsRes, participantsRes, sessionStandingRes, playersCatalogRes] = await Promise.all([
    supabaseClient.from("sh_all_time_standings").select("player_id,full_name,display_name,sessions_attended,sessions_won,total_matches,total_match_wins,total_match_losses,total_match_ties,all_time_points,rank"),
    supabaseClient.from("sh_sessions").select("id,session_title,session_date,venue,status").eq("status","published").order("session_date",{ascending:false}),
    supabaseClient.from("sh_session_participants").select("session_id,player_id"),
    supabaseClient.from("sh_session_standings").select("session_id,player_id,games,wins,losses,ties,point_diff,bonus_points,session_points"),
    supabaseClient.from("players").select("id,full_name,display_name,is_active")
  ]);
  const errors=[standingRes,sessionsRes,participantsRes,sessionStandingRes,playersCatalogRes].filter(r=>r.error);
  if(errors.length) throw new Error(errors.map(r=>r.error.message).join(" | "));
  adminPlayerCatalog=(playersCatalogRes.data||[]).map(p=>({id:p.id,name:p.display_name||p.full_name,fullName:p.full_name,isActive:p.is_active}));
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
    return {id:row.player_id,name:row.display_name||row.full_name,fullName:row.full_name,sessions:Number(row.sessions_attended||0),sessionsWon:Number(row.sessions_won||0),allTimePoints:Number(row.all_time_points||0),rank:Number(row.rank||0),...st};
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
  list.innerHTML=options.map(p=>`<button class="claim-option" type="button" data-claim-player="${esc(p.id)}"><span class="avatar">${initials(p.name)}</span><span>${esc(p.name)}</span><span>Claim ↗</span></button>`).join("")||'<p class="muted">Nama tidak ditemukan.</p>';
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
  const create=document.querySelector('.tm-create-panel');if(create)create.hidden=!isAdminUser;if(isAdminUser){renderAdminPlayerRows();renderAdminManagement();renderAdminPlayers();}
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


// ===== SERVE HOUSE MATCHMAKER · Phase 1 =====
let tmSelectedIds=new Set(), tmCache=[], tmOpenId=null, tmRoundCache=new Map();
function tmEsc(v){return esc(v)}
function tmFormatLabel(v){return v==='americano_singles'?'Americano · Singles':'Americano · Doubles'}
function tmPickerRender(){
 const host=document.querySelector('#tmPlayerPicker');if(!host)return;
 const q=(document.querySelector('#tmPlayerSearch')?.value||'').trim().toLowerCase();
 const list=db.players.filter(p=>p.name.toLowerCase().includes(q)).sort((a,b)=>a.name.localeCompare(b.name));
 host.innerHTML=list.map(p=>`<label class="tm-player-option"><input type="checkbox" data-tm-player="${p.id}" ${tmSelectedIds.has(p.id)?'checked':''}><span>${tmEsc(p.name)}</span></label>`).join('')||'<div class="tm-empty">Pemain tidak ditemukan.</div>';
 host.querySelectorAll('[data-tm-player]').forEach(c=>c.onchange=()=>{if(c.checked)tmSelectedIds.add(c.dataset.tmPlayer);else tmSelectedIds.delete(c.dataset.tmPlayer);tmSelectionUpdate();});tmSelectionUpdate();
}
function tmSelectionUpdate(){const el=document.querySelector('#tmSelectionCount');if(el)el.textContent=`${tmSelectedIds.size} pemain dipilih`;}
function tmShuffle(a){const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
function tmPlayerStats(matches){
 const m=new Map();
 for(const x of matches){
  if(x.status!=='completed'||x.score_a==null||x.score_b==null)continue;
  for(const p of x.players||[]){
   if(!m.has(p.player_id))m.set(p.player_id,{points:0,wins:0,losses:0,ties:0,diff:0,played:0});
   const z=m.get(p.player_id),sideA=p.side===1,own=sideA?x.score_a:x.score_b,opp=sideA?x.score_b:x.score_a;
   z.points+=Number(p.points??own);z.played++;z.diff+=own-opp;
   if(own>opp)z.wins++;else if(own<opp)z.losses++;else z.ties++;
  }
 }
 return m;
}
function tmBuildPairings(ids,format,courts,history,stats){
 const doubles=format==='americano_doubles',per=doubles?4:2,capacity=Math.max(1,courts)*per;
 const ranked=[...ids].sort((a,b)=>{const sa=stats.get(a)||{played:0,points:0},sb=stats.get(b)||{played:0,points:0};return sa.played-sb.played||sa.points-sb.points;});
 const chosen=ranked.slice(0,capacity);let selected=tmShuffle(chosen);const games=[];
 if(!doubles){for(let i=0;i+1<selected.length;i+=2){let a=selected[i],b=selected[i+1];const prev=history.some(h=>h.kind==='opponent'&&((h.a===a&&h.b===b)||(h.a===b&&h.b===a)));if(prev&&i+2<selected.length)[selected[i+1],selected[i+2]]=[selected[i+2],selected[i+1]];games.push({sideA:[selected[i]],sideB:[selected[i+1]]});}}
 else {let best=null,bestCost=Infinity;for(let t=0;t<180;t++){const x=tmShuffle(chosen);let cost=0;for(let i=0;i<x.length;i+=4){const [a,b,c,d]=x.slice(i,i+4);if(!d)continue;if(history.some(h=>h.kind==='partner'&&((h.a===a&&h.b===b)||(h.a===b&&h.b===a))))cost+=8;if(history.some(h=>h.kind==='partner'&&((h.a===c&&h.b===d)||(h.a===d&&h.b===c))))cost+=8;for(const u of [a,b])for(const v of [c,d])if(history.some(h=>h.kind==='opponent'&&((h.a===u&&h.b===v)||(h.a===v&&h.b===u))))cost+=1;}if(cost<bestCost){best=x;bestCost=cost;if(!cost)break;}}selected=best||selected;for(let i=0;i+3<selected.length;i+=4)games.push({sideA:[selected[i],selected[i+1]],sideB:[selected[i+2],selected[i+3]]});}
 return {games,bye:ids.filter(id=>!selected.includes(id))};
}
async function tmCreateTournament(){
 const msg=document.querySelector('#tmCreateMessage'),name=document.querySelector('#tmName').value.trim(),format=document.querySelector('#tmFormat').value,date=document.querySelector('#tmDate').value,courts=Math.max(1,Number(document.querySelector('#tmCourts').value||1)),rounds=Math.max(1,Number(document.querySelector('#tmRounds').value||1)),ids=[...tmSelectedIds];
 msg.textContent='';if(!isAdminUser){msg.textContent='Hanya admin yang bisa membuat turnamen.';return;}if(!name||!date){msg.textContent='Nama turnamen dan tanggal wajib diisi.';return;}const min=format==='americano_doubles'?4:2;if(ids.length<min){msg.textContent=`Minimal ${min} pemain untuk format ini.`;return;}if(ids.length<min*courts){msg.textContent=`Jumlah pemain belum cukup untuk ${courts} court. Kurangi court atau tambah peserta.`;return;}
 const btn=document.querySelector('#tmCreateBtn');btn.disabled=true;
 try{
  const {data:t,error}=await supabaseClient.from('sh_tm_tournaments').insert({name,format,scheduled_at:new Date(date).toISOString(),court_count:courts,planned_rounds:rounds,scoring_type:'points',target_points:null,status:'ready',created_by:authUser.id}).select().single();if(error)throw error;
  const roster=ids.map(player_id=>({tournament_id:t.id,player_id,status:'active'}));const pr=await supabaseClient.from('sh_tm_tournament_players').insert(roster);if(pr.error)throw pr.error;
  const round=await tmCreateRound(t,1,ids,[],new Map());toast('Tournament dibuat. Round 1 berhasil digenerate.');tmSelectedIds.clear();tmPickerRender();await tmLoadTournaments();tmOpenTournament(t.id);
 }catch(e){msg.textContent='Gagal membuat turnamen: '+e.message;console.error(e);}finally{btn.disabled=false;}
}
async function tmCreateRound(t,number,ids,history,stats){
 const {games,bye}=tmBuildPairings(ids,t.format,t.court_count,history,stats);
 const {data:r,error}=await supabaseClient.from('sh_tm_rounds').insert({tournament_id:t.id,round_number:number,status:'scheduled',bye_player_ids:bye}).select().single();if(error)throw error;
 for(let i=0;i<games.length;i++){
  const g=games[i],{data:m,error:me}=await supabaseClient.from('sh_tm_matches').insert({round_id:r.id,tournament_id:t.id,court_number:i+1,status:'scheduled'}).select().single();if(me)throw me;
  const rows=[...g.sideA.map(player_id=>({match_id:m.id,player_id,side:1})),...g.sideB.map(player_id=>({match_id:m.id,player_id,side:2}))];const ins=await supabaseClient.from('sh_tm_match_players').insert(rows);if(ins.error)throw ins.error;
 }
 return r;
}
async function tmLoadTournaments(){
 const host=document.querySelector('#tmTournamentList');if(!host||!supabaseClient)return;
 const {data,error}=await supabaseClient.from('sh_tm_tournaments').select('*').order('scheduled_at',{ascending:false});if(error){host.innerHTML=`<p class="auth-error">${tmEsc(error.message)}</p>`;return;}tmCache=data||[];
 host.innerHTML=tmCache.map(t=>`<article class="tm-tournament-card"><div class="tm-tournament-card-head"><div><h4>${tmEsc(t.name)}</h4><p class="tm-tournament-meta">${tmFormatLabel(t.format)} · ${fmtDate(t.scheduled_at)} · ${t.court_count} court · ${t.planned_rounds} rounds</p></div><span class="pill ${t.status==='completed'?'success':'warning'}">${tmEsc(t.status.toUpperCase())}</span></div><button class="secondary-btn" data-tm-open="${t.id}">Open tournament ↗</button></article>`).join('')||'<div class="tm-empty">Belum ada turnamen. Buat turnamen pertama di atas.</div>';
 host.querySelectorAll('[data-tm-open]').forEach(b=>b.onclick=()=>tmOpenTournament(b.dataset.tmOpen));
}
async function tmOpenTournament(id,roundId=null){
 tmOpenId=id;const t=tmCache.find(x=>x.id===id);if(!t)return;const host=document.querySelector('#tmTournamentList');host.innerHTML='<p class="muted">Loading tournament...</p>';
 const [rr,mm,pp,rosterRes]=await Promise.all([supabaseClient.from('sh_tm_rounds').select('*').eq('tournament_id',id).order('round_number'),supabaseClient.from('sh_tm_matches').select('*').eq('tournament_id',id).order('court_number'),supabaseClient.from('sh_tm_match_players').select('match_id,player_id,side'),supabaseClient.from('sh_tm_tournament_players').select('player_id').eq('tournament_id',id).eq('status','active')]);
 if(rr.error||mm.error||pp.error||rosterRes.error){host.innerHTML=`<p class="auth-error">${tmEsc(rr.error?.message||mm.error?.message||pp.error?.message)}</p>`;return;}
 const rounds=rr.data||[],matches=mm.data||[],players=pp.data||[],playerName=id=>db.players.find(p=>p.id===id)?.name||'Unknown player';
 const roundHtml=rounds.map(r=>`<button class="tm-round-btn ${r.id===rounds.at(-1)?.id?'active':''}" data-tm-round="${r.id}">ROUND ${r.round_number}</button>`).join('');
 const active=rounds.find(r=>r.id===roundId)||rounds.at(-1);const current=active?matches.filter(m=>m.round_id===active.id):[];
 const matchHtml=current.map(m=>{const ps=players.filter(p=>p.match_id===m.id),a=ps.filter(p=>p.side===1),b=ps.filter(p=>p.side===2);return `<div class="tm-match-row" data-tm-match="${m.id}"><div><div class="tm-match-side">${a.map(p=>tmEsc(playerName(p.player_id))).join(' + ')}</div><div class="tm-match-side">VS</div><div class="tm-match-side">${b.map(p=>tmEsc(playerName(p.player_id))).join(' + ')}</div><small class="tm-tournament-meta">Court ${m.court_number} · ${m.status}</small></div><div class="tm-score-inputs"><input type="number" min="0" data-score-a value="${m.score_a??''}" placeholder="A"><b>–</b><input type="number" min="0" data-score-b value="${m.score_b??''}" placeholder="B"><button class="secondary-btn" data-tm-save-score="${m.id}">Save</button></div></div>`;}).join('');
 const allMatches=matches.map(m=>({...m,players:players.filter(p=>p.match_id===m.id)}));const stats=tmPlayerStats(allMatches);const standings=[...stats.entries()].sort((a,b)=>b[1].points-a[1].points||b[1].wins-a[1].wins||b[1].diff-a[1].diff);
 host.innerHTML=`<article class="tm-tournament-card"><div class="tm-tournament-card-head"><div><p class="eyebrow">TOURNAMENT LIVE DESK</p><h4>${tmEsc(t.name)}</h4><p class="tm-tournament-meta">${tmFormatLabel(t.format)} · ${fmtDate(t.scheduled_at)} · Free point scoring</p></div><span class="pill success">${tmEsc(t.status.toUpperCase())}</span></div><div class="tm-round-bar">${roundHtml}</div><div class="tm-match-list">${matchHtml||'<div class="tm-empty">Belum ada pertandingan pada ronde ini.</div>'}</div><div class="tm-round-bar"><button class="primary-btn" id="tmNextRound">Generate next round ↗</button><button class="secondary-btn" id="tmBackList">← All tournaments</button></div><h4 style="font:700 22px Oswald,sans-serif;margin-top:20px">Tournament standings</h4><div style="overflow:auto"><table class="tm-rank-table"><thead><tr><th>RANK</th><th>PLAYER</th><th>PTS</th><th>W-L-T</th><th>PLAYED</th><th>DIFF</th></tr></thead><tbody>${standings.map(([pid,z],i)=>`<tr><td>${i+1}</td><td>${tmEsc(playerName(pid))}</td><td><b>${z.points}</b></td><td>${z.wins}-${z.losses}-${z.ties}</td><td>${z.played}</td><td>${z.diff}</td></tr>`).join('')}</tbody></table></div></article>`;
 host.querySelectorAll('[data-tm-save-score]').forEach(b=>{b.disabled=!isAdminUser;b.hidden=!isAdminUser;b.onclick=()=>tmSaveScore(b.dataset.tmSaveScore)});host.querySelectorAll('[data-tm-round]').forEach(b=>b.onclick=()=>tmOpenTournament(id,b.dataset.tmRound));document.querySelector('#tmBackList').onclick=tmLoadTournaments;document.querySelector('#tmNextRound').hidden=!isAdminUser;document.querySelector('#tmNextRound').onclick=()=>tmNextRound(t,rounds,allMatches,players,rosterRes.data||[]);
}
async function tmSaveScore(id){const row=document.querySelector(`[data-tm-match="${CSS.escape(id)}"]`),a=Number(row.querySelector('[data-score-a]').value),b=Number(row.querySelector('[data-score-b]').value),t=tmCache.find(x=>x.id===tmOpenId);if(row.querySelector('[data-score-a]').value===''||row.querySelector('[data-score-b]').value===''){toast('Isi kedua skor terlebih dahulu.');return;}const {error}=await supabaseClient.from('sh_tm_matches').update({score_a:a,score_b:b,status:'completed',completed_at:new Date().toISOString()}).eq('id',id);if(error){toast('Gagal menyimpan skor: '+error.message);return;}const match=await supabaseClient.from('sh_tm_matches').select('round_id').eq('id',id).single();if(match.data){const pending=await supabaseClient.from('sh_tm_matches').select('id').eq('round_id',match.data.round_id).neq('status','completed');if(!pending.error&&!(pending.data||[]).length){await supabaseClient.from('sh_tm_rounds').update({status:'completed'}).eq('id',match.data.round_id);const round=await supabaseClient.from('sh_tm_rounds').select('round_number').eq('id',match.data.round_id).single();const tournament=tmCache.find(x=>x.id===tmOpenId);if(round.data&&tournament&&round.data.round_number>=tournament.planned_rounds)await supabaseClient.from('sh_tm_tournaments').update({status:'completed'}).eq('id',tmOpenId);}}await supabaseClient.from('sh_tm_tournaments').update({status:'ongoing'}).eq('id',tmOpenId);toast('Skor disimpan.');tmOpenTournament(tmOpenId);}
async function tmNextRound(t,rounds,matches,playerRows,rosterRows){if(rounds.length>=t.planned_rounds){toast('Semua ronde yang direncanakan sudah dibuat.');return;}if(matches.some(m=>m.status!=='completed')){toast('Selesaikan semua skor pada ronde ini terlebih dahulu.');return;}const ids=[...new Set(rosterRows.map(p=>p.player_id))];const hist=[];for(const m of matches){const ps=playerRows.filter(p=>p.match_id===m.id),a=ps.filter(p=>p.side===1),b=ps.filter(p=>p.side===2);if(t.format==='americano_doubles'){if(a.length===2)hist.push({kind:'partner',a:a[0].player_id,b:a[1].player_id});if(b.length===2)hist.push({kind:'partner',a:b[0].player_id,b:b[1].player_id});}for(const x of a)for(const y of b)hist.push({kind:'opponent',a:x.player_id,b:y.player_id});}const stats=tmPlayerStats(matches.map(m=>({...m,players:playerRows.filter(p=>p.match_id===m.id)})));try{await tmCreateRound(t,rounds.length+1,ids,hist,stats);toast('Ronde berikutnya berhasil dibuat.');await tmOpenTournament(t.id);}catch(e){toast('Gagal generate ronde: '+e.message);}}
function initMatchmaker(){document.querySelector('#tmPlayerSearch')?.addEventListener('input',tmPickerRender);document.querySelector('#tmCreateBtn')?.addEventListener('click',tmCreateTournament);document.querySelector('#tmRefresh')?.addEventListener('click',tmLoadTournaments);tmPickerRender();}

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
  initMatchmaker(); await tmLoadTournaments();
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
  tmPickerRender(); if(supabaseClient)tmLoadTournaments();
  if(currentPage==="profile"&&(!authUser||!linkedPlayerId))openAuth(!!authUser);
}
async function signOut(){await supabaseClient.auth.signOut();go("home");toast("Signed out.");}
initAuthentication();
const initialPage=(location.hash||"#home").slice(1);
if(initialPage && initialPage!=="home") go(initialPage,{fromHistory:true});

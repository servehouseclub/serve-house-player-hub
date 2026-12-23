const DEMO = {
 players:[
  {id:"p1",name:"Bobby Romadhoni",rating:null,wins:5,losses:2,draws:0,sessions:1,streak:0,games:7,diff:5,compensation:0,points:null,form:["W","W","W","L","W","W","L"]},
  {id:"p2",name:"Reza Wardhana",rating:null,wins:4,losses:3,draws:0,sessions:1,streak:0,games:7,diff:5,compensation:null,points:null,form:["W","L","L","W","W","W","W"]},
  {id:"p3",name:"Wildan Saputra",rating:null,wins:4,losses:3,draws:0,sessions:1,streak:0,games:7,diff:1,compensation:0,points:17,form:["L","W","W","L","L","W","W"]},
  {id:"p4",name:"Daaqif Fahmi",rating:null,wins:4,losses:3,draws:0,sessions:1,streak:0,games:7,diff:1,compensation:0,points:16,form:["L","W","W","W","L","W","L"]},
  {id:"p5",name:"Yohanes Wahyu",rating:null,wins:2,losses:4,draws:0,sessions:1,streak:0,games:6,diff:-1,compensation:2,points:15,form:["W","L","L","W","L","L"]},
  {id:"p6",name:"Daffa Hakim",rating:null,wins:1,losses:5,draws:0,sessions:1,streak:0,games:6,diff:-11,compensation:2,points:10,form:["L","L","L","L","W","L"]}
 ],
 sessions:[
  {id:"s1",name:"Friday Night Rally",date:"2026-12-11",venue:"Terre Arena",format:"Mexicano · Double",players:6,matches:7,status:"published",champion:"Bobby Romadhoni",standing:[
   ["Bobby Romadhoni",5,2,0,5,0,null,7],
   ["Reza Wardhana",4,3,0,5,null,null,7],
   ["Wildan Saputra",4,3,0,1,0,17,7],
   ["Daaqif Fahmi",4,3,0,1,0,16,7],
   ["Yohanes Wahyu",2,4,0,-1,2,15,6],
   ["Daffa Hakim",1,5,0,-11,2,10,6]
  ]}
 ]
};
const STORE="servehouse_mvp_v1";
let db=loadDB(), currentPage="home", selectedPlayer="p1", deferredPrompt=null;
function loadDB(){try{return JSON.parse(localStorage.getItem(STORE))||structuredClone(DEMO)}catch{return structuredClone(DEMO)}}
function saveDB(){localStorage.setItem(STORE,JSON.stringify(db))}
function esc(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function initials(n){return n.split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase()}
function total(p){return p.wins+p.losses+p.draws}
function rate(p){return total(p)?(p.wins/total(p)*100).toFixed(1):"0.0"}
function sortedPlayers(){return [...db.players].sort((a,b)=>b.wins-a.wins||Number(rate(b))-Number(rate(a))||total(b)-total(a)||b.rating-a.rating)}
function fmtDate(d){if(!d)return "Date not set";return new Date(d+"T00:00:00").toLocaleDateString("id-ID",{day:"numeric",month:"short",year:"numeric"})}
function toast(msg){const el=document.querySelector("#toast");el.textContent=msg;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),2400)}
function go(page){currentPage=page;document.querySelectorAll(".page").forEach(x=>x.classList.toggle("active",x.id==="page-"+page));document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.nav===page));render();window.scrollTo({top:0,behavior:"smooth"})}
document.addEventListener("click",e=>{const n=e.target.closest("[data-nav]");if(n){e.preventDefault();go(n.dataset.nav)}});
function render(){renderHome();renderPlayers();renderSessions();renderProfile();renderPlayerDetail()}
function renderHome(){
 const sessions=db.sessions.length;
 const games=db.players.reduce((sum,p)=>sum+(p.games||0),0);
 const champion=db.sessions[0]?.champion||sortedPlayers()[0]?.name||"—";
 document.querySelector("#communityStats").innerHTML=[
  ["PLAYERS",db.players.length,"players in this session"],["SESSIONS",sessions,"verified PDLUP session"],["PLAYER GAMES",games,"total games played"],["SESSION CHAMPION",champion,"Friday Night Rally"]
 ].map(x=>`<div class="stat-card"><small>${x[0]}</small><strong class="${x[0]==='SESSION CHAMPION'?'champion-name':''}">${x[1]}</strong><span>${x[2]}</span></div>`).join("");
 document.querySelector("#homeLeaderboard").innerHTML=sortedPlayers().slice(0,5).map((p,i)=>`<div class="rank-row"><span class="rank-num">${String(i+1).padStart(2,"0")}</span><span class="avatar">${initials(p.name)}</span><div class="person-meta"><b>${esc(p.name)}</b><small>${p.games??total(p)} games · ${rate(p)}% win rate</small></div><div class="rank-value">${p.wins}<small>WINS</small></div></div>`).join("");
 document.querySelector("#homeSessions").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(s=>`<div class="session-row"><span class="avatar">SH</span><div class="person-meta"><b>${esc(s.name)}</b><small>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBD")}</small></div><span class="pill success">${s.status==="published"?"PUBLISHED":"DRAFT"}</span></div>`).join("")||'<div class="empty">Belum ada sesi.</div>';
}
function renderPlayers(){
 const q=(document.querySelector("#playerSearch")?.value||"").toLowerCase();
 const arr=sortedPlayers().filter(p=>p.name.toLowerCase().includes(q));
 document.querySelector("#playerCount").textContent=`${arr.length} PLAYERS`;
 document.querySelector("#playerGrid").innerHTML=arr.map((p)=>`<article class="player-card" data-player="${p.id}"><div class="player-card-top"><span class="avatar">${initials(p.name)}</span><div><h3>${esc(p.name)}</h3><p>${p.points!=null?`PDLUP points · ${p.points}`:"PDLUP points · not visible"}</p></div></div><div class="mini-stats"><div><b>${p.wins}</b><small>WINS</small></div><div><b>${rate(p)}%</b><small>WIN RATE</small></div><div><b>${total(p)}</b><small>MATCHES</small></div></div></article>`).join("")||'<div class="empty">Pemain tidak ditemukan.</div>';
 document.querySelectorAll("[data-player]").forEach(el=>el.onclick=()=>{selectedPlayer=el.dataset.player;go("player-detail")});
}
function renderSessions(){
 document.querySelector("#sessionList").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s=>`<article class="session-card"><div><span class="pill ${s.status==="published"?"success":"warning"}">${s.status==="published"?"PUBLISHED":"DRAFT"}</span><h3 style="margin-top:9px">${esc(s.name)}</h3><p>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBD")} · ${esc(s.format||"Format TBD")}</p><p style="margin-top:6px">${s.players||s.standing?.length||0} players · PDLUP leaderboard</p></div><button data-session="${s.id}">View standing ↗</button></article>`).join("")||'<div class="empty">Belum ada sesi.</div>';
 document.querySelectorAll("[data-session]").forEach(btn=>btn.onclick=()=>showSession(btn.dataset.session));
}
function showSession(id){
 const s=db.sessions.find(x=>x.id===id);if(!s)return;
 const html=`<div class="page-intro"><p class="eyebrow">SESSION ARCHIVE</p><h1>${esc(s.name)}<span class="accent">.</span></h1><p>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBD")} · ${esc(s.format||"")} · 21.00–23.00</p></div><section class="panel"><div class="panel-heading"><div><p class="eyebrow">SESSION STANDING</p><h3>Mexicano leaderboard</h3></div><span class="pill success">${esc(s.status)}</span></div><div class="session-detail"><table><thead><tr><th>Rank</th><th>Player</th><th>G</th><th>W–L–T</th><th>Diff</th><th>+M</th><th>Pts</th></tr></thead><tbody>${(s.standing||[]).map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r[0])}</td><td>${r[7]??"—"}</td><td>${r[1]}–${r[2]}–${r[3]||0}</td><td>${r[4]??"—"}</td><td>${r[5]??"—"}</td><td>${r[6]??"—"}</td></tr>`).join("")}</tbody></table></div></section><p class="footer-note">Sumber: screenshot leaderboard PDLUP · 11 Desember 2026 · 21.00–23.00 · Terre Arena. Nilai yang tertutup overlay tidak ditebak.</p><button class="secondary-btn" style="margin-top:16px" onclick="go('sessions')">← Back to sessions</button>`;
 document.querySelector("#page-session-detail").innerHTML=html;go("session-detail");
}
function renderProfile(){
 const p=db.players.find(x=>x.id==="p1")||db.players[0];if(!p)return;
 renderProfileCard(p,"#profileContent","MY PROFILE");
}
function renderPlayerDetail(){
 const p=db.players.find(x=>x.id===selectedPlayer)||db.players[0];if(!p)return;
 renderProfileCard(p,"#playerDetailContent","PLAYER PROFILE");
}
function renderProfileCard(p,target,eyebrow){
 const max=Math.max(1,p.rating||1);
 document.querySelector(target).innerHTML=`<div class="profile-hero"><span class="avatar">${initials(p.name)}</span><div><p class="eyebrow">${eyebrow}</p><h1>${esc(p.name)}</h1><p>Serve House community player · All-time record</p></div></div><div class="profile-grid"><div class="profile-stat"><small>GAMES PLAYED</small><strong>${p.games??total(p)}</strong></div><div class="profile-stat"><small>WIN RATE</small><strong>${rate(p)}%</strong></div><div class="profile-stat"><small>WINS</small><strong>${p.wins}</strong></div><div class="profile-stat"><small>LOSSES</small><strong>${p.losses}</strong></div><div class="profile-stat"><small>POINT DIFFERENCE</small><strong>${p.diff??"—"}</strong></div><div class="profile-stat"><small>PDLUP POINTS</small><strong>${p.points??"—"}</strong></div></div><section class="panel form-panel"><div><p class="eyebrow">MATCH FORM</p><h3>Recent results</h3></div><div class="form-dots">${(p.form||[]).map(x=>`<span class="form-dot ${x==='W'?'win':x==='L'?'loss':'draw'}" title="${x==='W'?'Win':x==='L'?'Loss':'Draw'}"></span>`).join("")}</div><div class="form-legend"><span>W · Win</span><span>L · Loss</span><span>D · Draw</span></div></section><div class="profile-layout"><section class="panel"><div class="panel-heading"><div><p class="eyebrow">PERFORMANCE</p><h3>All-time record</h3></div></div><div class="bar-list"><div class="bar-item"><b>Wins</b><div class="bar-track"><i style="width:${total(p)?p.wins/total(p)*100:0}%"></i></div><b>${p.wins}</b></div><div class="bar-item"><b>Losses</b><div class="bar-track"><i style="width:${total(p)?p.losses/total(p)*100:0}%;background:#ff7e78"></i></div><b>${p.losses}</b></div><div class="bar-item"><b>Draws</b><div class="bar-track"><i style="width:${total(p)?p.draws/total(p)*100:0}%;background:#f6c968"></i></div><b>${p.draws}</b></div></div><p class="footer-note">Data profil ini berasal dari export PDLUP sesi 11 Desember 2026. Riwayat rating belum tersedia pada file contoh.</p></section><section class="panel"><p class="eyebrow">PLAYER SUMMARY</p><h3>At a glance</h3><div class="rank-row"><div class="person-meta"><b>All-time ranking</b><small>By total wins</small></div><div class="rank-value">#${sortedPlayers().findIndex(x=>x.id===p.id)+1}</div></div><div class="rank-row"><div class="person-meta"><b>Sessions attended</b></div><div class="rank-value">${p.sessions||0}</div></div><div class="rank-row"><div class="person-meta"><b>Compensation (+M)</b></div><div class="rank-value">${p.compensation??"—"}</div></div><div class="rank-row"><div class="person-meta"><b>Session rank</b></div><div class="rank-value">#${sortedPlayers().findIndex(x=>x.id===p.id)+1}</div></div></section></div>`;
}
document.querySelector("#playerSearch").addEventListener("input",renderPlayers);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;document.querySelector("#installBtn").hidden=false});
document.querySelector("#installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;document.querySelector("#installBtn").hidden=true});
if("serviceWorker"in navigator&&location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js?v=4").catch(()=>{}))}
render();

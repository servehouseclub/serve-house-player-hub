const DEMO = {
 players:[
  {id:"p1",name:"Wildan Saputra",rating:1245,wins:38,losses:12,draws:5,sessions:18,streak:3},
  {id:"p2",name:"Andi Pratama",rating:1198,wins:34,losses:14,draws:2,sessions:16,streak:1},
  {id:"p3",name:"Budi Santoso",rating:1210,wins:31,losses:17,draws:3,sessions:15,streak:0},
  {id:"p4",name:"Rizky Maulana",rating:1132,wins:27,losses:18,draws:4,sessions:14,streak:2},
  {id:"p5",name:"Dimas Putra",rating:1088,wins:22,losses:20,draws:2,sessions:12,streak:0},
  {id:"p6",name:"Fajar Ramadhan",rating:1054,wins:18,losses:19,draws:1,sessions:10,streak:1},
  {id:"p7",name:"Kevin Wijaya",rating:1012,wins:15,losses:21,draws:2,sessions:9,streak:0},
  {id:"p8",name:"Arief Nugraha",rating:986,wins:12,losses:18,draws:1,sessions:8,streak:0}
 ],
 sessions:[
  {id:"s1",name:"Sunday Social Match",date:"2026-12-20",venue:"Terre Arena",format:"2H6P Double",players:12,matches:18,status:"published",standing:[["Wildan Saputra",4,0,0],["Andi Pratama",3,1,0],["Budi Santoso",3,1,0],["Rizky Maulana",2,2,0],["Dimas Putra",2,2,0]]},
  {id:"s2",name:"Saturday Game Day",date:"2026-12-13",venue:"Rekket Space",format:"2H6P Double",players:10,matches:15,status:"published",standing:[["Andi Pratama",4,0,0],["Wildan Saputra",3,1,0],["Fajar Ramadhan",3,1,0],["Kevin Wijaya",2,2,0]]},
  {id:"s3",name:"Friday Night Rally",date:"2026-12-06",venue:"Terre Arena",format:"2C2H12P Double",players:12,matches:18,status:"published",standing:[["Budi Santoso",4,0,0],["Rizky Maulana",3,1,0],["Wildan Saputra",2,2,0],["Dimas Putra",2,2,0]]}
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
 const matches=db.players.reduce((s,p)=>s+total(p),0);
 const sessions=db.sessions.length;
 document.querySelector("#communityStats").innerHTML=[
  ["PLAYERS",db.players.length,"registered players"],["SESSIONS",sessions,"community meetups"],["MATCH RECORDS",Math.round(matches/2),"estimated unique matches*"],["TOP WINNER",sortedPlayers()[0]?.wins||0,"wins · "+(sortedPlayers()[0]?.name||"—")]
 ].map(x=>`<div class="stat-card"><small>${x[0]}</small><strong>${x[1]}</strong><span>${x[2]}</span></div>`).join("");
 document.querySelector("#homeLeaderboard").innerHTML=sortedPlayers().slice(0,5).map((p,i)=>`<div class="rank-row"><span class="rank-num">${String(i+1).padStart(2,"0")}</span><span class="avatar">${initials(p.name)}</span><div class="person-meta"><b>${esc(p.name)}</b><small>${total(p)} matches · ${rate(p)}% win rate</small></div><div class="rank-value">${p.wins}<small>WINS</small></div></div>`).join("");
 document.querySelector("#homeSessions").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(s=>`<div class="session-row"><span class="avatar">SH</span><div class="person-meta"><b>${esc(s.name)}</b><small>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBD")}</small></div><span class="pill success">${s.status==="published"?"PUBLISHED":"DRAFT"}</span></div>`).join("")||'<div class="empty">Belum ada sesi.</div>';
}
function renderPlayers(){
 const q=(document.querySelector("#playerSearch")?.value||"").toLowerCase();
 const arr=sortedPlayers().filter(p=>p.name.toLowerCase().includes(q));
 document.querySelector("#playerCount").textContent=`${arr.length} PLAYERS`;
 document.querySelector("#playerGrid").innerHTML=arr.map((p)=>`<article class="player-card" data-player="${p.id}"><div class="player-card-top"><span class="avatar">${initials(p.name)}</span><div><h3>${esc(p.name)}</h3><p>PDLUP rating · ${p.rating??"—"}</p></div></div><div class="mini-stats"><div><b>${p.wins}</b><small>WINS</small></div><div><b>${rate(p)}%</b><small>WIN RATE</small></div><div><b>${total(p)}</b><small>MATCHES</small></div></div></article>`).join("")||'<div class="empty">Pemain tidak ditemukan.</div>';
 document.querySelectorAll("[data-player]").forEach(el=>el.onclick=()=>{selectedPlayer=el.dataset.player;go("player-detail")});
}
function renderSessions(){
 document.querySelector("#sessionList").innerHTML=db.sessions.slice().sort((a,b)=>b.date.localeCompare(a.date)).map(s=>`<article class="session-card"><div><span class="pill ${s.status==="published"?"success":"warning"}">${s.status==="published"?"PUBLISHED":"DRAFT"}</span><h3 style="margin-top:9px">${esc(s.name)}</h3><p>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBD")} · ${esc(s.format||"Format TBD")}</p><p style="margin-top:6px">${s.players||s.standing?.length||0} players · ${s.matches||"—"} matches</p></div><button data-session="${s.id}">View standing ↗</button></article>`).join("")||'<div class="empty">Belum ada sesi.</div>';
 document.querySelectorAll("[data-session]").forEach(btn=>btn.onclick=()=>showSession(btn.dataset.session));
}
function showSession(id){
 const s=db.sessions.find(x=>x.id===id);if(!s)return;
 const html=`<div class="page-intro"><p class="eyebrow">SESSION ARCHIVE</p><h1>${esc(s.name)}<span class="accent">.</span></h1><p>${fmtDate(s.date)} · ${esc(s.venue||"Venue TBD")} · ${esc(s.format||"")}</p></div><section class="panel"><div class="panel-heading"><div><p class="eyebrow">SESSION STANDING</p><h3>Player results</h3></div><span class="pill success">${esc(s.status)}</span></div><div class="session-detail"><table><thead><tr><th>Rank</th><th>Player</th><th>W</th><th>L</th><th>D</th></tr></thead><tbody>${(s.standing||[]).map((r,i)=>`<tr><td>${i+1}</td><td>${esc(r[0])}</td><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]||0}</td></tr>`).join("")}</tbody></table></div></section><p class="footer-note">Session standing dari data demo. Detail skor individual akan diaktifkan setelah format export PDLUP dipetakan.</p><button class="secondary-btn" style="margin-top:16px" onclick="go('sessions')">← Back to sessions</button>`;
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
 document.querySelector(target).innerHTML=`<div class="profile-hero"><span class="avatar">${initials(p.name)}</span><div><p class="eyebrow">${eyebrow}</p><h1>${esc(p.name)}</h1><p>Serve House community player · All-time record</p></div></div><div class="profile-grid"><div class="profile-stat"><small>TOTAL MATCHES</small><strong>${total(p)}</strong></div><div class="profile-stat"><small>WIN RATE</small><strong>${rate(p)}%</strong></div><div class="profile-stat"><small>WINS</small><strong style="color:var(--lime)">${p.wins}</strong></div><div class="profile-stat"><small>LOSSES</small><strong>${p.losses}</strong></div><div class="profile-stat"><small>DRAWS</small><strong>${p.draws}</strong></div><div class="profile-stat"><small>PDLUP RATING</small><strong>${p.rating??"—"}</strong></div></div><div class="profile-layout"><section class="panel"><div class="panel-heading"><div><p class="eyebrow">PERFORMANCE</p><h3>All-time record</h3></div></div><div class="bar-list"><div class="bar-item"><b>Wins</b><div class="bar-track"><i style="width:${total(p)?p.wins/total(p)*100:0}%"></i></div><b>${p.wins}</b></div><div class="bar-item"><b>Losses</b><div class="bar-track"><i style="width:${total(p)?p.losses/total(p)*100:0}%;background:#ff7e78"></i></div><b>${p.losses}</b></div><div class="bar-item"><b>Draws</b><div class="bar-track"><i style="width:${total(p)?p.draws/total(p)*100:0}%;background:#f6c968"></i></div><b>${p.draws}</b></div></div><p class="footer-note">Rating progression chart akan menggunakan snapshot rating dari setiap export PDLUP yang dipublikasikan.</p></section><section class="panel"><p class="eyebrow">PLAYER SUMMARY</p><h3>At a glance</h3><div class="rank-row"><div class="person-meta"><b>All-time ranking</b><small>By total wins</small></div><div class="rank-value">#${sortedPlayers().findIndex(x=>x.id===p.id)+1}</div></div><div class="rank-row"><div class="person-meta"><b>Sessions attended</b></div><div class="rank-value">${p.sessions||0}</div></div><div class="rank-row"><div class="person-meta"><b>Current win streak</b></div><div class="rank-value">${p.streak||0}</div></div></section></div>`;
}
document.querySelector("#playerSearch").addEventListener("input",renderPlayers);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredPrompt=e;document.querySelector("#installBtn").hidden=false});
document.querySelector("#installBtn").addEventListener("click",async()=>{if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;document.querySelector("#installBtn").hidden=true});
if("serviceWorker"in navigator&&location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
render();

import{getApp}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import{getAuth,setPersistence,browserLocalPersistence,onAuthStateChanged,signInWithEmailAndPassword,createUserWithEmailAndPassword,sendPasswordResetEmail,updatePassword,reauthenticateWithCredential,EmailAuthProvider,signOut,deleteUser}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import{getFirestore,doc,getDoc,setDoc,updateDoc,deleteDoc,collection,query,orderBy,onSnapshot,arrayUnion,arrayRemove,deleteField,where,limit,addDoc}from"https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import{D2,STL}from"./boom-i18n.js";
const W=window,$=i=>document.getElementById(i),T=(m,d)=>W.showToast(m,d);
const app=getApp(),auth=getAuth(app),db=getFirestore(app);
setPersistence(auth,browserLocalPersistence).catch(()=>{});navigator.storage?.persist?.();
const ERR={"auth/invalid-credential":"Email ou mot de passe incorrect","auth/email-already-in-use":"Cet email a déjà un compte","auth/weak-password":"Mot de passe trop faible (8 car. min)","auth/invalid-email":"Email invalide","auth/too-many-requests":"Trop d'essais, réessaie plus tard","auth/network-request-failed":"Pas de connexion internet","auth/operation-not-allowed":"Active « Email/Mot de passe » dans Firebase","auth/requires-recent-login":"Reconnecte-toi puis réessaie","permission-denied":"Accès refusé : vérifie les règles Firestore"};
const AE=document.createElement("div");AE.id="auth-err";$("auth").appendChild(AE);
const err=e=>{console.error(e);const m=(ERR[e.code]||"Erreur")+" ("+(e.code||e.message)+")";T(m,6000);AE.textContent=m};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");

// Nettoyage de l'ancienne version (mots de passe en clair, photos locales)
try{Object.keys(localStorage).filter(k=>k.startsWith("booms_u_")||["booms_user","booms_camGroup","booms_photos","booms_spot_token"].includes(k)).forEach(k=>localStorage.removeItem(k))}catch(e){}

// PWA
if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
let dp;addEventListener("beforeinstallprompt",e=>{e.preventDefault();dp=e});
W.BoomInstall=()=>dp?(dp.prompt(),dp=null):T("iPhone : Partager → Sur l'écran d'accueil. Android / PC : menu ⋮ → Installer l'appli",6000);

// ───── Réglages
const S=JSON.parse(localStorage.getItem("booms_set")||"{}");
const applySet=()=>{document.documentElement.style.setProperty("--or",S.c||"#FF6B35");document.body.classList.toggle("calm",!!S.calm);(S.g||["#FF6B35","#8B5CF6","#FF3B8D","#38BDF8"]).forEach((c,i)=>document.documentElement.style.setProperty("--g"+(i+1),c));document.documentElement.style.setProperty("--bgimg",S.img?"url("+S.img+")":"none");document.body.dataset.pat=S.pat||"dots";document.body.dataset.anim=S.anim||"calm";document.body.dataset.bgs=S.bgs||"mesh";const t=$("calm-t");t&&(t.className="toggle"+(S.calm?" on":""))};
const saveSet=()=>{localStorage.setItem("booms_set",JSON.stringify(S));applySet()};
document.body.dataset.s="chat";
const _g=W.goScreen;W.goScreen=(n,e)=>{_g(n,e);const O=["games","playlist","camera","chat","profile"],i=O.indexOf(n);document.body.dataset.dir=i>(W._si??i)?"r":"l";W._si=i;document.body.dataset.s=n;closeCv()};
const row=(i,l,f)=>`<div class="set-row" onclick="${f}"><div class="set-ico">${i}</div><div class="set-lbl">${l}</div><div class="set-rgt">›</div></div>`;
$("screen-profile").querySelector(".prof-hero").insertAdjacentHTML("afterend",'<div class="set-section">RÉGLAGES</div>'+row("🎨","Fond d'écran, couleurs, animations","openModal('modal-theme')")+row("📲","Installer l'appli","BoomInstall()")+row("🗑️","Supprimer mon compte","BoomDelete()"));
document.body.insertAdjacentHTML("beforeend",`<div class="modal" id="modal-theme" onclick="if(event.target===this)closeModal('modal-theme')"><div class="modal-box"><div class="modal-title">🎨 Couleur de l'appli</div><div class="modal-sub">Choisis ta couleur principale</div><div class="av-grid" id="sw">${["#FF6B35","#FF3B8D","#8B5CF6","#22D3A5","#38BDF8"].map(c=>`<div class="av-opt" data-c="${c}" style="background:${c}"></div>`).join("")}</div><div class="set-row" id="calm-row"><div class="set-ico">🐢</div><div class="set-lbl">Animations réduites</div><div class="toggle" id="calm-t"></div></div><button class="btn btn-gh btn-fw" onclick="closeModal('modal-theme')">Fermer</button></div></div><div class="modal" id="modal-nicks" onclick="if(event.target===this)closeModal('modal-nicks')"><div class="modal-box"><div class="modal-title">✏️ Surnoms du groupe</div><div class="modal-sub">Visibles par tout le groupe</div><div class="nl"></div><button class="btn btn-or btn-fw" id="nick-save">Enregistrer</button></div></div>`);
$("sw").onclick=e=>{const c=e.target.dataset.c;if(c){S.c=c;saveSet()}};
$("calm-row").onclick=()=>{S.calm=!S.calm;saveSet()};
applySet();

// ───── Connexion (Firebase Auth)
const li=$("l-pseudo");li.placeholder="ton@email.com";li.type="email";
const lb=document.querySelector("#form-login .inp-label");lb&&(lb.textContent="Email");
$("forgot-pseudo").placeholder="ton@email.com";
document.querySelector("#modal-forgot .modal-sub").textContent="On t'envoie un lien pour choisir un nouveau mot de passe";
document.querySelector("#modal-forgot .btn-or").textContent="Envoyer le lien";

let ready=0;const _sa=W.showAuth;W.showAuth=()=>{if(!W.U&&ready)_sa()};
let reg=0;
W.doLogin=async()=>{AE.textContent="";const e=li.value.trim(),p=$("l-pass").value;if(!e||!p)return T("Remplis tous les champs");try{await signInWithEmailAndPassword(auth,e,p)}catch(x){err(x)}};
W.doRegister=async()=>{
  AE.textContent="";let cu=null;
  const name=$("r-name").value.trim(),pseudo=$("r-pseudo").value.trim().replace(/^@/,"").toLowerCase(),email=$("r-email").value.trim(),pass=$("r-pass").value;
  if(!name||!pseudo||!email||!pass)return T("Remplis tous les champs");
  if(!/^[a-z0-9_.]{3,20}$/.test(pseudo))return T("Pseudo : 3 à 20 lettres, chiffres ou _");
  if(pass.length<8)return T("Mot de passe trop court (8 car. min)");
  reg=1;
  try{
    const c=await createUserWithEmailAndPassword(auth,email,pass),pd=doc(db,"pseudos",pseudo);cu=c.user;
    if((await getDoc(pd)).exists()){await deleteUser(c.user);reg=0;return T("Ce pseudo est déjà pris")}
    await setDoc(pd,{uid:c.user.uid,name,avatar:W.selAv||"🐺"});
    await setDoc(doc(db,"users",c.user.uid),{name,pseudo,avatar:W.selAv||"🐺"});
    W.sendWelcomeEmail(email,name,pseudo);mailEJS(BUG_MAIL,name,pseudo,"🎉 Nouvel inscrit : "+name+" (@"+pseudo+") — "+email);reg=0;await loadUser(c.user);W.confetti();
  }catch(x){reg=0;if(cu)try{await deleteUser(cu)}catch(e){}err(x)}
};
W.sendForgotCode=async()=>{
  const e=$("forgot-pseudo").value.trim();if(!e.includes("@"))return T("Entre ton email");
  try{await sendPasswordResetEmail(auth,e)}catch(x){if(x.code!=="auth/user-not-found")return err(x)}
  W.closeModal("modal-forgot");T("Si ce compte existe, un email vient d'être envoyé 📩",4500);
};
W.changePass=async()=>{
  const o=$("cp-old").value,n=$("cp-new").value,c=$("cp-conf").value;
  if(!o||!n||!c)return T("Remplis tous les champs");if(n.length<8)return T("Nouveau mot de passe trop court");if(n!==c)return T("Les mots de passe ne correspondent pas");
  try{const u=auth.currentUser;await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,o));await updatePassword(u,n);W.closeModal("modal-change-pass");T("Mot de passe changé !")}catch(x){err(x)}
};
W.saveProfile=async()=>{
  const name=$("ep-name").value.trim(),av=document.querySelector("#ep-av-grid .av-opt.on");if(!name)return T("Entre ton prénom");
  W.U={...W.U,name,avatar:W.epAv||(av?av.dataset.av:W.U.avatar)};
  try{await setDoc(doc(db,"users",W.U.uid),{name:W.U.name,avatar:W.U.avatar},{merge:true});W.epAv=null;setDoc(doc(db,"pseudos",W.U.pseudo),{uid:W.U.uid,name:W.U.name,avatar:W.U.avatar}).catch(()=>{});if(W.camGroup)updateDoc(doc(db,"groups",W.camGroup.code),{["profiles."+W.U.uid]:{name:W.U.name,avatar:W.U.avatar}}).catch(()=>{});W.updateProfileUI();W.closeModal("modal-edit-profile");T("Profil mis à jour !")}catch(x){err(x)}
};
W.doLogout=async()=>{unsub&&unsub();await signOut(auth);$("l-pass").value="";W.switchTab("login");T("À bientôt !")};
W.BoomDelete=async()=>{
  if(!confirm("Supprimer ton compte définitivement ?"))return;
  try{const u=auth.currentUser;await deleteDoc(doc(db,"pseudos",W.U.pseudo));await deleteDoc(doc(db,"users",u.uid));await deleteUser(u);T("Compte supprimé")}catch(x){err(x)}
};
async function loadUser(u){
  let d=null;try{const s=await getDoc(doc(db,"users",u.uid));d=s.exists()?s.data():null}catch(x){err(x)}
  d=d||{name:u.email.split("@")[0],pseudo:u.uid.slice(0,8),avatar:"🐺"};
  W.U={...d,uid:u.uid,email:u.email,photoCount:0};W.showApp();watchMine();watchChats();osInit();showFlame();setTimeout(()=>W.autoInstall&&W.autoInstall(),3000);
}
onAuthStateChanged(auth,u=>{if(reg)return;ready=1;if(u)loadUser(u);else{W.U=null;unsub&&unsub();stopChats();$("app").style.display="none";W.showAuth()}});

// ───── Groupes, photos (visibles après 24 h, supprimées après 7 jours)
let unsub=null,gdoc=null;const members={};
const gk=()=>"booms_grp_"+W.U.uid;
const code6=()=>Array.from(crypto.getRandomValues(new Uint8Array(6)),b=>"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b%32]).join("");
const nick=u=>gdoc?.nicks?.[u]||members[u]?.name||"Membre";
async function mkGroup(nameId,modalId){
  const name=$(nameId).value.trim()||"Ma soirée",code=code6();
  try{await setDoc(doc(db,"groups",code),{name,code,owner:W.U.uid,members:[W.U.uid],nicks:{},profiles:{[W.U.uid]:{name:W.U.name,avatar:W.U.avatar}},createdAt:Date.now()})}catch(x){return err(x)}
  localStorage.setItem(gk(),code);W.closeModal(modalId);watchGroup();W.confetti();T("Groupe créé ! Code : "+code,5000);
}
W.createCamGroup=()=>mkGroup("grp-name-inp","modal-create-grp");
W.createCamGroupAction=()=>mkGroup("cam-grp-name-inp","modal-cam-create");
W.joinCamGroup=async()=>{
  const code=s=>[s.b,s.h,s.e,s.o,s.r,s.x||NO].join(SEP);
  try{const r=doc(db,"groups",code);if(!(await getDoc(r)).exists())return T("Groupe introuvable");await updateDoc(r,{members:arrayUnion(W.U.uid),["profiles."+W.U.uid]:{name:W.U.name,avatar:W.U.avatar}});localStorage.setItem(gk(),code);W.closeModal("modal-cam-join");watchGroup();T("Groupe rejoint !")}catch(x){err(x)}
};
function watchGroup(){
  unsub&&unsub();unsub=null;W.camGroup=null;gdoc=null;W.photos=[];W.gsongs=[];
  const code=localStorage.getItem(gk());if(!code){W.updateCamGroup();return}
  const u1=onSnapshot(doc(db,"groups",code),async s=>{
    if(!s.exists()){localStorage.removeItem(gk());W.camGroup=null;W.updateCamGroup();return}
    gdoc=s.data();W.camGroup={name:gdoc.name,code,revealHour:24,emoji:gdoc.emoji||"🔥",members:gdoc.members};
    Object.assign(members,gdoc.profiles||{});
    W.updateCamGroup();
  },()=>{});
  const u2=onSnapshot(query(collection(db,"groups",code,"photos"),orderBy("at","desc")),s=>{W.photos=s.docs.map(d=>({id:d.id,...d.data()}));W.renderPhotoGrid();W.updateStats()},()=>{});
  const u3=onSnapshot(query(collection(db,"groups",code,"songs"),orderBy("at","desc")),s=>{W.gsongs=s.docs.map(d=>({id:d.id,...d.data()}));W.renderSongList()},()=>{});
  const u4=onSnapshot(doc(db,"groups",code,"live","imp"),s=>{const d=s.data();if(d&&d.at>+(localStorage.booms_imp||0)&&Date.now()-d.at<6e5){localStorage.booms_imp=d.at;W.showImp(d)}},()=>{});
  unsub=()=>{u1();u2();u3();u4()};
}
W.updateCamGroup=()=>{
  try{W.renderConvList()}catch(e){}
  const g=W.camGroup,lock=$("cam-lock-overlay"),bar=$("cam-grp-bar"),sec=$("cam-photos-section");
  lock&&(lock.style.display=g?"none":"flex");bar&&(bar.style.display=g?"flex":"none");sec&&(sec.style.display=g?"block":"none");
  if(!bar.nextElementSibling||bar.nextElementSibling.id!=="nick-btn"){const b=document.createElement("button");b.id="nick-btn";b.className="btn btn-gh";b.style.cssText="margin:0 16px 10px;font-size:12px";b.textContent="✏️ Surnoms du groupe";b.onclick=openNicks;bar.after(b)}
  $("nick-btn").style.display=g?"":"none";
  if(!g)return;
  $("cam-grp-name").textContent=g.emoji+" "+g.name;
  $("cam-grp-sub").textContent="Code : "+g.code+" · "+g.members.length+" membre"+(g.members.length>1?"s":"");
  $("cam-reveal-pill").textContent="24h 📸";$("cam-taken-time").textContent="Visible par le groupe dans 24h";
  $("reveal-status").textContent="🔒 Révélée 24h après · gardée dans l'album du groupe";
  W.renderPhotoGrid();
};
function openNicks(){
  if(!gdoc)return;
  document.querySelector("#modal-nicks .nl").innerHTML=gdoc.members.map(i=>`<label class="inp-label">${esc(members[i]?.name||"Membre")}${i===W.U.uid?" (toi)":""}</label><input class="modal-inp" data-u="${i}" maxlength="20" placeholder="Surnom" value="${esc(gdoc.nicks?.[i]||"")}">`).join("");
  W.openModal("modal-nicks");
}
$("nick-save").onclick=async()=>{
  const n={};document.querySelectorAll("#modal-nicks [data-u]").forEach(i=>{const v=i.value.trim();if(v)n[i.dataset.u]=v});
  try{await updateDoc(doc(db,"groups",gdoc.code),{nicks:n});W.closeModal("modal-nicks");T("Surnoms enregistrés ✨")}catch(x){err(x)}
};
W.confirmPhoto=()=>{
  const src=$("cam-preview").src;if(!src||!W.camGroup)return T("Rejoins un groupe d'abord !");
  const im=new Image();
  im.onload=async()=>{
    const k=Math.min(1,720/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*k;c.height=im.height*k;c.getContext("2d").drawImage(im,0,0,c.width,c.height);
    const at=Date.now();
    try{await setDoc(doc(collection(db,"groups",W.camGroup.code,"photos")),{by:W.U.uid,data:c.toDataURL("image/jpeg",.6),at,revealAt:at+864e5,expiresAt:at+6048e5});W.retakePhoto();bumpFlame();T("Photo envoyée ! Elle apparaîtra dans 24h 📸",4000)}catch(x){err(x)}
  };im.src=src;
};
W.renderPhotoGrid=()=>{
  const g=$("photo-grid");if(!g)return;const n=Date.now(),all=W.photos||[];
  const ph=all;
  if(!ph.length){g.innerHTML='<div class="empty">Aucune photo pour l\'instant.<br>Prends-en une, elle apparaîtra dans 24h.</div>';return}
  g.innerHTML=ph.map((p,idx)=>{
    const open=p.revealAt<=n;
    return `<div class="photo-cell" data-i="${idx}" style="${open?`background:url(${p.data}) center/cover`:""}">`+(open?`<div class="photo-revealed-badge">${esc(nick(p.by))}</div>`:`<div class="photo-locked"><div class="photo-locked-ico">🔒</div><div class="photo-locked-t">dans ${Math.ceil((p.revealAt-n)/36e5)}h</div></div>`)+"</div>";
  }).join("");
};
W.updateCountdown=()=>{
  const el=$("cam-countdown");if(!el)return;const n=Date.now(),f=(W.photos||[]).map(p=>p.revealAt).filter(t=>t>n).sort((a,b)=>a-b)[0];
  if(!f){el.textContent="--:--:--";return}
  const s=Math.floor((f-n)/1e3),z=x=>String(x).padStart(2,"0");el.textContent=z(Math.floor(s/3600))+":"+z(Math.floor(s%3600/60))+":"+z(s%60);
};

// ───── Spotify (Authorization Code + PKCE : l'ancien mode « token » n'existe plus)
const SID=W._SPOT_ID,RU=location.origin+location.pathname.replace(/index\.html$/,"");
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
W.connectSpotify=async()=>{
  const v=b64(crypto.getRandomValues(new Uint8Array(48)));localStorage.setItem("booms_pkce",v);
  const ch=b64(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)));
  location.href="https://accounts.spotify.com/authorize?"+new URLSearchParams({client_id:SID,response_type:"code",redirect_uri:RU,scope:"user-read-currently-playing user-read-playback-state streaming user-modify-playback-state user-read-email user-read-private",code_challenge_method:"S256",code_challenge:ch});
};
async function tok(body){
  const r=await fetch("https://accounts.spotify.com/api/token",{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:new URLSearchParams({client_id:SID,...body})});
  if(!r.ok)throw 0;const d=await r.json(),old=JSON.parse(localStorage.getItem("booms_spot")||"{}");
  const s={a:d.access_token,r:d.refresh_token||old.r,e:Date.now()+d.expires_in*1e3-6e4};localStorage.setItem("booms_spot",JSON.stringify(s));return s;
}
async function spotTok(){
  let s=JSON.parse(localStorage.getItem("booms_spot")||"null");if(!s)return null;
  if(Date.now()>s.e){try{s=await tok({grant_type:"refresh_token",refresh_token:s.r})}catch(e){W.disconnectSpotify();return null}}
  return s.a;
}
W.checkSpotCB=async()=>{
  const p=new URLSearchParams(location.search),c=p.get("code");
  if(c||p.get("error"))history.replaceState(null,"",location.pathname);
  if(c){try{await tok({grant_type:"authorization_code",code:c,redirect_uri:RU,code_verifier:localStorage.getItem("booms_pkce")})}catch(e){return T("Connexion Spotify échouée, réessaie")}}
  if(localStorage.getItem("booms_spot"))W.onSpotifyConnected();
};
let st,warned=0;
W.fetchSpotifyNowPlaying=async()=>{
  clearTimeout(st);const t=await spotTok();if(!t)return;
  try{
    const r=await fetch("https://api.spotify.com/v1/me/player/currently-playing",{headers:{Authorization:"Bearer "+t}});
    if(r.status===200){const d=await r.json();if(d.item){$("np-title").textContent=d.item.name;$("np-artist").textContent=d.item.artists.map(a=>a.name).join(", ");$("np-prog").style.width=Math.round(d.progress_ms/d.item.duration_ms*100)+"%";$("np-player").style.display="block"}}
    else if(r.status===401||r.status===403){if(!warned){warned=1;T("Spotify : ton compte doit être ajouté dans User Management (dashboard Spotify)",6000)}return}
    else if(r.status===429){st=setTimeout(W.fetchSpotifyNowPlaying,60000);return}
  }catch(e){}
  st=setTimeout(W.fetchSpotifyNowPlaying,10000);
};
W.disconnectSpotify=()=>{localStorage.removeItem("booms_spot");clearTimeout(st);$("spot-connect").style.display="block";$("spot-connected").style.display="none";$("np-player").style.display="none";T("Spotify déconnecté")};

// ───── Chat : bouton micro (les vocaux existaient mais le bouton manquait)
{const sb=document.querySelector(".msg-bar .send-btn");if(sb&&!$("vocal-btn"))sb.insertAdjacentHTML("beforebegin",'<button class="vocal-btn" id="vocal-btn" onclick="toggleRecord()">🎙️</button>')}

// ───── Caméra : avant/arrière, flash, miroir, filtres
const FIL=[["Normal",""],["Noir & blanc","grayscale(1) contrast(1.1)"],["Sépia","sepia(.9)"],["Néon","saturate(2.4) contrast(1.15) hue-rotate(-25deg)"],["Party","hue-rotate(60deg) saturate(1.8) brightness(1.1)"],["Vintage","sepia(.4) contrast(1.2) saturate(1.3) brightness(.95)"],["Fantôme","invert(1) hue-rotate(180deg)"],["Chaud","saturate(1.5) sepia(.25) hue-rotate(-15deg)"],["Cyber","contrast(1.4) saturate(2.5) hue-rotate(180deg)"],["Rêve","blur(1.5px) brightness(1.2) saturate(1.6)"],["Inversé","invert(1)"],["Chaos","hue-rotate(120deg) saturate(3) contrast(1.3)"],["Dramatique","grayscale(.6) contrast(1.6) brightness(.85)"],["Soleil","sepia(.6) saturate(2) brightness(1.15)"],["Glace","hue-rotate(170deg) saturate(1.5) brightness(1.1)"],["Toxique","hue-rotate(90deg) saturate(3) contrast(1.2)"]];
const C={face:"user",flash:0,mir:1,f:0},vid=$("cam-video");
$("cam-frame").insertAdjacentHTML("beforeend",'<div id="cam-fx"></div><div id="cam-tools"><button id="ct-flip" title="Caméra avant/arrière">🔄</button><button id="ct-flash" title="Flash">⚡</button><button id="ct-mir" title="Miroir">🪞</button></div><div id="cam-filters">'+FIL.map((f,i)=>`<button data-i="${i}">${f[0]}</button>`).join("")+"</div>");
const torch=async on=>{try{await vid.srcObject.getVideoTracks()[0].applyConstraints({advanced:[{torch:on}]});return 1}catch(e){return 0}};
function look(){vid.style.transform=C.face==="user"&&C.mir?"scaleX(-1)":"";vid.style.filter=FIL[C.f][1];$("ct-flash").classList.toggle("on",!!C.flash);$("ct-mir").classList.toggle("on",!!C.mir);document.querySelectorAll("#cam-filters button").forEach(b=>b.classList.toggle("on",+b.dataset.i===C.f))}
function stopCam(){const s=vid.srcObject;s&&s.getTracks().forEach(t=>t.stop());vid.srcObject=null;W.camStream=null}
async function startCam(){
  stopCam();
  try{
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:C.face,width:{ideal:1280},height:{ideal:1280}},audio:false});
    W.camStream=s;vid.srcObject=s;vid.style.display="block";$("cam-placeholder").style.display="none";look();
    if(C.flash&&C.face==="environment"&&!await torch(true))T("Flash arrière indisponible sur cet appareil");
  }catch(e){T("Caméra non disponible")}
}
$("ct-flip").onclick=()=>{C.face=C.face==="user"?"environment":"user";vid.style.display==="block"?startCam():look()};
$("ct-flash").onclick=async()=>{C.flash=!C.flash;look();if(C.face==="environment"){if(vid.srcObject&&!await torch(!!C.flash)&&C.flash)T("Flash arrière indisponible sur cet appareil")}else T(C.flash?"Flash écran activé ⚡":"Flash désactivé")};
$("ct-mir").onclick=()=>{C.mir=!C.mir;look()};
$("cam-filters").onclick=e=>{const i=e.target.dataset.i;if(i!=null){C.f=+i;look()}};
look();
W.handleShutter=async()=>{
  if(!W.camGroup)return T("Rejoins un groupe d'abord !");
  if(vid.style.display==="none")return startCam();
  const fx=$("cam-fx");
  if(C.flash&&C.face==="user"){fx.classList.add("on");await new Promise(r=>setTimeout(r,350))}
  const c=document.createElement("canvas");c.width=vid.videoWidth||480;c.height=vid.videoHeight||640;const x=c.getContext("2d");
  if(FIL[C.f][1])x.filter=FIL[C.f][1];
  if(C.face==="user"&&C.mir){x.translate(c.width,0);x.scale(-1,1)}
  x.drawImage(vid,0,0);fx.classList.remove("on");
  const p=$("cam-preview");p.src=c.toDataURL("image/jpeg",.85);p.style.display="block";vid.style.display="none";
  $("cam-taken-overlay").style.display="flex";$("shutter-wrap").style.display="none";$("retake-wrap").style.display="block";$("confirm-wrap").style.display="block";
  W.photoTaken=true;if(C.flash&&C.face==="environment")await torch(false);stopCam();
};

// ───── Personnage SVG (tout est dessiné au même repère : parfaitement aligné)
const SEP="\u2063",RR=n=>Math.floor(Math.random()*n);
const COL=["FFB36B","F4D0A0","C68642","8D5524","FFD1DC","B28DFF","7DF9FF","9BE564","FF6B6B","FFE135","E0E0E0","6C757D"];
const OPT={r:[["_","Sans"],["cat","Chat"],["bunny","Lapin"],["bear","Ours"],["fox","Renard"],["elf","Elfe"],["devil","Diable"],["mouse","Souris"]],e:[["dots","Ronds"],["happy","Contents"],["wink","Clin d'œil"],["sleepy","Fatigués"],["hearts","Cœurs"]],m:[["smile","Sourire"],["grin","Grand sourire"],["cat","Chat"],["oh","Surpris"],["_","Aucune"]],h:[["_","Aucun"],["crown","Couronne"],["beanie","Bonnet"],["cap","Casquette"],["top","Haut-de-forme"],["party","Fête"],["bow","Nœud"],["flower","Fleur"],["halo","Auréole"]],g:[["_","Aucunes"],["round","Rondes"],["sun","Soleil"],["heart","Cœur"],["star","Étoile"]],x:[["_","Aucun"],["blush","Joues roses"],["freckles","Taches"],["stache","Moustache"],["phones","Casque"],["whisk","Moustaches"],["star","Étoile"]]};
const STAR="M0 -13 L4 -4 L13 -4 L6 2 L8 12 L0 6 L-8 12 L-6 2 L-13 -4 L-4 -4Z",HEART="M0 -2 C-4 -8 -11 -2 0 7 C11 -2 4 -8 0 -2Z";
function svgAv(P){
  const [,c,r,e,m,h,g,x]=P,fc="#"+c,dk="#2b2b3a";
  const EA={cat:`<path d="M20 44 L22 8 L48 28Z" fill="${fc}"/><path d="M80 44 L78 8 L52 28Z" fill="${fc}"/><path d="M26 36 L27 18 L40 29Z M74 36 L73 18 L60 29Z" fill="#ffb6c8"/>`,bunny:`<ellipse cx="34" cy="8" rx="9" ry="22" fill="${fc}"/><ellipse cx="66" cy="8" rx="9" ry="22" fill="${fc}"/><ellipse cx="34" cy="10" rx="4" ry="15" fill="#ffb6c8"/><ellipse cx="66" cy="10" rx="4" ry="15" fill="#ffb6c8"/>`,bear:`<circle cx="24" cy="30" r="13" fill="${fc}"/><circle cx="76" cy="30" r="13" fill="${fc}"/><circle cx="24" cy="30" r="6" fill="#ffb6c8"/><circle cx="76" cy="30" r="6" fill="#ffb6c8"/>`,fox:`<path d="M18 46 L24 2 L50 26Z" fill="#ff7a2f"/><path d="M82 46 L76 2 L50 26Z" fill="#ff7a2f"/><path d="M26 34 L28 14 L40 28Z M74 34 L72 14 L60 28Z" fill="#fff"/>`,elf:`<path d="M20 52 L-6 38 L22 66Z" fill="${fc}"/><path d="M80 52 L106 38 L78 66Z" fill="${fc}"/>`,devil:`<path d="M28 30 L22 4 L44 22Z" fill="#e53935"/><path d="M72 30 L78 4 L56 22Z" fill="#e53935"/>`,mouse:`<circle cx="22" cy="30" r="15" fill="${fc}"/><circle cx="78" cy="30" r="15" fill="${fc}"/><circle cx="22" cy="30" r="9" fill="#ffb6c8"/><circle cx="78" cy="30" r="9" fill="#ffb6c8"/>`}[r]||"";
  const E={dots:`<circle cx="37" cy="54" r="4.5" fill="${dk}"/><circle cx="63" cy="54" r="4.5" fill="${dk}"/><circle cx="38.5" cy="52.5" r="1.4" fill="#fff"/><circle cx="64.5" cy="52.5" r="1.4" fill="#fff"/>`,happy:`<path d="M30 57 Q37 47 44 57M56 57 Q63 47 70 57" stroke="${dk}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,wink:`<circle cx="37" cy="54" r="4.5" fill="${dk}"/><path d="M56 55 Q63 49 70 55" stroke="${dk}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,sleepy:`<path d="M31 55 H43M57 55 H69" stroke="${dk}" stroke-width="3.5" stroke-linecap="round"/>`,hearts:`<path d="${HEART}" fill="#ff3b6b" transform="translate(37 54)"/><path d="${HEART}" fill="#ff3b6b" transform="translate(63 54)"/>`}[e]||"";
  const M={smile:`<path d="M41 69 Q50 78 59 69" stroke="${dk}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,grin:`<path d="M38 67 Q50 86 62 67Z" fill="#7a1f2b"/><path d="M44 75 Q50 80 56 75 Q50 72 44 75Z" fill="#ff8aa0"/>`,cat:`<path d="M42 71 Q46 77 50 71 Q54 77 58 71" stroke="${dk}" stroke-width="3" fill="none" stroke-linecap="round"/>`,oh:`<ellipse cx="50" cy="72" rx="5" ry="6.5" fill="#7a1f2b"/>`}[m]||"";
  const H={crown:`<path d="M28 30 L31 8 L41 20 L50 4 L59 20 L69 8 L72 30Z" fill="#FFD43B" stroke="#E0A800" stroke-width="2" stroke-linejoin="round"/>`,beanie:`<path d="M20 36 Q22 -4 50 -4 Q78 -4 80 36Z" fill="#FF3B8D"/><rect x="17" y="30" width="66" height="11" rx="5" fill="#ff7eb6"/><circle cx="50" cy="-6" r="7" fill="#FFE135"/>`,cap:`<path d="M20 36 Q24 6 50 6 Q76 6 80 36Z" fill="#38BDF8"/><path d="M58 34 H96 Q96 44 58 42Z" fill="#1d8fc9"/>`,top:`<rect x="34" y="-6" width="32" height="34" rx="2" fill="#222"/><rect x="22" y="26" width="56" height="8" rx="4" fill="#222"/><rect x="34" y="18" width="32" height="6" fill="#FF3B8D"/>`,party:`<path d="M50 -12 L32 34 H68Z" fill="#8B5CF6"/><path d="M40 16 H60M36 26 H64" stroke="#FFE135" stroke-width="3"/><circle cx="50" cy="-12" r="6" fill="#FFE135"/>`,bow:`<g transform="translate(70 26)"><path d="M0 0 L-18 -11 V11Z M0 0 L18 -11 V11Z" fill="#FF3B8D"/><circle r="5" fill="#c2185b"/></g>`,flower:`<g transform="translate(68 28)">${[0,72,144,216,288].map(a=>`<circle cx="0" cy="-9" r="7" fill="#ff9ecd" transform="rotate(${a})"/>`).join("")}<circle r="5" fill="#FFE135"/></g>`,halo:`<ellipse cx="50" cy="14" rx="24" ry="7" fill="none" stroke="#FFD43B" stroke-width="5"/>`}[h]||"";
  const G={round:`<g fill="rgba(255,255,255,.25)" stroke="${dk}" stroke-width="3"><circle cx="37" cy="54" r="12"/><circle cx="63" cy="54" r="12"/></g><path d="M49 54 H51" stroke="${dk}" stroke-width="3"/>`,sun:`<g fill="#111"><rect x="23" y="45" width="26" height="17" rx="7"/><rect x="51" y="45" width="26" height="17" rx="7"/></g><path d="M27 49 H36" stroke="#fff" stroke-opacity=".35" stroke-width="2"/>`,heart:`<g fill="#ff3b6b" stroke="#b01a44" stroke-width="2"><path transform="translate(37 53) scale(1.5)" d="${HEART}"/><path transform="translate(63 53) scale(1.5)" d="${HEART}"/></g>`,star:`<g fill="#FFD43B" stroke="#c99a00" stroke-width="2"><path transform="translate(37 54)" d="${STAR}"/><path transform="translate(63 54)" d="${STAR}"/></g>`}[g]||"";
  const X={blush:`<circle cx="28" cy="66" r="6" fill="#ff7aa8" opacity=".55"/><circle cx="72" cy="66" r="6" fill="#ff7aa8" opacity=".55"/>`,freckles:`<g fill="#a0522d" opacity=".7"><circle cx="30" cy="64" r="1.6"/><circle cx="35" cy="67" r="1.6"/><circle cx="26" cy="68" r="1.6"/><circle cx="70" cy="64" r="1.6"/><circle cx="65" cy="67" r="1.6"/><circle cx="74" cy="68" r="1.6"/></g>`,stache:`<path d="M36 66 Q43 60 50 65 Q57 60 64 66 Q57 73 50 68 Q43 73 36 66Z" fill="#5a3825"/>`,phones:`<path d="M16 58 Q14 14 50 14 Q86 14 84 58" stroke="#333" stroke-width="6" fill="none"/><rect x="9" y="50" width="14" height="24" rx="6" fill="#FF3B8D"/><rect x="77" y="50" width="14" height="24" rx="6" fill="#FF3B8D"/>`,whisk:`<path d="M10 62 H30M10 70 L30 68M90 62 H70M90 70 L70 68" stroke="${dk}" stroke-width="2.5" stroke-linecap="round"/>`,star:`<path transform="translate(74 68) scale(.8)" d="${STAR}" fill="#FFD43B" stroke="#c99a00" stroke-width="2"/>`}[x]||"";
  return `<svg class="av2s" viewBox="-12 -16 124 124" xmlns="http://www.w3.org/2000/svg">${EA}<circle cx="50" cy="58" r="34" fill="${fc}"/>${X}${E}${M}${G}${H}</svg>`;
}
const avHTML=a=>{const P=String(a||"").split(SEP);return P[0]==="B"&&P.length===8?`<span class="av2">${svgAv(P)}</span>`:`<span class="av2">${P[0]}</span>`};
const RE=new RegExp("^[^\\s"+SEP+"]+("+SEP+"[^\\s"+SEP+"]+){4,7}$");
function dress(root){
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),L=[];
  while(w.nextNode()){const n=w.currentNode;if(n.parentElement&&RE.test(n.nodeValue.trim())&&!n.parentElement.closest(".av2,.av-prev,script,style,textarea"))L.push(n)}
  L.forEach(n=>{const h=avHTML(n.nodeValue.trim()),p=n.parentElement;if(p.childNodes.length===1)p.innerHTML=h;else{const t=document.createElement("span");t.innerHTML=h;n.replaceWith(t)}});
}
new MutationObserver(m=>m.forEach(r=>{r.addedNodes.forEach(n=>n.nodeType===1?dress(n):n.parentElement&&dress(n.parentElement));if(r.type==="characterData"&&r.target.parentElement)dress(r.target.parentElement)})).observe(document.body,{childList:true,subtree:true,characterData:true});
dress(document.body);
function builder(anchor,init,onChange){
  let st=String(init||"").split(SEP).length===8?String(init).split(SEP):["B","FFB36B","cat","dots","smile","_","_","_"];
  const KEYS=[["r","OREILLES",2],["e","YEUX",3],["m","BOUCHE",4],["h","TÊTE",5],["g","LUNETTES",6],["x","EXTRA",7]],root=document.createElement("div");
  root.innerHTML='<div class="inp-label">TON PERSONNAGE</div><div class="av-prev"></div><div class="lvl"><button data-act="rnd">🎲 Au hasard</button></div><div class="inp-label">COULEUR</div><div class="swg">'+COL.map(c=>`<i data-c="${c}" style="background:#${c}"></i>`).join("")+"</div>"+KEYS.map(([k,l])=>`<div class="inp-label">${l}</div><div class="lvl" data-k="${k}">${OPT[k].map(([v,n])=>`<button data-v="${v}">${n}</button>`).join("")}</div>`).join("");
  anchor.after(root);
  const pv=root.querySelector(".av-prev"),draw=f=>{pv.innerHTML=avHTML(st.join(SEP));root.querySelectorAll(".swg i").forEach(i=>i.classList.toggle("on",i.dataset.c===st[1]));KEYS.forEach(([k,,i])=>root.querySelectorAll(`[data-k=${k}] button`).forEach(b=>b.classList.toggle("on",b.dataset.v===st[i])));f&&onChange(st.join(SEP))};
  root.onclick=e=>{const c=e.target.dataset.c,b=e.target.closest("button");if(c){st[1]=c;draw(1);return}if(!b)return;
    if(b.dataset.act==="rnd"){st=["B",COL[RR(COL.length)],...KEYS.map(([k])=>OPT[k][RR(OPT[k].length)][0])];draw(1);return}
    const g=b.parentElement.dataset.k;if(g){st[KEYS.find(k=>k[0]===g)[2]]=b.dataset.v;draw(1)}};
  draw(!!onChange.fire);
  return{set:v=>{if(String(v||"").split(SEP).length===8){st=String(v).split(SEP);draw(0)}},rnd:()=>root.querySelector("[data-act=rnd]").click()};
}
{const r=v=>W.selAv=v,e=v=>W.epAv=v;r.fire=1;const rb=builder($("av-grid"),"",r);W.editB=builder($("ep-av-grid"),"",e);$("av-grid").style.display=$("ep-av-grid").style.display="none";rb.rnd()}

// ───── Chat RÉEL : amis par pseudo, messages privés, chat de groupe, vocaux
const TPL_OWNER="";   // ← (facultatif) ID d'un 2e modèle EmailJS réservé à tes alertes
const BUG_MAIL="julianpratrousseau@icloud.com";   // ← mets ton email ici pour recevoir les bugs par mail
let chats=[],cvUnsub=null,cur=null,listUnsub=null,lastErr="",seenChats=0;
addEventListener("error",e=>lastErr=(e.message||"")+" @"+String(e.filename||"").split("/").pop()+":"+e.lineno);
addEventListener("unhandledrejection",e=>lastErr=String(e.reason?.code||e.reason?.message||e.reason));
function stopChats(){mineStop();seenChats=0;inboxStop();listUnsub&&listUnsub();listUnsub=null;cvUnsub&&cvUnsub();chats=[];cur=null;$("cv")?.classList.remove("on");try{W.renderConvList()}catch(e){}}
function watchChats(){
  listUnsub&&listUnsub();
  listUnsub=onSnapshot(query(collection(db,"chats"),where("members","array-contains",W.U.uid)),s=>{chats=s.docs.map(d=>({id:d.id,...d.data()}));s.docChanges().forEach(ch=>{const d=ch.doc.data();if(ch.type==="added"&&seenChats&&d.status==="pending"&&d.from!==W.U.uid)notify((d.profiles?.[d.from]?.name||"Quelqu'un")+" t'a envoyé une demande d'ami")});seenChats=1;W.renderConvList();W.updateStats()},e=>console.error(e));
}
W.renderConvList=()=>{
  const fb=$("friends-bar");fb&&(fb.style.display="none");
  if(!W.U){$("conv-items").innerHTML="";return}
  const bl=W.U.blocked||[],L=[];
  gall.forEach(g=>L.push({kind:"grp",g,av:g.emoji||"🔥",title:(g.emoji||"🔥")+" "+g.name,sub:g.members.length+" membre(s) · chat du groupe",ref:["groups",g.code]}));
  chats.forEach(c=>{
    const o=c.members.find(m=>m!==W.U.uid);if(bl.includes(o))return;
    const p=c.profiles?.[o]||{},st=c.status||"accepted";
    L.push({kind:st==="pending"?(c.from===W.U.uid?"wait":"req"):"dm",other:o,title:p.name||p.pseudo||"Ami",av:p.avatar,sub:"@"+(p.pseudo||""),ref:["chats",c.id]});
  });
  L.sort((a,b)=>(b.kind==="req")-(a.kind==="req"));W._L=L;inboxSync(L);
  $("conv-items").innerHTML=L.length?L.map((c,i)=>{const u=unread[c.ref.join("/")]||0;
    return `<div class="cv-row${c.kind==="req"?" req":""}" data-i="${i}"><div class="cv-av">${esc(c.av||"👥")}</div><div style="flex:1;min-width:0"><div class="cv-t">${esc(c.title)}</div><div class="cv-s">${c.kind==="req"?"veut devenir ton ami":c.kind==="wait"?"demande envoyée · en attente ⏳":esc(c.sub)}</div></div>${u?`<b class="bd2">${u>9?"9+":u}</b>`:""}${c.kind==="req"?`<button class="rq ok" data-a="ok">Accepter</button><button class="rq no" data-a="no">✕</button>`:""}</div>`}).join(""):'<div class="empty">Aucune conversation.<br>Appuie sur « + Ami » ou « + Groupe » en haut.</div>';
};
$("conv-items").onclick=async e=>{
  const r=e.target.closest(".cv-row");if(!r)return;const c=W._L[+r.dataset.i],a=e.target.dataset.a;
  if(a==="ok"){try{await updateDoc(doc(db,"chats",c.ref[1]),{status:"accepted"});T("Ami accepté 🎉")}catch(x){err(x)}return}
  if(a==="no"){try{await deleteDoc(doc(db,"chats",c.ref[1]));T("Demande refusée")}catch(x){err(x)}return}
  if(c.kind==="req")return T("Accepte ou refuse la demande");if(c.kind==="wait")return T("En attente de sa réponse ⏳");openCv(c);
};
document.body.insertAdjacentHTML("beforeend",'<div id="cv"><div class="cv-h"><button id="cv-back">←</button><div id="cv-title"></div></div><div id="cv-msgs"></div><div class="cv-bar"><input id="cv-inp" maxlength="1000" placeholder="Message…" autocomplete="off"><button id="cv-mic">🎙\uFE0F</button><button id="cv-send">📨</button></div></div>');
const COLS=Array.from({length:20},(_,i)=>"hsl("+(i*18+8)+",78%,64%)");
const pickColor=used=>{const f=COLS.filter(c=>!used.includes(c)),p=f.length?f:COLS;return p[RR(p.length)]};
const hashColor=u=>"hsl("+([...String(u)].reduce((a,c)=>(a*31+c.charCodeAt(0))|0,7)%360+360)%360+",75%,65%)";
const nickIn=(g,u)=>(g&&g.nicks&&g.nicks[u])||(g&&g.profiles&&g.profiles[u]&&g.profiles[u].name)||"Membre";
const gcolor=u=>(cur&&cur.g&&cur.g.colors&&cur.g.colors[u])||hashColor(u);
const unread={};let gall=[];
function drawMsgs(L){
  const b=$("cv-msgs"),end=b.scrollHeight-b.scrollTop-b.clientHeight<140||(L.length&&L[L.length-1].by===W.U.uid),bl=W.U.blocked||[];
  let last="",prev=null;L=L.filter(m=>!bl.includes(m.by));
  b.innerHTML=L.map(m=>{
    const d=new Date(m.at),dk=d.toDateString(),me=m.by===W.U.uid;let h="";
    if(dk!==last){last=dk;h+=`<div class="cv-day">${new Date().toDateString()===dk?"Aujourd'hui":d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}</div>`}
    const first=!prev||prev.by!==m.by||dk!==new Date(prev.at).toDateString();prev=m;
    const col=!me&&cur.kind==="grp"?gcolor(m.by):"",rc={};Object.values(m.r||{}).forEach(e=>rc[e]=(rc[e]||0)+1);
    const react=Object.keys(rc).length?`<div class="cv-r">${Object.entries(rc).map(([e,n])=>`<i>${e}${n>1?" "+n:""}</i>`).join("")}</div>`:"";
    const who=me||!first?"":`<div class="cv-who"${col?` style="color:${col}"`:""}>${esc(cur.kind==="grp"?nickIn(cur.g,m.by):m.n)}</div>`;
    return h+`<div class="cv-m${me?" me":""}${first?" f":""}" data-id="${m.id}"${col?` style="--mc:${col}"`:""}>${who}${m.i?`<img class="cv-img" src="${m.i}" alt="">`:""}${m.a?`<audio controls preload="none" src="${m.a}"></audio>`:m.t?esc(m.t):""}<span>${d.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</span>${react}</div>`}).join("")||'<div class="empty">Dis bonjour 👋</div>';
  W._msgs=L;if(end)b.scrollTop=b.scrollHeight;
}
function openCv(c){
  if(!c)return;if("Notification"in window&&Notification.permission==="default")Notification.requestPermission();
  cur=c;cvUnsub&&cvUnsub();$("cv").classList.add("on");$("cv-title").textContent=c.title;$("cv-msgs").innerHTML="";markRead(c);
  cvUnsub=onSnapshot(query(collection(db,...c.ref,"msgs"),orderBy("at","asc"),limit(200)),s=>{drawMsgs(s.docs.map(d=>({id:d.id,...d.data()})));markRead(c)},e=>err(e));
}
function markRead(c){const k=c.ref.join("/");localStorage["booms_rd_"+k]=Date.now();if(unread[k]){unread[k]=0;badgeUpdate();W.renderConvList()}}
function badgeUpdate(){
  const n=Object.values(unread).reduce((a,b)=>a+b,0);
  try{n?navigator.setAppBadge&&navigator.setAppBadge(n):navigator.clearAppBadge&&navigator.clearAppBadge()}catch(e){}
  const nb=[...$("nav").children].find(c=>(c.getAttribute("onclick")||"").includes("'chat'"));
  if(nb){let bd=nb.querySelector(".bd");if(!bd){bd=document.createElement("b");bd.className="bd";nb.appendChild(bd)}bd.textContent=n>9?"9+":n;bd.style.display=n?"":"none"}
}

async function send(data){if(!cur)return;try{await addDoc(collection(db,...cur.ref,"msgs"),{by:W.U.uid,n:W.U.name,at:Date.now(),...data});pushMsg(cur,data.t||(data.a?"🎙️ vocal":data.i?"📷 photo":""))}catch(x){err(x)}}
$("cv-back").onclick=()=>{$("cv").classList.remove("on");cvUnsub&&cvUnsub();cur=null};
$("cv-send").onclick=()=>{const t=$("cv-inp").value.trim();if(!t)return;$("cv-inp").value="";send({t})};
$("cv-inp").onfocus=()=>document.body.classList.add("kb");$("cv-inp").onblur=()=>setTimeout(()=>document.body.classList.remove("kb"),150);
$("cv-inp").onkeydown=e=>{if(e.key==="Enter")$("cv-send").click()};
let rec=null,chunks=[],t0=0,tm;
$("cv-mic").onclick=async()=>{
  if(rec){rec.state==="recording"&&rec.stop();return}
  try{
    const st=await navigator.mediaDevices.getUserMedia({audio:true}),mt=["audio/webm;codecs=opus","audio/mp4","audio/webm"].find(t=>MediaRecorder.isTypeSupported(t));
    rec=new MediaRecorder(st,{mimeType:mt,audioBitsPerSecond:24000});chunks=[];t0=Date.now();
    rec.ondataavailable=e=>chunks.push(e.data);
    rec.onstop=()=>{clearInterval(tm);st.getTracks().forEach(t=>t.stop());const d=Date.now()-t0,ty=rec.mimeType;rec=null;$("cv-mic").classList.remove("rec");$("cv-mic").textContent="🎙\uFE0F";
      if(d<700)return;const fr=new FileReader();fr.onload=()=>send({a:fr.result,d:Math.round(d/1e3)});fr.readAsDataURL(new Blob(chunks,{type:ty}))};
    rec.start();$("cv-mic").classList.add("rec");
    tm=setInterval(()=>{const q=Math.round((Date.now()-t0)/1e3);$("cv-mic").textContent="⏹ "+q+"s";if(q>=45&&rec&&rec.state==="recording")rec.stop()},500);
  }catch(e){T("Micro refusé : autorise-le dans le navigateur")}
};
// ajouter un ami par pseudo
$("modal-add-friend").querySelector(".modal-box").innerHTML='<div class="modal-title">➕ Ajouter un ami</div><div class="modal-sub">Entre son pseudo exact (sans @)</div><input class="modal-inp" id="af-inp" placeholder="pseudo" maxlength="20" autocapitalize="off"><button class="btn btn-or btn-fw" id="af-go">Ajouter et discuter</button><button class="btn btn-gh btn-fw" onclick="closeModal(\'modal-add-friend\')">Annuler</button>';
$("af-go").onclick=async()=>{
  const p=$("af-inp").value.trim().replace(/^@/,"").toLowerCase();if(!p)return;
  try{
    const s=await getDoc(doc(db,"pseudos",p));if(!s.exists())return T("Aucun utilisateur avec ce pseudo");
    const o=s.data();if(o.uid===W.U.uid)return T("C'est toi 😄");
    const id=[W.U.uid,o.uid].sort().join("_"),r=doc(db,"chats",id);
    const ex=await getDoc(r);
    if(!ex.exists()){await setDoc(r,{members:[W.U.uid,o.uid].sort(),profiles:{[W.U.uid]:{name:W.U.name,avatar:W.U.avatar,pseudo:W.U.pseudo},[o.uid]:{name:o.name||p,avatar:o.avatar||"🐺",pseudo:p}},status:"pending",from:W.U.uid,createdAt:Date.now()});W.closeModal("modal-add-friend");$("af-inp").value="";return T("Demande envoyée à "+(o.name||p)+" ✉️ Elle doit l'accepter.",5000)}
    const d=ex.data();W.closeModal("modal-add-friend");
    if(d.status==="pending")return T(d.from===W.U.uid?"Demande déjà envoyée, en attente ⏳":"Cette personne t'a envoyé une demande : accepte-la dans la liste des chats ✅",5000);
    $("af-inp").value="";openCv({kind:"dm",title:o.name||p,ref:["chats",id]});
  }catch(x){err(x)}
};

// ───── Signaler un bug
document.body.insertAdjacentHTML("beforeend",'<div class="modal" id="modal-bug" onclick="if(event.target===this)closeModal(\'modal-bug\')"><div class="modal-box"><div class="modal-title">🐞 Signaler un bug</div><div class="modal-sub">Explique ce qui ne marche pas</div><textarea class="modal-inp" id="bug-t" rows="4" maxlength="1500" placeholder="Ex : le bouton … ne répond pas" style="border-radius:20px;resize:none"></textarea><button class="btn btn-or btn-fw" id="bug-go">Envoyer</button><button class="btn btn-gh btn-fw" id="bug-mail">📧 Envoyer par email</button></div></div>');
const bugInfo=()=>$("bug-t").value.trim()+"\n\n— "+navigator.userAgent.slice(0,120)+"\n— dernière erreur : "+(lastErr||"aucune");
$("bug-go").onclick=async()=>{const m=$("bug-t").value.trim();if(!m)return T("Décris le bug d'abord");
  try{await addDoc(collection(db,"bugs"),{uid:W.U.uid,msg:m,ua:navigator.userAgent.slice(0,200),err:lastErr.slice(0,300),at:Date.now()});mailEJS(BUG_MAIL,W.U.name,W.U.pseudo,"🐞 BUG : "+m+" | erreur : "+(lastErr||"aucune"));$("bug-t").value="";W.closeModal("modal-bug");T("Merci ! Bug envoyé 🐞")}catch(x){err(x)}};
$("bug-mail").onclick=()=>BUG_MAIL?location.href="mailto:"+BUG_MAIL+"?subject="+encodeURIComponent("Bug Boom's")+"&body="+encodeURIComponent(bugInfo()):T("Pas d'email configuré dans boom-v2.js (BUG_MAIL)");
document.querySelector('#screen-profile [onclick="BoomDelete()"]').insertAdjacentHTML("beforebegin",row("🐞","Signaler un bug","openModal('modal-bug')"));

// ───── Fond d'écran modifiable (presets, 4 couleurs, motif, ta photo)
{
  const BG={"Boom's":["#FF6B35","#8B5CF6","#FF3B8D","#38BDF8"],Aurore:["#22D3A5","#38BDF8","#8B5CF6","#FF3B8D"],Coucher:["#FF6B35","#FF3B8D","#FFE135","#8B5CF6"],Océan:["#38BDF8","#2563EB","#22D3A5","#8B5CF6"],Néon:["#FF00E5","#00F0FF","#7CFF00","#FFE135"],Nuit:["#1e3a8a","#4c1d95","#0f172a","#7e22ce"],Fraise:["#FF3B8D","#FF6B35","#FFE135","#FF3B8D"],Forêt:["#22D3A5","#16a34a","#38BDF8","#FFE135"],Galaxie:["#8B5CF6","#1e3a8a","#FF00E5","#38BDF8"],Bonbon:["#FF9ECD","#B28DFF","#7DF9FF","#FFD6A5"],Lave:["#ff2e00","#ff9100","#7a0000","#FF3B8D"],Menthe:["#22D3A5","#a7f3d0","#38BDF8","#e0f2fe"],Minuit:["#0f172a","#1e1b4b","#312e81","#4c1d95"],Sakura:["#ffb7d5","#ff7eb6","#c084fc","#fda4af"]},DEF=BG["Boom's"];
  const PAT=[["dots","🎉 Confettis"],["stars","⭐ Étoiles"],["bubbles","🫧 Bulles"],["none","∅ Rien"]],ANI=[["calm","🌊 Douce"],["fast","⚡ Rapide"],["wave","🌀 Tourbillon"],["pulse","💓 Pulsation"],["off","⏸ Aucune"]];
  $("sw").insertAdjacentHTML("afterend",'<div class="inp-label" style="margin-top:14px">FOND D\'ÉCRAN</div><div class="bgp">'+Object.keys(BG).map(k=>`<button data-k="${k}" style="background:linear-gradient(135deg,${BG[k][0]},${BG[k][1]},${BG[k][2]})">${k}</button>`).join("")+'</div><div class="inp-label">TES 4 COULEURS</div><div class="bgc">'+[0,1,2,3].map(i=>`<input type="color" data-i="${i}">`).join("")+'</div><div class="inp-label">MOTIF</div><div class="lvl" id="patp">'+PAT.map(([k,l])=>`<button data-k="${k}">${l}</button>`).join("")+'</div><div class="inp-label">ANIMATION DU FOND</div><div class="lvl" id="animp">'+ANI.map(([k,l])=>`<button data-k="${k}">${l}</button>`).join("")+'</div><div class="inp-label">TA PHOTO EN FOND</div><div class="lvl"><button id="bg-up">🖼️ Choisir une photo</button><button id="bg-rm">✖ Retirer</button></div><input type="file" id="bg-file" accept="image/*" hidden>');
  const sync=()=>{document.querySelectorAll(".bgc input").forEach((n,i)=>n.value=(S.g||DEF)[i]);document.querySelectorAll("#patp button").forEach(b=>b.classList.toggle("on",b.dataset.k===(S.pat||"dots")));document.querySelectorAll("#animp button").forEach(b=>b.classList.toggle("on",b.dataset.k===(S.anim||"calm")))};
  document.querySelector(".bgp").onclick=e=>{const k=e.target.dataset.k;if(k){S.g=[...BG[k]];saveSet();sync()}};
  document.querySelector(".bgc").oninput=e=>{const i=e.target.dataset.i;if(i!=null){S.g=[...(S.g||DEF)];S.g[i]=e.target.value;saveSet()}};
  $("patp").onclick=e=>{const k=e.target.dataset.k;if(k){S.pat=k;saveSet();sync()}};
  $("animp").onclick=e=>{const k=e.target.dataset.k;if(k){S.anim=k;saveSet();sync()}};
  $("bg-up").onclick=()=>$("bg-file").click();
  $("bg-rm").onclick=()=>{delete S.img;saveSet()};
  $("bg-file").onchange=e=>{const f=e.target.files[0];if(!f)return;const im=new Image();im.onload=()=>{const k=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=im.width*k;c.height=im.height*k;c.getContext("2d").drawImage(im,0,0,c.width,c.height);try{S.img=c.toDataURL("image/jpeg",.7);saveSet();T("Fond changé 🖼️")}catch(x){T("Photo trop lourde")}};im.src=URL.createObjectURL(f)};
  sync();
}

// ───── Jeux : joueurs ajoutés par toi, action/vérité à niveaux
{
  const PK="booms_players";W.players.length=0;
  try{JSON.parse(localStorage.getItem(PK)||"[]").forEach(p=>W.players.push(p))}catch(e){}
  ["addPlayer","removePlayer"].forEach(f=>{const o=W[f];W[f]=(...a)=>{o(...a);localStorage.setItem(PK,JSON.stringify(W.players))}});
  document.querySelector("#screen-games .sh")?.insertAdjacentHTML("afterend",'<button class="btn btn-or btn-fw" style="margin:0 16px 12px;width:calc(100% - 32px)" onclick="openPlayerModal()">👥 Qui joue ? Ajoute les prénoms</button>');
  const TT={hot:["Quelle est la chose la plus gênante que tu aies envoyée à la mauvaise personne ?","Qui dans cette pièce t'énerve le plus, et pourquoi ?","Quel est le mensonge que tu racontes le plus souvent ?","Quelle personne de ton entourage voudrais-tu bloquer sans oser ?","Qu'as-tu déjà dit sur quelqu'un dans son dos que tu regrettes ?","Quelle est ta pire honte devant toute une classe ?","Si tu devais éliminer quelqu'un du groupe, ce serait qui ?","Quel est ton plus gros secret que personne ici ne connaît ?"],
   ext:["Quelle est la plus grosse bêtise dont tu n'as jamais été puni(e) ?","Dis quelque chose de vraiment sincère à chaque personne du groupe.","Quelle est ta plus grande peur que tu n'avoues jamais ?","Qui du groupe trouves-tu le moins fiable ?","As-tu déjà trahi un secret ? Lequel ?","Quel est le truc le plus fou que tu aies fait pour quelqu'un que tu appréciais ?","Quelle est la chose que tu regrettes le plus ?","Quelle personne ici te surprend le plus en mal ou en bien ?"]},
  TD={hot:["Appelle un contact au hasard et chante-lui Joyeux anniversaire.","Laisse le groupe choisir ta photo de profil pendant 1 heure.","Fais 20 pompes ou 1 minute de planche.","Imite quelqu'un du groupe jusqu'à ce qu'on devine qui.","Parle avec un accent ridicule pendant 3 tours.","Envoie un vocal où tu cries ton prénom à un ami.","Fais un défilé de mode avec ce que tu trouves dans la pièce.","Avale une cuillère de moutarde ou de sauce piquante."],
   ext:["Danse sans musique pendant 1 minute devant tout le monde.","Laisse le groupe écrire un message (validé par toi) et l'envoyer à ton dernier contact.","Mange un mélange absurde choisi par le groupe (sauce + biscuit).","Fais une déclaration d'amour dramatique à un objet.","Reste muet pendant 5 tours, uniquement des gestes.","Parle uniquement en chantant pendant 2 minutes.","Fais ton plus grand cri de victoire au milieu de la pièce.","Raconte ta pire honte avec tous les détails, en jouant la scène."]};
  let lvl="mix";
  $("tod-panel").insertAdjacentHTML("afterbegin",'<div class="lvl">'+[["mix","🎲 Mix"],["cool","😇 Cool"],["hot","🌶️ Piquant"],["ext","🔥 Extrême"]].map(([k,l])=>`<button data-k="${k}" class="${k==="mix"?"on":""}">${l}</button>`).join("")+"</div>");
  document.querySelector(".lvl").onclick=e=>{const k=e.target.dataset.k;if(!k)return;lvl=k;document.querySelectorAll(".lvl button").forEach(b=>b.classList.toggle("on",b.dataset.k===k))};
  W.drawTOD=()=>{
    const d=W.todMode==="dare",base=d?W.TOD_DARE:W.TOD_TRUTH,ex=d?TD:TT,pool=lvl==="cool"?base:lvl==="hot"?ex.hot:lvl==="ext"?ex.ext:[...base,...ex.hot,...ex.ext];
    const who=W.players.length?W.players[Math.floor(Math.random()*W.players.length)]+" : ":"",el=$("tod-txt");
    el.style.opacity="0";setTimeout(()=>{el.textContent=who+pool[Math.floor(Math.random()*pool.length)];el.style.transition="opacity .3s";el.style.opacity="1"},150);
  };
}


// ───── Fonctions partagées
function closeCv(){$("cv")&&$("cv").classList.remove("on");cvUnsub&&cvUnsub();cvUnsub=null;cur=null}
function mailEJS(to,name,pseudo,msg){
  const E=W._EJS;if(!E||!to)return;
  const go=()=>{try{emailjs.init(E.pub);emailjs.send(E.svc,(to===BUG_MAIL&&TPL_OWNER)?TPL_OWNER:E.tpl,{to_email:to,prenom:name,pseudo,message:msg})}catch(e){console.error(e)}};
  if(W.emailjs)return go();
  const sc=document.createElement("script");sc.src="https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js";sc.onload=go;document.head.appendChild(sc);
}

// ───── Navigation dans l'ordre : Profil · Musique · Photos (milieu) · Chats · Jeux
{const n=$("nav");["games","playlist","camera","chat","profile"].forEach(k=>{const e=[...n.children].find(c=>(c.getAttribute("onclick")||"").includes("'"+k+"'"));e&&n.appendChild(e)})}

// ───── Flammes (jours d'affilée avec une photo envoyée)
const day=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
function flameN(){const u=W.U||{};return u.last===day(new Date())||u.last===day(new Date(Date.now()-864e5))?u.streak||0:0}
function showFlame(){const f=$("flame");f&&(f.innerHTML=`🔥 <b>${flameN()}</b> <small>jour(s) d'affilée · envoie une photo par jour</small>`)}
async function bumpFlame(){
  const t=day(new Date());if(W.U.last===t)return;
  const n=(W.U.last===day(new Date(Date.now()-864e5))?(W.U.streak||0):0)+1;W.U.streak=n;W.U.last=t;showFlame();
  try{await setDoc(doc(db,"users",W.U.uid),{streak:n,last:t},{merge:true})}catch(e){}
}
$("screen-profile").querySelector(".prof-hero").insertAdjacentHTML("afterend",'<div id="flame" class="flame"></div>');

// ───── Tutoriel d'installation (écran d'accueil)
{
  const std=matchMedia("(display-mode: standalone)").matches||navigator.standalone,ua=navigator.userAgent,P=/iPhone|iPad|iPod/.test(ua)?"ios":/Android/.test(ua)?"android":"pc";
  const ST={ios:["Ouvre le site dans <b>Safari</b> (pas dans Chrome ni dans une autre appli)","Appuie sur le bouton <b>Partager ⬆️</b> (le carré avec une flèche, en bas de l'écran)","Fais défiler et appuie sur <b>« Sur l'écran d'accueil »</b>","Appuie sur <b>« Ajouter »</b> en haut à droite : l'icône Boom's apparaît ! 🎉"],android:["Ouvre le site dans <b>Chrome</b>","Appuie sur les <b>3 points ⋮</b> en haut à droite","Appuie sur <b>« Installer l'application »</b> (ou « Ajouter à l'écran d'accueil »)","Confirme avec <b>« Installer »</b> : l'icône Boom's apparaît ! 🎉"],pc:["Utilise <b>Chrome</b> ou <b>Edge</b>","À droite de la barre d'adresse, clique sur l'icône d'installation (un écran avec une flèche ⊕)","Clique sur <b>« Installer »</b>","Sinon : menu ⋯ → Applications → <b>« Installer ce site comme application »</b> 🎉"]},N={ios:"📱 iPhone",android:"🤖 Android",pc:"💻 PC / Mac"};
  document.body.insertAdjacentHTML("beforeend",'<div class="modal" id="modal-install" onclick="if(event.target===this)closeModal(\'modal-install\')"><div class="modal-box"><div class="modal-title">📲 Installer Boom\'s</div><div class="modal-sub">Pour l\'avoir sur ton écran d\'accueil comme une vraie appli</div><div class="lvl" id="in-tabs">'+Object.keys(N).map(k=>`<button data-k="${k}">${N[k]}</button>`).join("")+'</div><ol id="in-steps" class="in-steps"></ol><button class="btn btn-or btn-fw" id="inst-go" style="display:none">Installer en 1 clic</button><button class="btn btn-gh btn-fw" onclick="closeModal(\'modal-install\')">Compris !</button></div></div>');
  const show=k=>{document.querySelectorAll("#in-tabs button").forEach(b=>b.classList.toggle("on",b.dataset.k===k));$("in-steps").innerHTML=ST[k].map(t=>`<li>${t}</li>`).join("");$("inst-go").style.display=dp?"block":"none"};
  $("in-tabs").onclick=e=>{e.target.dataset.k&&show(e.target.dataset.k)};
  $("inst-go").onclick=()=>{dp&&(dp.prompt(),dp=null);W.closeModal("modal-install")};
  W.BoomInstall=()=>{show(P);W.openModal("modal-install")};
  W.autoInstall=()=>{if(!std&&!localStorage.booms_inst){localStorage.booms_inst=1;W.BoomInstall()}};
}

// ───── Protection des photos (le web ne peut pas détecter une vraie capture d'écran)
{
  const sh=on=>document.body.classList.toggle("shield",on);
  addEventListener("blur",()=>sh(1));addEventListener("focus",()=>setTimeout(()=>sh(0),400));
  document.addEventListener("visibilitychange",()=>sh(document.hidden));
  addEventListener("keydown",e=>{if(e.key==="PrintScreen"||(e.metaKey&&e.shiftKey&&["Digit3","Digit4","Digit5"].includes(e.code))||(e.key==="s"&&e.shiftKey&&e.metaKey)){sh(1);navigator.clipboard?.writeText("🔒 Boom's").catch(()=>{});setTimeout(()=>sh(0),2500)}});
  document.addEventListener("contextmenu",e=>{if(e.target.closest(".photo-cell"))e.preventDefault()});
}

// ───── Musique : vrai Spotify, lecture et contrôle dans le site (Premium)
let sp=null,spDev=null,spSt=null,spAt=0;
const fmt=ms=>{const t=Math.max(0,Math.floor(ms/1e3));return Math.floor(t/60)+":"+String(t%60).padStart(2,"0")};
const IC={play:'<path d="M8 5v14l11-7z"/>',pause:'<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>',next:'<path d="M6 5l10 7-10 7zM18 5h2v14h-2z"/>',prev:'<path d="M18 5L8 12l10 7zM4 5h2v14H4z"/>'};
const svg=(n,z=26)=>`<svg viewBox="0 0 24 24" fill="currentColor" width="${z}" height="${z}">${IC[n]}</svg>`;
{
  const P=$("screen-playlist");[...P.children].forEach(c=>{if(!c.classList.contains("sh"))c.style.display="none"});
  P.insertAdjacentHTML("beforeend",`<div id="mu"><div id="mu-off" class="mu-card"><div class="mu-big">🟢</div><b>Connecte Spotify</b><small>Il faut un compte Spotify Premium pour écouter dans le site</small><button class="btn btn-or btn-fw" onclick="connectSpotify()">Connecter Spotify</button></div><div id="mu-on" style="display:none"><div class="mu-card"><img id="mu-art" alt=""><div class="mu-t" id="mu-title">Rien en lecture</div><div class="mu-a" id="mu-artist">Cherche une musique ci-dessous</div><div class="mu-bar" id="mu-bar"><i id="mu-prog"></i></div><div class="mu-time"><span id="mu-cur">0:00</span><span id="mu-dur">0:00</span></div><div class="mu-ctl"><button id="mu-prev">${svg("prev")}</button><button id="mu-pp">${svg("play",30)}</button><button id="mu-next">${svg("next")}</button></div><input type="range" id="mu-vol" min="0" max="100" value="80"></div><div class="mu-search"><input id="mu-q" placeholder="Chercher un titre ou un artiste…"><button id="mu-go">🔍</button></div><div id="mu-res"></div><div class="inp-label" style="padding:0 16px;margin-top:14px">PLAYLIST DU GROUPE</div><div style="padding:6px 16px"><button class="btn btn-gh btn-fw" id="mu-playall">▶ Lire la playlist du groupe</button></div><div id="mu-songs"></div><div style="padding:14px 16px"><button class="btn btn-gh btn-fw" id="mu-offbtn">Déconnecter Spotify</button></div></div></div>`);
}
async function spInit(){
  if(spDev)return spDev;const t=await spotTok();if(!t)return null;
  await new Promise(r=>{if(W.Spotify)return r();W.onSpotifyWebPlaybackSDKReady=r;const sc=document.createElement("script");sc.src="https://sdk.scdn.co/spotify-player.js";document.head.appendChild(sc)});
  return new Promise(res=>{
    sp=new Spotify.Player({name:"Boom's",getOAuthToken:async cb=>cb(await spotTok()),volume:.8});sp.activateElement&&sp.activateElement();
    sp.addListener("ready",({device_id})=>{spDev=device_id;res(spDev)});
    sp.addListener("player_state_changed",s=>{spSt=s;spAt=Date.now();drawNP()});
    sp.addListener("authentication_error",()=>{T("Spotify : reconnecte-toi");res(null)});
    sp.addListener("account_error",()=>{T("Spotify Premium requis pour écouter dans le site");res(null)});
    sp.addListener("initialization_error",()=>res(null));
    sp.connect().then(ok=>ok||res(null));
  });
}
async function spPlay(uris){
  const t=await spotTok();if(!t)return false;const d=await spInit();if(!d)return false;
  const r=await fetch("https://api.spotify.com/v1/me/player/play?device_id="+d,{method:"PUT",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json"},body:JSON.stringify({uris})});
  if(r.status===401||r.status===403)T("Déconnecte puis reconnecte Spotify pour autoriser la lecture",5000);
  return r.status===204;
}
function drawNP(){
  const s=spSt,t=s&&s.track_window.current_track;if(!t)return;
  $("mu-title").textContent=t.name;$("mu-artist").textContent=t.artists.map(a=>a.name).join(", ");
  const im=t.album.images[0];$("mu-art").src=im?im.url:"";$("mu-art").style.display=im?"block":"none";
  $("mu-pp").innerHTML=svg(s.paused?"play":"pause",30);$("mu-dur").textContent=fmt(s.duration);
}
setInterval(()=>{const s=spSt;if(!s)return;const p=s.paused?s.position:s.position+(Date.now()-spAt);$("mu-prog").style.width=Math.min(100,p/s.duration*100)+"%";$("mu-cur").textContent=fmt(p)},500);
const need=async()=>{if(!spDev)await spInit();return !!(spDev&&sp)};
$("mu-pp").onclick=async()=>{if(!await need())return;sp.activateElement&&sp.activateElement();if(!spSt)return T("Cherche une musique ou lance la playlist 🎶");sp.togglePlay()};
$("mu-next").onclick=async()=>{if(await need())sp.nextTrack()};
$("mu-prev").onclick=async()=>{if(await need())sp.previousTrack()};
$("mu-bar").onclick=e=>{if(!spSt||!sp)return;const r=e.currentTarget.getBoundingClientRect();sp.seek(Math.floor((e.clientX-r.left)/r.width*spSt.duration))};
$("mu-vol").oninput=e=>sp&&sp.setVolume(e.target.value/100);
async function msearch(){
  const q=$("mu-q").value.trim();if(!q)return;const t=await spotTok();if(!t)return T("Connecte Spotify d'abord");
  try{
    const r=await fetch("https://api.spotify.com/v1/search?type=track&limit=8&q="+encodeURIComponent(q),{headers:{Authorization:"Bearer "+t}});
    if(!r.ok)return T("Spotify : erreur "+r.status);const j=await r.json();W._res=j.tracks.items;
    $("mu-res").innerHTML=W._res.map((x,i)=>`<div class="song-item" data-i="${i}"><img class="mu-th" src="${x.album.images[2]?x.album.images[2].url:""}" alt=""><div style="flex:1;min-width:0"><div class="song-title">${esc(x.name)}</div><div class="song-artist">${esc(x.artists.map(a=>a.name).join(", "))}</div></div><button class="mu-b" data-a="p">${svg("play",18)}</button><button class="mu-b" data-a="add">＋</button></div>`).join("")||'<div class="empty">Aucun résultat</div>';
  }catch(e){T("Recherche impossible")}
}
$("mu-go").onclick=msearch;$("mu-q").onkeydown=e=>{if(e.key==="Enter")msearch()};
$("mu-res").onclick=async e=>{
  const b=e.target.closest("button"),r=e.target.closest(".song-item");if(!b||!r)return;const x=W._res[+r.dataset.i];
  if(b.dataset.a==="p"){await spPlay([x.uri]);return}
  if(!W.camGroup)return T("Rejoins d'abord un groupe (page Photos)");
  try{await addDoc(collection(db,"groups",W.camGroup.code,"songs"),{by:W.U.uid,title:x.name.slice(0,80),artist:x.artists.map(a=>a.name).join(", ").slice(0,60),uri:x.uri,at:Date.now()});T("Ajoutée à la playlist du groupe 🎶")}catch(z){err(z)}
};
W.renderSongList=()=>{
  const l=$("mu-songs");if(!l)return;const g=W.gsongs||[];
  if(!W.camGroup){l.innerHTML='<div class="empty">Crée ou rejoins un groupe (page Photos) pour partager une playlist 🎶</div>';return}
  l.innerHTML=g.length?g.map((x,i)=>`<div class="song-item" data-i="${i}"><div class="song-num">${i+1}</div><div style="flex:1;min-width:0"><div class="song-title">${esc(x.title)}</div><div class="song-artist">${esc(x.artist||"")} · ${esc(nick(x.by))}</div></div><div class="song-dur">${x.uri?svg("play",18):""}</div></div>`).join(""):'<div class="empty">Aucune musique. Cherche un titre plus haut et ajoute-le avec ＋</div>';
};
$("mu-songs").onclick=async e=>{
  const r=e.target.closest(".song-item");if(!r)return;const g=(W.gsongs||[]).filter(x=>x.uri),x=W.gsongs[+r.dataset.i];
  if(!x.uri)return T("Cette musique n'a pas de lien Spotify : ajoute-la depuis la recherche");const k=g.indexOf(x);
  await spPlay(g.slice(k).concat(g.slice(0,k)).map(z=>z.uri));
};
$("mu-playall").onclick=async()=>{const g=(W.gsongs||[]).filter(x=>x.uri).reverse();if(!g.length)return T("Ajoute d'abord des musiques avec la recherche");await spPlay(g.map(z=>z.uri))};
W.onSpotifyConnected=()=>{$("mu-off").style.display="none";$("mu-on").style.display="block";spInit()};
W.disconnectSpotify=()=>{localStorage.removeItem("booms_spot");try{sp&&sp.disconnect()}catch(e){}sp=null;spDev=null;spSt=null;$("mu-off").style.display="";$("mu-on").style.display="none";T("Spotify déconnecté")};
$("mu-offbtn").onclick=()=>W.disconnectSpotify();

// ───── 10 jeux de plus (niveaux Facile / Hot / Extrême)
{
  const G=[["🎭","Mime","Fais deviner sans parler",{e:["Un chien à vélo","Faire du café","Un chat qui chasse"],h:["Un prof qui a oublié son cours","Une vidéo TikTok virale","Rater sa glissade sur une banane"],x:["Une scène de film d'horreur, sans bruit","Ton pire rendez-vous","Le dernier jour d'école"]}],
  ["🚫","Mot interdit","Fais deviner sans les mots interdits",{e:["« Pizza » sans dire fromage, tomate, four","« Plage » sans dire mer, sable, soleil"],h:["« Snapchat » sans dire photo, message, flamme","« Cantine » sans dire manger, midi, école"],x:["« Nostalgie » sans dire passé, souvenir, avant","« Embarras » sans dire honte, gêne, rouge"]}],
  ["⏱️","Chrono","Réponds avant la fin du temps",{e:["Cite 8 fruits en 30 s","Cite 6 pays d'Europe en 30 s"],h:["Cite 8 séries en 30 s","Cite 10 prénoms de ton école en 30 s"],x:["Cite 12 capitales en 30 s","Cite 10 marques de voiture en 20 s"]}],
  ["🎤","Karaoké express","Chante, même faux",{e:["Chante un refrain connu de tous","Chante comme un robot"],h:["Chante en murmurant, comme une chanson triste","Change de voix à chaque phrase"],x:["Chante le titre choisi par le groupe, sans musique","Chante une pub en opéra"]}],
  ["🔮","Qui suis-je ?","Le groupe pose des questions oui/non",{e:["Un animal","Un super-héros","Un fruit"],h:["Un youtubeur connu","Un personnage de série","Un prof imaginaire"],x:["Un objet de la pièce","Un concept (le temps)","Une émotion"]}],
  ["📖","Histoire à la chaîne","Chacun ajoute une phrase",{e:["Il était une fois un chat qui…","Hier, au parc…"],h:["Le jour où mon téléphone a tout révélé…","La soirée a dérapé quand…"],x:["Ajoute un mensonge à chaque phrase : le groupe doit le repérer","Raconte un secret inventé qui choque le groupe"]}],
  ["⚔️","Duel","Pierre-feuille-ciseaux entre les deux joueurs",{e:["Le perdant fait 5 sauts","Le perdant complimente le gagnant"],h:["Le perdant imite un animal 20 s","Le perdant parle en rimes pendant 3 tours"],x:["Le perdant avoue une honte","Le perdant fait le gage choisi par le groupe"]},2],
  ["🧠","Vrai ou faux","Appuie pour voir la réponse",{e:["Les poulpes ont 3 cœurs|Vrai","Le soleil est une planète|Faux"],h:["Une banane est une baie|Vrai","On n'utilise que 10 % de son cerveau|Faux"],x:["Le miel ne périme jamais|Vrai","La Grande Muraille se voit à l'œil nu depuis l'espace|Faux"]}],
  ["🪑","Chaise chaude","Un joueur répond, tous posent une question",{e:["Questions sur ses goûts","Questions sur ses vacances de rêve"],h:["Chacun pose la question la plus gênante possible","Questions sur ses pires moments à l'école"],x:["Questions sans filtre : il répond sincèrement ou fait un gage","Chacun lui dit ce qu'il changerait chez lui, avec bienveillance"]}],
  ["🎡","Roulette des gages","Un gage au hasard",{e:["Fais un compliment à chaque joueur","Raconte ta meilleure blague"],h:["Parle avec un accent bizarre pendant 3 tours","Fais deviner ta dernière recherche internet"],x:["Dis ce que tu penses vraiment de chaque joueur, en un mot","Danse 1 minute sans musique"]}]];
  const LV={e:"😇 Facile",h:"🌶️ Hot",x:"🔥 Extrême"};let gi=0,lv="h",ans=null;
  document.querySelector('#screen-games [onclick="openPlayerModal()"]').insertAdjacentHTML("afterend",'<div class="sec-lbl" style="padding:0 16px 8px">🃏 10 JEUX EN PLUS</div><div class="cg-grid">'+G.map((g,i)=>`<div class="cg-c" data-i="${i}"><div class="cg-i">${g[0]}</div><div class="cg-n">${g[1]}</div></div>`).join("")+"</div>");
  document.body.insertAdjacentHTML("beforeend",'<div class="modal" id="modal-cg" onclick="if(event.target===this)closeModal(\'modal-cg\')"><div class="modal-box"><div class="modal-title" id="cg-t"></div><div class="modal-sub" id="cg-d"></div><div class="lvl" id="cg-l">'+Object.keys(LV).map(k=>`<button data-k="${k}">${LV[k]}</button>`).join("")+'</div><div id="cg-who" class="cg-who"></div><div id="cg-card" class="cg-card"></div><button class="btn btn-gh btn-fw" id="cg-ans" style="display:none">Voir la réponse</button><button class="btn btn-or btn-fw" id="cg-next">Carte suivante 🎲</button></div></div>');
  const R=n=>Math.floor(Math.random()*n);
  function draw(){
    const g=G[gi],pool=g[3][lv],it=pool[R(pool.length)],P=W.players;let who="";
    if(P.length){if(g[4]===2&&P.length>1){const a=R(P.length);let b=R(P.length-1);if(b>=a)b++;who=P[a]+"  ⚔️  "+P[b]}else who=P[R(P.length)]}
    const [q,a]=it.split("|");ans=a||null;$("cg-who").textContent=who;$("cg-card").textContent=q;$("cg-ans").style.display=a?"block":"none";$("cg-ans").textContent="Voir la réponse";
    document.querySelectorAll("#cg-l button").forEach(b=>b.classList.toggle("on",b.dataset.k===lv));
  }
  document.querySelector(".cg-grid").onclick=e=>{const c=e.target.closest(".cg-c");if(!c)return;gi=+c.dataset.i;$("cg-t").textContent=G[gi][0]+" "+G[gi][1];$("cg-d").textContent=G[gi][2];draw();W.openModal("modal-cg")};
  $("cg-l").onclick=e=>{if(e.target.dataset.k){lv=e.target.dataset.k;draw()}};
  $("cg-next").onclick=draw;$("cg-ans").onclick=()=>{$("cg-ans").textContent="Réponse : "+ans};
}

// ───── Groupes : créer / rejoindre (20 max) / modifier nom + emoji
{
  const EMO=["🔥","🎉","🍕","🌴","🎮","🎵","⚽","🌙","💜","🦄","🐺","🍻"];let gm="new",ge="🔥",cph=null;
  document.body.insertAdjacentHTML("beforeend",`<div class="modal" id="modal-grp" onclick="if(event.target===this)closeModal('modal-grp')"><div class="modal-box"><div class="modal-title" id="g-title"></div><div class="lvl" id="g-tabs"><button data-k="new">➕ Créer</button><button data-k="join">🔑 Rejoindre</button></div><div id="g-new"><input class="modal-inp" id="g-name" maxlength="30" placeholder="Nom du groupe"><div class="inp-label">EMOJI DU GROUPE</div><div class="av-grid" id="g-emo">${EMO.map(e=>`<div class="av-opt" data-v="${e}">${e}</div>`).join("")}</div></div><div id="g-join" style="display:none"><input class="modal-inp" id="g-code" maxlength="6" placeholder="Code à 6 caractères" style="text-transform:uppercase"><div class="modal-sub">20 membres maximum par groupe</div></div><button class="btn btn-or btn-fw" id="g-go"></button></div></div><div class="modal" id="modal-photo" onclick="if(event.target===this)closeModal('modal-photo')"><div class="modal-box"><img id="ph-img" style="width:100%;border-radius:20px"><div class="modal-sub" id="ph-by"></div><button class="btn btn-or btn-fw" id="ph-share">📤 Partager (Snapchat, Insta…)</button><button class="btn btn-gh btn-fw" id="ph-dl">⬇️ Enregistrer</button></div></div><div class="modal" id="modal-role"><div class="modal-box" style="text-align:center"><div style="font-size:56px" id="rl-i"></div><div class="modal-title" id="rl-t"></div><div class="modal-sub" id="rl-d"></div><button class="btn btn-or btn-fw" onclick="closeModal('modal-role')">Compris 🤫</button></div></div>`);
  const _om=W.openModal;
  const gmode=m=>{gm=m;$("g-new").style.display=m==="join"?"none":"block";$("g-join").style.display=m==="join"?"block":"none";$("g-tabs").style.display=m==="edit"?"none":"flex";$("g-title").textContent=m==="edit"?"⚙️ Modifier le groupe":"👥 Groupe";$("g-go").textContent=m==="join"?"Rejoindre":m==="edit"?"Enregistrer":"Créer le groupe";document.querySelectorAll("#g-tabs button").forEach(b=>b.classList.toggle("on",b.dataset.k===m))};
  const gemo=v=>{ge=v;document.querySelectorAll("#g-emo .av-opt").forEach(o=>o.classList.toggle("on",o.dataset.v===v))};
  W.openModal=id=>{if(id==="modal-edit-profile"&&W.editB&&W.U){W.editB.set(W.U.avatar);W.epAv=null;$("ep-name").value=W.U.name}if(["modal-create-grp","modal-cam-create","modal-cam-join"].includes(id)){gmode(id==="modal-cam-join"?"join":"new");gemo("🔥");$("g-name").value="";$("g-code").value="";return _om("modal-grp")}return _om(id)};
  $("g-tabs").onclick=e=>e.target.dataset.k&&gmode(e.target.dataset.k);
  $("g-emo").onclick=e=>e.target.dataset.v&&gemo(e.target.dataset.v);
  $("g-go").onclick=async()=>{
    const name=$("g-name").value.trim().slice(0,30)||"Ma soirée";
    try{
      if(gm==="join"){
        const code=$("g-code").value.toUpperCase().trim();if(code.length!==6)return T("Le code fait 6 caractères");
        const r=doc(db,"groups",code),s=await getDoc(r);if(!s.exists())return T("Groupe introuvable");const d=s.data();
        if(!d.members.includes(W.U.uid)){if(d.members.length>=20)return T("Groupe complet (20 membres max)");await updateDoc(r,{members:arrayUnion(W.U.uid),["profiles."+W.U.uid]:{name:W.U.name,avatar:W.U.avatar},["colors."+W.U.uid]:pickColor(Object.values(d.colors||{}))})}
        localStorage.setItem(gk(),code);W.closeModal("modal-grp");watchGroup();T("Groupe rejoint !");return;
      }
      if(gm==="edit"){const nm=$("g-name").value.trim().slice(0,30),up={};if(nm&&nm!==gdoc.name)up.name=nm;if(ge!==(gdoc.emoji||"🔥"))up.emoji=ge;W.closeModal("modal-grp");if(!Object.keys(up).length)return T("Rien n'a changé");await updateDoc(doc(db,"groups",gdoc.code),up);T("Groupe modifié ✨");return}
      const code=code6();await setDoc(doc(db,"groups",code),{name,code,emoji:ge,owner:W.U.uid,members:[W.U.uid],nicks:{},colors:{[W.U.uid]:pickColor([])},profiles:{[W.U.uid]:{name:W.U.name,avatar:W.U.avatar}},createdAt:Date.now()});
      localStorage.setItem(gk(),code);W.closeModal("modal-grp");watchGroup();W.confetti();T("Groupe créé ! Code : "+code,5000);
    }catch(x){err(x)}
  };
  const _u=W.updateCamGroup;
  W.updateCamGroup=()=>{_u();const nb=$("nick-btn");if(!nb)return;let b=$("ge-btn");
    if(!b){b=document.createElement("button");b.id="ge-btn";b.className="btn btn-gh";b.style.cssText="margin:0 16px 10px;font-size:12px";b.textContent="⚙️ Modifier le groupe (admin)";b.onclick=()=>{gmode("edit");$("g-name").value=gdoc.name;gemo(gdoc.emoji||"🔥");_om("modal-grp")};nb.after(b)}
    b.style.display=gdoc&&gdoc.owner===W.U.uid?"":"none"};
  // photos : agrandir + partager
  $("photo-grid").onclick=e=>{const c=e.target.closest(".photo-cell");if(!c||c.dataset.i==null)return;const p=W.photos[+c.dataset.i];if(!p||p.revealAt>Date.now())return T("Pas encore révélée 🔒");$("ph-img").src=p.data;$("ph-by").textContent="Par "+nick(p.by);cph=p;W.openModal("modal-photo")};
  $("ph-dl").onclick=()=>{const a=document.createElement("a");a.href=cph.data;a.download="boom.jpg";a.click()};
  $("ph-share").onclick=async()=>{const b=await(await fetch(cph.data)).blob(),f=new File([b],"boom.jpg",{type:"image/jpeg"});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:"Boom's"})}catch(e){}}else $("ph-dl").click()};

  // imposteur : groupe obligatoire, lancé par l'admin, tirage au sort réel
  const wrap=f=>(...a)=>{const o=W.players;W.players=gdoc?gdoc.members.map(nick):[];try{return f(...a)}finally{W.players=o}};
  ["renderImpPlayers","openVote","voteImp","revealImp"].forEach(n=>{const f=W[n];W[n]=wrap(f)});
  W.activateImp=async()=>{
    if(!gdoc)return T("Il faut être dans un groupe pour jouer à l'imposteur");
    if(gdoc.owner!==W.U.uid)return T("Seul l'admin du groupe peut lancer l'imposteur 👑");
    if(gdoc.members.length<3)return T("Il faut au moins 3 membres dans le groupe");
    const imp=gdoc.members[RR(gdoc.members.length)],mission=W.IMP_MISSIONS[RR(W.IMP_MISSIONS.length)];
    try{await setDoc(doc(db,"groups",gdoc.code,"live","imp"),{imp,mission,by:W.U.uid,at:Date.now()});T("Tirage lancé ! Chacun reçoit son rôle 🕵️")}catch(x){err(x)}
  };
  W.showImp=d=>{
    W.impIdx=gdoc.members.indexOf(d.imp);W.impActive=true;W.impVotes={};
    $("imp-pill").className="pill pill-re";$("imp-pill").textContent="Actif";$("vote-btn").disabled=false;$("imp-vote-section").style.display="none";W.renderImpPlayers();
    const me=d.imp===W.U.uid;$("rl-i").textContent=me?"🕵️":"😇";$("rl-t").textContent=me?"Tu es l'IMPOSTEUR !":"Tu es innocent";
    $("rl-d").textContent=me?"Ta mission secrète : "+d.mission:"Un imposteur a été tiré au sort parmi le groupe. Trouve-le !";W.openModal("modal-role");
  };
}

// ───── Notifications de messages (téléphone ou PC)
const inbox={};
async function notify(body){
  if(OS_APP_ID)return;
  if(!("Notification"in window)||Notification.permission!=="granted")return;
  try{const r=await navigator.serviceWorker?.getRegistration();r?r.showNotification("Boom's",{body,icon:"icon-192.png",badge:"icon-192.png",tag:"booms-msg"}):new Notification("Boom's",{body,icon:"icon-192.png"})}catch(e){}
}
function inboxSync(L){
  const F=L.filter(c=>c.kind==="dm"||c.kind==="grp"),keys=new Set(F.map(c=>c.ref.join("/")));
  Object.keys(inbox).forEach(k=>{if(!keys.has(k)){inbox[k].u();delete inbox[k]}});
  F.forEach(c=>{
    const k=c.ref.join("/");if(inbox[k])return;const o={first:0,u:null};inbox[k]=o;
    o.u=onSnapshot(query(collection(db,...c.ref,"msgs"),orderBy("at","desc"),limit(1)),s=>{
      const d=s.docs[0]?.data();if(!d||d.by===W.U.uid||s.metadata.hasPendingWrites||(W.U.blocked||[]).includes(d.by))return;
      const open=cur&&cur.ref.join("/")===k&&!document.hidden,rd=+(localStorage["booms_rd_"+k]||0);
      if(!o.first){o.first=1;if(d.at>rd&&!open){unread[k]=1;badgeUpdate();W.renderConvList()}return}
      if(open)return;
      unread[k]=(unread[k]||0)+1;badgeUpdate();W.renderConvList();
      notify(c.kind==="grp"?`${d.n} a envoyé ${d.a?"un vocal":d.i?"une photo":"un message"} dans ${c.title}`:`${d.n} vous a envoyé ${d.a?"un vocal":d.i?"une photo":"un message"}`);
    },()=>{});
  });
}
function inboxStop(){Object.keys(inbox).forEach(k=>{inbox[k].u&&inbox[k].u();delete inbox[k]})}
W.BoomNotif=()=>"Notification"in window?Notification.requestPermission().then(p=>T(p==="granted"?"Notifications activées 🔔":"Notifications refusées")):T("Ton navigateur ne gère pas les notifications");
document.querySelector('#screen-profile [onclick="BoomDelete()"]').insertAdjacentHTML("beforebegin",row("🔔","Activer les notifications","BoomNotif()"));


// ───── Chat : boutons au thème
$("cv-back").innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg><span>Retour</span>';
$("cv-send").innerHTML='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M2.5 3.2l19 8.8-19 8.8 3.3-8.8z"/></svg>';

// ───── Compteurs du profil : amis acceptés · photos du groupe · tes photos
W.updateStats=()=>{
  const me=W.U&&W.U.uid,ph=W.photos||[];
  $("stat-friends").textContent=chats.filter(c=>(c.status||"accepted")==="accepted").length;
  $("stat-flames").textContent=ph.length;
  $("stat-photos").textContent=ph.filter(p=>p.by===me).length;
};

// ───── Jeu de la bouteille en 2D : les prénoms sont autour de la bouteille
{
  document.querySelector(".bottle-area").innerHTML='<div class="bt-wrap"><div class="bt-ring"></div><div id="bottle-players"></div><div class="bt-bottle" id="bottle-ico"><svg viewBox="0 0 40 120"><path d="M15 2h10v6c0 6 8 12 8 24v78c0 6-4 8-8 8H15c-4 0-8-2-8-8V32c0-12 8-18 8-24z" fill="#22D3A5" stroke="#0f8f70" stroke-width="2"/><rect x="12" y="2" width="16" height="9" rx="2" fill="#FFD43B"/><rect x="10" y="50" width="20" height="30" rx="4" fill="#fff" opacity=".85"/></svg></div></div><div class="bottle-result" id="bottle-result"></div><button class="btn btn-or btn-fw" style="margin-top:14px" onclick="spinBottle()">🍾 Tourner !</button>';
  let rot=0,busy=0;
  W.renderBottlePlayers=()=>{
    const P=W.players,n=P.length,w=$("bottle-players");if(!w)return;
    w.innerHTML=n?P.map((p,i)=>{const a=i*2*Math.PI/n-Math.PI/2;return `<div class="bp on" data-i="${i}" style="left:${150+122*Math.cos(a)}px;top:${150+122*Math.sin(a)}px">${esc(p)}</div>`}).join(""):'<div class="empty" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 70px">Ajoute les joueurs avec « Qui joue ? »</div>';
  };
  $("bottle-players").onclick=e=>{const b=e.target.closest(".bp");b&&b.classList.toggle("on")};
  W.spinBottle=()=>{
    if(busy)return;const P=W.players;if(P.length<2)return T("Ajoute au moins 2 joueurs (bouton « Qui joue ? »)");
    const on=[...document.querySelectorAll("#bottle-players .bp.on")].map(b=>+b.dataset.i),pool=on.length?on:P.map((_,i)=>i),w=pool[RR(pool.length)];
    rot+=1800+((w*360/P.length-(rot%360)+360)%360);busy=1;
    document.querySelectorAll("#bottle-players .bp").forEach(b=>b.classList.remove("win"));$("bottle-result").style.display="none";
    $("bottle-ico").style.transform="rotate("+rot+"deg)";
    setTimeout(()=>{busy=0;const b=document.querySelector('#bottle-players .bp[data-i="'+w+'"]');b&&b.classList.add("win");const r=$("bottle-result");r.style.display="block";r.textContent="La bouteille désigne… "+P[w]+" !";T("C'est "+P[w]+" !")},3500);
  };
  W.renderBottlePlayers();
}

// ───── Langues : français, English, Español, Deutsch (détection automatique)
{
  const D=[["Connexion","Log in","Iniciar sesión","Anmelden"],["Créer un compte","Sign up","Crear cuenta","Konto erstellen"],["EMAIL","EMAIL","CORREO","E-MAIL"],["MOT DE PASSE","PASSWORD","CONTRASEÑA","PASSWORT"],["Se connecter →","Log in →","Entrar →","Anmelden →"],["Mot de passe oublié ?","Forgot password?","¿Olvidaste tu contraseña?","Passwort vergessen?"],["PRÉNOM","FIRST NAME","NOMBRE","VORNAME"],["PSEUDO (visible par tous)","USERNAME (visible to all)","USUARIO (visible para todos)","BENUTZERNAME (für alle sichtbar)"],["Créer mon compte 🎉","Create my account 🎉","Crear mi cuenta 🎉","Konto erstellen 🎉"],["L'app de toutes tes soirées","The app for all your parties","La app de todas tus fiestas","Die App für all deine Partys"],["+ Ami","+ Friend","+ Amigo","+ Freund"],["+ Groupe","+ Group","+ Grupo","+ Gruppe"],["CONVERSATIONS","CONVERSATIONS","CONVERSACIONES","UNTERHALTUNGEN"],["PHOTOS DU GROUPE","GROUP PHOTOS","FOTOS DEL GRUPO","GRUPPENFOTOS"],["Mon groupe","My group","Mi grupo","Meine Gruppe"],["🎲 Jeux","🎲 Games","🎲 Juegos","🎲 Spiele"],["Des défis pour pimenter la soirée","Challenges to spice up the party","Retos para animar la fiesta","Herausforderungen für die Party"],["👥 Équipe","👥 Team","👥 Equipo","👥 Team"],["🍺 Boire","🍺 Drink","🍺 Beber","🍺 Trinken"],["PRÊT ?","READY?","¿LISTO?","BEREIT?"],["Appuie sur Lancer !","Press Start!","¡Pulsa Lanzar!","Drück auf Start!"],["🎲 Lancer une question !","🎲 Ask a question!","🎲 ¡Lanzar una pregunta!","🎲 Frage stellen!"],["🍾 JEU DE LA BOUTEILLE","🍾 SPIN THE BOTTLE","🍾 LA BOTELLA","🍾 FLASCHENDREHEN"],["🍾 Tourner !","🍾 Spin!","🍾 ¡Girar!","🍾 Drehen!"],["🕵️ MODE IMPOSTEUR","🕵️ IMPOSTOR MODE","🕵️ MODO IMPOSTOR","🕵️ IMPOSTOR-MODUS"],["Mode Imposteur","Impostor mode","Modo impostor","Impostor-Modus"],["⚡ Activer","⚡ Start","⚡ Activar","⚡ Starten"],["🚨 Voter","🚨 Vote","🚨 Votar","🚨 Abstimmen"],["🎮 AUTRES JEUX","🎮 MORE GAMES","🎮 MÁS JUEGOS","🎮 WEITERE SPIELE"],["Vérité ou Défi","Truth or Dare","Verdad o reto","Wahrheit oder Pflicht"],["Qui préférerait","Would you rather","¿Qué preferirías?","Würdest du lieber"],["Le plus susceptible","Most likely to","El más probable","Wer am ehesten"],["Je n'ai jamais","Never have I ever","Yo nunca","Ich hab noch nie"],["💬 Vérité","💬 Truth","💬 Verdad","💬 Wahrheit"],["⚡ Défi","⚡ Dare","⚡ Reto","⚡ Pflicht"],["🎲 Tirer","🎲 Draw","🎲 Sacar","🎲 Ziehen"],["🎵 Playlist","🎵 Music","🎵 Música","🎵 Musik"],["Mon Profil","My Profile","Mi perfil","Mein Profil"],["Flammes","Flames","Llamas","Flammen"],["Amis","Friends","Amigos","Freunde"],["✏️ Modifier le profil","✏️ Edit profile","✏️ Editar perfil","✏️ Profil bearbeiten"],["MON COMPTE","MY ACCOUNT","MI CUENTA","MEIN KONTO"],["Informations personnelles","Personal information","Información personal","Persönliche Daten"],["Mot de passe","Password","Contraseña","Passwort"],["CONFIDENTIALITÉ","PRIVACY","PRIVACIDAD","DATENSCHUTZ"],["Mode Fantôme","Ghost mode","Modo fantasma","Geistermodus"],["Notifications","Notifications","Notificaciones","Benachrichtigungen"],["APPLICATION","APP","APLICACIÓN","APP"],["Se déconnecter","Log out","Cerrar sesión","Abmelden"],["JEUX","GAMES","JUEGOS","SPIELE"],["MUSIC","MUSIC","MÚSICA","MUSIK"],["PROFIL","PROFILE","PERFIL","PROFIL"],["👥 Ajouter un ami","👥 Add a friend","👥 Añadir amigo","👥 Freund hinzufügen"],["Annuler","Cancel","Cancelar","Abbrechen"],["👥 Groupe","👥 Group","👥 Grupo","👥 Gruppe"],["➕ Créer","➕ Create","➕ Crear","➕ Erstellen"],["🔑 Rejoindre","🔑 Join","🔑 Unirse","🔑 Beitreten"],["Créer le groupe","Create group","Crear grupo","Gruppe erstellen"],["Rejoindre","Join","Unirse","Beitreten"],["Enregistrer","Save","Guardar","Speichern"],["Sauvegarder","Save","Guardar","Speichern"],["Confirmer","Confirm","Confirmar","Bestätigen"],["EMOJI DU GROUPE","GROUP EMOJI","EMOJI DEL GRUPO","GRUPPEN-EMOJI"],["👥 Joueurs","👥 Players","👥 Jugadores","👥 Spieler"],["🔒 Changer le mot de passe","🔒 Change password","🔒 Cambiar contraseña","🔒 Passwort ändern"],["Changer","Change","Cambiar","Ändern"],["🔑 Mot de passe oublié","🔑 Forgot password","🔑 Contraseña olvidada","🔑 Passwort vergessen"],["Retour","Back","Volver","Zurück"],["Dis bonjour 👋","Say hello 👋","Saluda 👋","Sag Hallo 👋"],["Aujourd'hui","Today","Hoy","Heute"],["Fond d'écran, couleurs, animations","Wallpaper, colors, animations","Fondo, colores, animaciones","Hintergrund, Farben, Animationen"],["Installer l'appli","Install the app","Instalar la app","App installieren"],["Supprimer mon compte","Delete my account","Eliminar mi cuenta","Konto löschen"],["Signaler un bug","Report a bug","Informar de un error","Fehler melden"],["Activer les notifications","Enable notifications","Activar notificaciones","Benachrichtigungen aktivieren"],["Accepter","Accept","Aceptar","Annehmen"],["veut devenir ton ami","wants to be your friend","quiere ser tu amigo","möchte dein Freund sein"],["Rejoins un groupe","Join a group","Únete a un grupo","Tritt einer Gruppe bei"],["Appuie pour activer la caméra","Tap to turn on the camera","Toca para activar la cámara","Tippe, um die Kamera zu aktivieren"],["Photo prise !","Photo taken!","¡Foto hecha!","Foto gemacht!"],["🔄 Reprendre","🔄 Retake","🔄 Repetir","🔄 Nochmal"],["✅ Envoyer","✅ Send","✅ Enviar","✅ Senden"],["Rien en lecture","Nothing playing","Nada sonando","Nichts läuft"],["Connecte Spotify","Connect Spotify","Conecta Spotify","Verbinde Spotify"],["Connecter Spotify","Connect Spotify","Conectar Spotify","Spotify verbinden"],["Déconnecter Spotify","Disconnect Spotify","Desconectar Spotify","Spotify trennen"],["PLAYLIST DU GROUPE","GROUP PLAYLIST","PLAYLIST DEL GRUPO","GRUPPEN-PLAYLIST"],["▶ Lire la playlist du groupe","▶ Play group playlist","▶ Reproducir playlist del grupo","▶ Gruppen-Playlist abspielen"],["Chercher un titre ou un artiste…","Search a song or an artist…","Busca una canción o un artista…","Song oder Künstler suchen…"],["Nom du groupe","Group name","Nombre del grupo","Gruppenname"],["Qui joue ? Ajoute les prénoms","Who's playing? Add the names","¿Quién juega? Añade los nombres","Wer spielt? Namen hinzufügen"],["👥 Qui joue ? Ajoute les prénoms","👥 Who's playing? Add the names","👥 ¿Quién juega? Añade los nombres","👥 Wer spielt? Namen hinzufügen"]];
  const qp=new URLSearchParams(location.search).get("lang");if(qp){localStorage.booms_lang=qp;history.replaceState(null,"",location.pathname)}
  D.push(...D2,["Utilisateurs bloqués","Blocked users","Usuarios bloqueados","Blockierte Nutzer"],["Confidentialité","Privacy","Privacidad","Datenschutz"]);
  const sel=localStorage.booms_lang||"auto",nv=(navigator.language||"fr").slice(0,2),LG=["fr","en","es","de"].includes(sel)?sel:(["en","es","de"].includes(nv)?nv:"fr"),ix={en:1,es:2,de:3}[LG];
  document.documentElement.lang=LG;
  document.body.insertAdjacentHTML("beforeend",'<div class="modal" id="modal-lang" onclick="if(event.target===this)closeModal(\'modal-lang\')"><div class="modal-box"><div class="modal-title">🌐 Langue / Language</div><div class="lvl" id="lg-b" style="flex-direction:column">'+[["auto","🌍 Auto"],["fr","Français"],["en","English"],["es","Español"],["de","Deutsch"]].map(([k,l])=>`<button data-k="${k}" class="${k===sel?"on":""}">${l}</button>`).join("")+"</div></div></div>");
  $("lg-b").onclick=e=>{const k=e.target.dataset.k;if(k){localStorage.booms_lang=k;location.reload()}};
  document.querySelector('#screen-profile [onclick="BoomDelete()"]').insertAdjacentHTML("beforebegin",row("🌐","Langue / Language","openModal('modal-lang')"));
  if(ix){
    const MAP=new Map(D.map(r=>[r[0],r[ix]]));
    const _st=W.showToast;W.showToast=(m,d)=>_st(MAP.get(m)||m,d);
    const showSt=k=>{document.querySelectorAll("#in-tabs button").forEach(b=>b.classList.toggle("on",b.dataset.k===k));$("in-steps").innerHTML=STL[LG][k].map(t=>`<li>${t}</li>`).join("");$("inst-go").style.display=dp?"block":"none"};
    $("in-tabs").onclick=e=>{e.target.dataset.k&&showSt(e.target.dataset.k)};
    W.BoomInstall=()=>{showSt(/iPhone|iPad|iPod/.test(navigator.userAgent)?"ios":/Android/.test(navigator.userAgent)?"android":"pc");W.openModal("modal-install")};
    const tx=n=>{const v=n.nodeValue,t=v.trim(),m=MAP.get(t);if(m&&m!==t)n.nodeValue=v.replace(t,m)};
    const walk=root=>{const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode()))tx(n);root.querySelectorAll&&root.querySelectorAll("[placeholder]").forEach(e=>{const m=MAP.get(e.placeholder);m&&(e.placeholder=m)})};
    new MutationObserver(ms=>ms.forEach(r=>{r.addedNodes.forEach(n=>n.nodeType===1?walk(n):n.nodeType===3&&tx(n));if(r.type==="characterData")tx(r.target)})).observe(document.body,{childList:true,subtree:true,characterData:true});
    walk(document.body);
  }
}

// ═════ V3 : tous mes groupes, galerie, partage, membres, blocage, réactions, push ═════
const OS_APP_ID="848bd341-cf6d-44d5-bacb-2b7ebd1f0a91";   // ← colle ici ton « App ID » OneSignal (voir les explications)
let mineUnsub=null,galF="all",vp=null,memG=null,rxId=null,blkNames={};
const gphotos={},gunsub={};
try{blkNames=JSON.parse(localStorage.booms_blk||"{}")}catch(e){}

function osInit(){
  if(!OS_APP_ID||W._osDone)return;W._osDone=1;
  W.OneSignalDeferred=W.OneSignalDeferred||[];
  const sc=document.createElement("script");sc.src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js";sc.defer=true;document.head.appendChild(sc);
  W.OneSignalDeferred.push(async OS=>{await OS.init({appId:OS_APP_ID,serviceWorkerPath:"sw.js",serviceWorkerParam:{scope:"/"}});await OS.login(W.U.uid)});
}
function pushMsg(c,text){
  if(!OS_APP_ID||!auth.currentUser)return;
  auth.currentUser.getIdToken().then(t=>fetch("/.netlify/functions/push",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token:t,ref:c.ref.join("/"),name:W.U.name,text})}).catch(()=>{})).catch(()=>{});
}
W.BoomNotif=()=>{
  if(OS_APP_ID&&W.OneSignalDeferred){W.OneSignalDeferred.push(OS=>OS.Notifications.requestPermission());return}
  if("Notification"in window)Notification.requestPermission().then(p=>T(p==="granted"?"Notifications activées 🔔":"Notifications refusées"));else T("Ton navigateur ne gère pas les notifications");
};

// ── mes groupes (tous) ──
function mineStop(){mineUnsub&&mineUnsub();mineUnsub=null;Object.keys(gunsub).forEach(k=>{gunsub[k]();delete gunsub[k]});Object.keys(gphotos).forEach(k=>delete gphotos[k]);gall=[]}
function watchMine(){
  mineUnsub&&mineUnsub();
  mineUnsub=onSnapshot(query(collection(db,"groups"),where("members","array-contains",W.U.uid)),s=>{
    gall=s.docs.map(d=>d.data());W.gall=gall;
    const act=localStorage.getItem(gk());
    if(!gall.find(g=>g.code===act)){const n=gall[0]&&gall[0].code;n?localStorage.setItem(gk(),n):localStorage.removeItem(gk());watchGroup()}
    else if(!gdoc||gdoc.code!==act)watchGroup();
    W.renderConvList();grpChips();watchGalPhotos();renderGallery();
    if(memG&&$("modal-mem").classList.contains("on")){const g=gall.find(x=>x.code===memG.code);g?drawMem():W.closeModal("modal-mem")}
  },e=>console.error(e));
}
function grpChips(){
  let c=$("grp-chips");
  if(!c){c=document.createElement("div");c.id="grp-chips";c.className="lvl";c.style.cssText="padding:0 16px 8px";$("cam-grp-bar").before(c);c.onclick=e=>{const k=e.target.dataset.k;if(k){localStorage.setItem(gk(),k);watchGroup();grpChips()}}}
  const act=localStorage.getItem(gk());
  c.innerHTML=gall.map(g=>`<button data-k="${g.code}" class="${g.code===act?"on":""}">${esc(g.emoji||"🔥")} ${esc(g.name)}</button>`).join("");
  c.style.display=gall.length>1?"flex":"none";
}

// ── galerie : les photos de tous mes groupes ──
function watchGalPhotos(){
  const codes=gall.map(g=>g.code);
  Object.keys(gunsub).forEach(k=>{if(!codes.includes(k)){gunsub[k]();delete gunsub[k];delete gphotos[k]}});
  codes.forEach(k=>{if(gunsub[k])return;gunsub[k]=onSnapshot(query(collection(db,"groups",k,"photos"),orderBy("at","desc"),limit(80)),s=>{gphotos[k]=s.docs.map(d=>({id:d.id,code:k,...d.data()}));renderGallery()},()=>{})});
}
function galList(){const L=Object.values(gphotos).flat().sort((a,b)=>b.at-a.at);return galF==="all"?L:galF==="mine"?L.filter(p=>p.by===W.U.uid):L.filter(p=>p.code===galF)}
function renderGallery(){
  const g=$("gal-grid");if(!g||!W.U)return;
  $("gal-chips").innerHTML=[["all","Tous"],["mine","Mes photos"],...gall.map(x=>[x.code,(x.emoji||"🔥")+" "+x.name])].map(([k,l])=>`<button data-k="${k}" class="${k===galF?"on":""}">${esc(l)}</button>`).join("");
  const L=galList(),n=Date.now();W._gl=L;
  g.innerHTML=L.length?L.map((p,i)=>{const open=p.revealAt<=n,rx=p.r?Object.values(p.r).slice(0,3).join(""):"";
    return `<div class="photo-cell gal-c" data-i="${i}" style="${open?`background:url(${p.data}) center/cover`:""}">${open?`<div class="photo-revealed-badge">${esc(nickIn(gall.find(x=>x.code===p.code),p.by))}</div>`:`<div class="photo-locked"><div class="photo-locked-ico">🔒</div><div class="photo-locked-t">dans ${Math.max(1,Math.ceil((p.revealAt-n)/36e5))}h</div></div>`}${open&&rx?`<div class="gal-r">${rx}</div>`:""}</div>`}).join(""):'<div class="empty">Aucune photo pour l\'instant.<br>Prends-en une, elle apparaîtra dans 24h.</div>';
}
{
  const P=$("screen-playlist");[...P.children].forEach(c=>{if(!c.classList.contains("sh"))c.style.display="none"});
  const t=P.querySelector(".sh-title");t&&(t.textContent="🖼️ Galerie");
  P.insertAdjacentHTML("beforeend",'<div id="gal"><div class="lvl" id="gal-chips" style="padding:0 16px 10px"></div><div class="photo-grid" id="gal-grid" style="padding:0 16px"></div></div>');
  const pn=[...$("nav").children].find(c=>(c.getAttribute("onclick")||"").includes("'playlist'"));
  if(pn){const a=pn.querySelector(".ni-ico"),b=pn.querySelector(".ni-lbl");a&&(a.textContent="🖼️");b&&(b.textContent="GALERIE")}
  $("gal-chips").onclick=e=>{const k=e.target.dataset.k;if(k){galF=k;renderGallery()}};
  $("gal-grid").onclick=e=>{const c=e.target.closest(".gal-c");if(!c)return;const p=W._gl[+c.dataset.i];if(p.revealAt>Date.now())return T("Pas encore révélée 🔒");openView(p)};
}

// ── visionneuse : réactions, partage, envoi dans un chat ──
document.body.insertAdjacentHTML("beforeend",`<div class="modal" id="modal-view" onclick="if(event.target===this)closeModal('modal-view')"><div class="modal-box"><img id="vw-img" alt="" style="width:100%;border-radius:20px"><div class="modal-sub" id="vw-by"></div><div class="rx" id="vw-rx">${["❤️","😂","😮","🔥","👏"].map(e=>`<button data-e="${e}">${e}</button>`).join("")}</div><div id="vw-cnt" class="cv-r"></div><button class="btn btn-or btn-fw" id="vw-share">📤 Partager</button><button class="btn btn-gh btn-fw" id="vw-chat">💬 Envoyer dans un chat</button><button class="btn btn-gh btn-fw" id="vw-dl">⬇️ Enregistrer</button><button class="btn btn-gh btn-fw" id="vw-del">🗑️ Supprimer</button></div></div><div class="modal" id="modal-pc" onclick="if(event.target===this)closeModal('modal-pc')"><div class="modal-box"><div class="modal-title">💬 Envoyer dans un chat</div><div id="pc-list"></div></div></div><div class="modal" id="modal-pp" onclick="if(event.target===this)closeModal('modal-pp')"><div class="modal-box"><div class="modal-title">🖼️ Mes photos Boom's</div><div class="photo-grid" id="pp-grid"></div></div></div><div id="rxbar">${["❤️","😂","😮","🔥","👏"].map(e=>`<button data-e="${e}">${e}</button>`).join("")}</div>`);
function vcnt(){const c={};vp&&Object.values(vp.r||{}).forEach(e=>c[e]=(c[e]||0)+1);$("vw-cnt").innerHTML=Object.entries(c).map(([e,n])=>`<i>${e} ${n}</i>`).join("")}
function openView(p,src){
  vp=p||null;$("vw-img").src=p?p.data:src;$("vw-by").textContent=p?nickIn(gall.find(x=>x.code===p.code),p.by):"";
  $("vw-rx").style.display=p?"flex":"none";$("vw-del").style.display=p&&p.by===W.U.uid?"":"none";$("vw-chat").style.display=p?"":"none";vcnt();W.openModal("modal-view");
}
$("vw-rx").onclick=async e=>{
  const em=e.target.dataset.e;if(!em||!vp)return;const mine=vp.r&&vp.r[W.U.uid];
  try{await updateDoc(doc(db,"groups",vp.code,"photos",vp.id),{["r."+W.U.uid]:mine===em?deleteField():em});vp.r={...(vp.r||{})};mine===em?delete vp.r[W.U.uid]:vp.r[W.U.uid]=em;vcnt()}catch(x){err(x)}
};
$("vw-dl").onclick=()=>{const a=document.createElement("a");a.href=$("vw-img").src;a.download="boom.jpg";a.click()};
$("vw-share").onclick=async()=>{const b=await(await fetch($("vw-img").src)).blob(),f=new File([b],"boom.jpg",{type:"image/jpeg"});if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:"Boom's"})}catch(e){}}else $("vw-dl").click()};
$("vw-del").onclick=async()=>{if(!vp||!confirm("Supprimer cette photo ?"))return;try{await deleteDoc(doc(db,"groups",vp.code,"photos",vp.id));W.closeModal("modal-view")}catch(x){err(x)}};
$("vw-chat").onclick=()=>{
  const L=(W._L||[]).filter(c=>c.kind==="dm"||c.kind==="grp");
  $("pc-list").innerHTML=L.length?L.map((c,i)=>`<div class="cv-row" data-i="${i}"><div class="cv-av">${esc(c.av||"👥")}</div><div class="cv-t">${esc(c.title)}</div></div>`).join(""):'<div class="empty">Aucune conversation</div>';
  W.closeModal("modal-view");W.openModal("modal-pc");
};
$("pc-list").onclick=async e=>{
  const r=e.target.closest(".cv-row");if(!r)return;const c=(W._L||[]).filter(x=>x.kind==="dm"||x.kind==="grp")[+r.dataset.i];
  try{await addDoc(collection(db,...c.ref,"msgs"),{by:W.U.uid,n:W.U.name,at:Date.now(),i:vp.data});pushMsg(c,"📷 photo");W.closeModal("modal-pc");T("Photo envoyée 💬")}catch(x){err(x)}
};
// dans un chat : bouton photo (seulement les photos de Boom's), images, réactions
$("cv-mic").insertAdjacentHTML("beforebegin",'<button id="cv-img">🖼️</button>');
$(".cv-h")||0;document.querySelector(".cv-h").insertAdjacentHTML("beforeend",'<button id="cv-more">⋯</button>');
$("cv-img").onclick=()=>{
  const L=Object.values(gphotos).flat().filter(p=>p.revealAt<=Date.now()).sort((a,b)=>b.at-a.at);W._pp=L;
  $("pp-grid").innerHTML=L.length?L.map((p,i)=>`<div class="photo-cell" data-i="${i}" style="background:url(${p.data}) center/cover"></div>`).join(""):'<div class="empty">Aucune photo révélée pour l\'instant</div>';W.openModal("modal-pp");
};
$("pp-grid").onclick=async e=>{const c=e.target.closest(".photo-cell");if(!c||!cur)return;const p=W._pp[+c.dataset.i];W.closeModal("modal-pp");await send({i:p.data})};
$("cv-msgs").onclick=e=>{
  const im=e.target.closest(".cv-img");if(im)return openView(null,im.src);
  if(e.target.closest("audio"))return;
  const m=e.target.closest(".cv-m"),bar=$("rxbar");if(!m){bar.style.display="none";return}
  rxId=m.dataset.id;const r=m.getBoundingClientRect();bar.style.display="flex";bar.style.top=Math.max(8,r.top-50)+"px";bar.style.left=Math.min(Math.max(8,r.left),innerWidth-250)+"px";
};
$("rxbar").onclick=async e=>{
  const em=e.target.dataset.e;if(!em||!rxId||!cur)return;$("rxbar").style.display="none";
  const m=(W._msgs||[]).find(x=>x.id===rxId),mine=m&&m.r&&m.r[W.U.uid];
  try{await updateDoc(doc(db,...cur.ref,"msgs",rxId),{["r."+W.U.uid]:mine===em?deleteField():em})}catch(x){err(x)}
};

// ── signaler / bloquer ──
async function report(u,ref){
  const note=prompt("Pourquoi signaler cette personne ?");if(note===null)return;
  try{await addDoc(collection(db,"reports"),{by:W.U.uid,target:u,ref,note:note.slice(0,300),at:Date.now()});mailEJS(BUG_MAIL,W.U.name,W.U.pseudo,"🚩 Signalement de "+u+" ("+ref+") : "+note);T("Signalement envoyé 🚩")}catch(x){err(x)}
}
async function blockUser(u,name){
  if(!confirm("Bloquer "+name+" ? Tu ne verras plus ses messages."))return;
  const b=[...new Set([...(W.U.blocked||[]),u])];W.U.blocked=b;blkNames[u]=name;localStorage.booms_blk=JSON.stringify(blkNames);
  try{await setDoc(doc(db,"users",W.U.uid),{blocked:b},{merge:true});T("Utilisateur bloqué ⛔");W.renderConvList();if(cur&&cur.kind==="dm"&&cur.other===u)closeCv()}catch(x){err(x)}
}
document.body.insertAdjacentHTML("beforeend",`<div class="modal" id="modal-more" onclick="if(event.target===this)closeModal('modal-more')"><div class="modal-box"><div class="modal-title" id="mo-t"></div><button class="btn btn-gh btn-fw" id="mo-rep">🚩 Signaler</button><button class="btn btn-gh btn-fw" id="mo-blk">⛔ Bloquer</button></div></div><div class="modal" id="modal-bl" onclick="if(event.target===this)closeModal('modal-bl')"><div class="modal-box"><div class="modal-title">⛔ Utilisateurs bloqués</div><div id="bl-list"></div></div></div><div class="modal" id="modal-mem" onclick="if(event.target===this)closeModal('modal-mem')"><div class="modal-box"><div class="modal-title">👥 Membres</div><div id="mem-list"></div><div id="mem-add" style="display:none"><div class="inp-label">AJOUTER PAR PSEUDO</div><input class="modal-inp" id="mem-pseudo" placeholder="pseudo" autocapitalize="off"><button class="btn btn-or btn-fw" id="mem-addgo">Ajouter</button></div><button class="btn btn-gh btn-fw" id="mem-leave">Quitter le groupe</button></div></div>`);
$("cv-more").onclick=()=>{if(!cur)return;if(cur.kind==="grp"){openMem(cur.g);return}if(cur.kind==="dm"){$("mo-t").textContent=cur.title;W.openModal("modal-more")}};
$("mo-rep").onclick=()=>{W.closeModal("modal-more");report(cur.other,cur.ref.join("/"))};
$("mo-blk").onclick=()=>{W.closeModal("modal-more");blockUser(cur.other,cur.title)};
W.BoomBlocked=()=>{
  const b=W.U.blocked||[];$("bl-list").innerHTML=b.length?b.map(u=>`<div class="cv-row" data-u="${u}"><div class="cv-t" style="flex:1">${esc(blkNames[u]||"Utilisateur")}</div><button class="rq ok" data-a="unb">Débloquer</button></div>`).join(""):'<div class="empty">Personne n\'est bloqué</div>';W.openModal("modal-bl");
};
$("bl-list").onclick=async e=>{if(e.target.dataset.a!=="unb")return;const u=e.target.closest(".cv-row").dataset.u,b=(W.U.blocked||[]).filter(x=>x!==u);W.U.blocked=b;try{await setDoc(doc(db,"users",W.U.uid),{blocked:b},{merge:true});W.BoomBlocked();W.renderConvList()}catch(x){err(x)}};

// ── membres du groupe (l'admin peut ajouter / retirer) ──
function openMem(g){memG=g;drawMem();W.openModal("modal-mem")}
function drawMem(){
  const g=gall.find(x=>x.code===memG.code)||memG,admin=g.owner===W.U.uid;memG=g;
  $("mem-list").innerHTML=g.members.map(u=>{const p=(g.profiles||{})[u]||{},me=u===W.U.uid;
    return `<div class="cv-row mem" data-u="${u}"><div class="cv-av">${esc(p.avatar||"🐺")}</div><div style="flex:1;min-width:0"><div class="cv-t"><i class="dot" style="background:${(g.colors&&g.colors[u])||hashColor(u)}"></i>${esc(nickIn(g,u))}${u===g.owner?" 👑":""}${me?" (toi)":""}</div></div>${me?"":`<button class="rq no" data-a="rep">🚩</button><button class="rq no" data-a="blk">⛔</button>`}${admin&&!me?`<button class="rq no" data-a="rm">Retirer</button>`:""}</div>`}).join("");
  $("mem-add").style.display=admin?"block":"none";$("mem-leave").style.display=admin?"none":"block";
}
$("mem-list").onclick=async e=>{
  const a=e.target.dataset.a,r=e.target.closest(".mem");if(!a||!r)return;const u=r.dataset.u,g=memG;
  if(a==="rep")return report(u,"groups/"+g.code);
  if(a==="blk")return blockUser(u,nickIn(g,u));
  if(a==="rm"){if(!confirm("Retirer ce membre ?"))return;try{await updateDoc(doc(db,"groups",g.code),{members:arrayRemove(u),["profiles."+u]:deleteField(),["colors."+u]:deleteField(),["nicks."+u]:deleteField()});T("Membre retiré")}catch(x){err(x)}}
};
$("mem-addgo").onclick=async()=>{
  const p=$("mem-pseudo").value.trim().replace(/^@/,"").toLowerCase(),g=memG;if(!p)return;
  try{
    const s=await getDoc(doc(db,"pseudos",p));if(!s.exists())return T("Aucun utilisateur avec ce pseudo");const o=s.data();
    if(g.members.includes(o.uid))return T("Déjà dans le groupe");if(g.members.length>=20)return T("Groupe complet (20 membres max)");
    await updateDoc(doc(db,"groups",g.code),{members:arrayUnion(o.uid),["profiles."+o.uid]:{name:o.name||p,avatar:o.avatar||"🐺"},["colors."+o.uid]:pickColor(Object.values(g.colors||{}))});
    $("mem-pseudo").value="";T("Membre ajouté 🎉");
  }catch(x){err(x)}
};
$("mem-leave").onclick=async()=>{
  const g=memG;if(!confirm("Quitter ce groupe ?"))return;
  try{await updateDoc(doc(db,"groups",g.code),{members:arrayRemove(W.U.uid),["profiles."+W.U.uid]:deleteField(),["colors."+W.U.uid]:deleteField(),["nicks."+W.U.uid]:deleteField()});W.closeModal("modal-mem");T("Tu as quitté le groupe")}catch(x){err(x)}
};
{const _u2=W.updateCamGroup;W.updateCamGroup=()=>{
  _u2();const anchor=$("ge-btn")||$("nick-btn");if(!anchor)return;let b=$("gm-btn");
  if(!b){b=document.createElement("button");b.id="gm-btn";b.className="btn btn-gh";b.style.cssText="margin:0 16px 10px;font-size:12px";b.textContent="👥 Membres";b.onclick=()=>gdoc&&openMem(gall.find(x=>x.code===gdoc.code)||gdoc);anchor.after(b)}
  b.style.display=gdoc?"":"none";
}}

// ── styles de fond d'écran ──
$("sw").insertAdjacentHTML("afterend",'<div class="inp-label" style="margin-top:14px">STYLE DE FOND</div><div class="lvl" id="bgs">'+[["mesh","Dégradés"],["solid","Uni"],["linear","Linéaire"],["grid","Grille"],["waves","Vagues"],["stripes","Rayures"],["sun","Soleil"]].map(([k,l])=>`<button data-k="${k}">${l}</button>`).join("")+"</div>");
{const sy=()=>document.querySelectorAll("#bgs button").forEach(b=>b.classList.toggle("on",b.dataset.k===(S.bgs||"mesh")));$("bgs").onclick=e=>{const k=e.target.dataset.k;if(k){S.bgs=k;saveSet();sy()}};sy()}

// ── lignes de réglages + lien confidentialité ──
document.querySelector('#screen-profile [onclick="BoomDelete()"]').insertAdjacentHTML("beforebegin",row("⛔","Utilisateurs bloqués","BoomBlocked()")+row("🔒","Confidentialité","window.open('confidentialite.html','_blank')"));
$("auth").insertAdjacentHTML("beforeend",'<div style="text-align:center;margin:14px 0"><a href="confidentialite.html" target="_blank" style="color:var(--tx2);font-size:12px">Confidentialité</a></div>');

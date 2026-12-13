/* 가족 공유 저장소(Supabase) 연결 + 로그인 화면. 앱 본문은 claude.use('db'/'user') 형태로만 접근해요. */
(function(){
const C=window.GK_CONFIG||{},U=(C.url||'').replace(/\/$/,''),K=C.key||'';
const ls=(k)=>{try{return localStorage.getItem(k)}catch(e){return null}},lss=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}};
let sess=null;try{sess=JSON.parse(ls('gk-sess')||'null')}catch(e){}
let FAM=null,ROLE=null,CODE='';
let ready;const gate=new Promise(r=>ready=r);

async function refresh(){
  if(!sess||!sess.refresh_token)return false;
  try{const r=await fetch(U+'/auth/v1/token?grant_type=refresh_token',{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({refresh_token:sess.refresh_token})});
    if(!r.ok){sess=null;lss('gk-sess',null);return false}setSess(await r.json());return true}catch(e){return false}
}
function setSess(j){sess={access_token:j.access_token,refresh_token:j.refresh_token};lss('gk-sess',JSON.stringify(sess))}
async function raw(path,opt={},retry=true){
  const h={apikey:K,'Content-Type':'application/json',Authorization:'Bearer '+(sess?sess.access_token:K),...(opt.headers||{})};
  const r=await fetch(U+path,{...opt,headers:h});
  if(r.status===401&&retry&&sess&&await refresh())return raw(path,opt,false);
  return r;
}
const errMsg=async r=>{try{const j=await r.json();return j.error_description||j.msg||j.message||j.hint||('오류 '+r.status)}catch(e){return '오류 '+r.status}};
const KO={'Invalid login credentials':'이메일 또는 비밀번호가 맞지 않아요.','User already registered':'이미 가입된 이메일이에요. 로그인해 주세요.','invalid code':'초대 코드가 맞지 않아요.','family full':'이미 두 명이 참여한 가족이에요.','already member':'이미 가족에 참여했어요.','Email not confirmed':'메일 인증이 필요해요. 받은 메일의 링크를 눌러 주세요.'};
const ko=m=>{for(const k in KO)if(String(m).includes(k))return KO[k];return m};

async function auth(kind,email,pw){
  const url=kind==='signup'?'/auth/v1/signup':'/auth/v1/token?grant_type=password';
  const r=await fetch(U+url,{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email,password:pw})});
  if(!r.ok)throw new Error(ko(await errMsg(r)));
  const j=await r.json();
  if(!j.access_token)throw new Error('가입 확인 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요.');
  setSess(j);
}
async function loadMember(){
  const r=await raw('/rest/v1/members?select=family_id,role');
  if(!r.ok)throw new Error(ko(await errMsg(r)));
  const a=await r.json();if(!a.length)return false;
  FAM=a[0].family_id;ROLE=a[0].role;
  try{const c=await raw('/rest/v1/rpc/my_code',{method:'POST',body:'{}'});if(c.ok)CODE=await c.json()}catch(e){}
  return true;
}
async function rpc(fn,args){const r=await raw('/rest/v1/rpc/'+fn,{method:'POST',body:JSON.stringify(args||{})});if(!r.ok)throw new Error(ko(await errMsg(r)));const t=await r.text();try{return t?JSON.parse(t):null}catch(e){return null}}

/* ---------- 화면 ---------- */
const css=`#gk-gate{position:fixed;inset:0;z-index:9999;background:#F5F6F8;color:#14181F;display:flex;align-items:center;justify-content:center;padding:24px;font-family:'Noto Sans KR',system-ui,sans-serif}
#gk-gate .bx{width:100%;max-width:380px;background:#fff;border:1px solid #E3E7ED;border-radius:16px;padding:24px}
#gk-gate h1{font-size:20px;margin:0 0 6px}#gk-gate p{font-size:13px;color:#5B6572;margin:0 0 16px;line-height:1.5}
#gk-gate input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:12px;border:1px solid #CBD2DB;border-radius:10px;margin-bottom:10px;background:#fff;color:#14181F}
#gk-gate button{width:100%;font:inherit;font-size:15px;font-weight:700;padding:13px;border-radius:10px;border:0;background:#0F766E;color:#fff;margin-top:4px}
#gk-gate button.g{background:#E9ECF1;color:#14181F}#gk-gate .er{color:#B42318;font-size:13px;min-height:18px;margin:4px 0}
#gk-gate .lk{background:none;color:#0F766E;font-weight:500;font-size:13px;margin-top:8px}`;
let el;
function show(html){
  if(!el){const s=document.createElement('style');s.textContent=css;document.head.appendChild(s);el=document.createElement('div');el.id='gk-gate';document.body.appendChild(el)}
  el.innerHTML='<div class="bx">'+html+'</div>';
}
const $=s=>el.querySelector(s);
function loginView(mode,msg){
  const su=mode==='signup';
  show(`<h1>우리집 가계부</h1><p>${su?'처음이면 가입하세요. 가족은 각자 자기 이메일로 가입해요.':'이메일과 비밀번호로 로그인해요.'}</p>
   <input id="em" type="email" autocomplete="email" placeholder="이메일" inputmode="email"><input id="pw" type="password" autocomplete="${su?'new-password':'current-password'}" placeholder="비밀번호 (6자 이상)">
   <div class="er">${msg||''}</div><button id="go">${su?'가입하기':'로그인'}</button><button class="lk" id="sw">${su?'이미 계정이 있어요 · 로그인':'처음이에요 · 가입하기'}</button>${su?'':'<button class="lk" id="fg">비밀번호를 잊으셨나요?</button>'}`);
  $('#sw').onclick=()=>loginView(su?'login':'signup');
  if($('#fg'))$('#fg').onclick=()=>forgotView($('#em').value.trim());
  $('#go').onclick=async()=>{
    const e=$('#em').value.trim(),p=$('#pw').value;if(!e||p.length<6){$('.er').textContent='이메일과 6자 이상 비밀번호를 입력해 주세요.';return}
    $('#go').disabled=true;
    try{await auth(su?'signup':'login',e,p);await proceed()}catch(x){loginView(mode,x.message)}
  };
}

function forgotView(em,msg,done){
  show(`<h1>비밀번호 찾기</h1><p>${done?'메일을 보냈어요. 메일함(스팸함도 확인)에서 링크를 누르면 새 비밀번호를 정할 수 있어요.':'가입한 이메일을 입력하면 비밀번호를 다시 정하는 링크를 보내드려요.'}</p>
   ${done?'':`<input id="em" type="email" autocomplete="email" placeholder="가입한 이메일" inputmode="email" value="${(em||'').replace(/"/g,'')}">`}
   <div class="er">${msg||''}</div>${done?'':'<button id="go">메일 보내기</button>'}<button class="lk" id="bk">로그인으로 돌아가기</button>`);
  $('#bk').onclick=()=>loginView('login');
  if(done)return;
  $('#go').onclick=async()=>{const e=$('#em').value.trim();if(!e){$('.er').textContent='이메일을 입력해 주세요.';return}
    $('#go').disabled=true;
    try{const r=await fetch(U+'/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+location.pathname),{method:'POST',headers:{apikey:K,'Content-Type':'application/json'},body:JSON.stringify({email:e})});
      if(!r.ok){const m=await errMsg(r);const sec=(String(m).match(/after (\d+) seconds/)||[])[1];
        throw new Error(sec?`보안을 위해 ${sec}초 뒤에 다시 눌러 주세요.`:/email rate limit/i.test(m)?'메일 발송 한도(시간당 제한)를 넘었어요. 1시간쯤 뒤에 다시 시도하거나, 메일 서버 설정이 필요해요.':/rate limit|too many/i.test(m)?'요청이 너무 많아요. 잠시 뒤에 다시 시도해 주세요. ('+m+')':ko(m))}
      forgotView(e,'',true)}catch(x){forgotView(e,x.message)}}
}
function resetView(tok,msg){
  show(`<h1>새 비밀번호 정하기</h1><p>앞으로 사용할 비밀번호를 입력해 주세요. (6자 이상)</p>
   <input id="p1" type="password" autocomplete="new-password" placeholder="새 비밀번호"><input id="p2" type="password" autocomplete="new-password" placeholder="새 비밀번호 확인">
   <div class="er">${msg||''}</div><button id="go">비밀번호 바꾸기</button>`);
  $('#go').onclick=async()=>{const a=$('#p1').value,b=$('#p2').value;
    if(a.length<6){$('.er').textContent='비밀번호는 6자 이상이어야 해요.';return}if(a!==b){$('.er').textContent='두 비밀번호가 달라요.';return}
    $('#go').disabled=true;
    try{const r=await fetch(U+'/auth/v1/user',{method:'PUT',headers:{apikey:K,'Content-Type':'application/json',Authorization:'Bearer '+tok.access_token},body:JSON.stringify({password:a})});
      if(!r.ok)throw new Error(ko(await errMsg(r)));
      setSess(tok);try{history.replaceState(null,'',location.pathname)}catch(e){}await proceed()}catch(x){resetView(tok,x.message)}}
}
function hashParams(){try{return new URLSearchParams((location.hash||'').replace(/^#/,''))}catch(e){return new URLSearchParams()}}
function familyView(msg){
  show(`<h1>가족 연결</h1><p>한 사람이 먼저 새 가족을 만들고, 나온 초대 코드를 배우자가 입력하면 같은 가계부를 같이 써요.</p>
   <button id="mk">새 가족 만들기 (처음 한 명)</button><p style="margin:16px 0 8px">또는 배우자에게 받은 초대 코드로 참여</p>
   <input id="cd" placeholder="초대 코드" autocapitalize="off" autocomplete="off"><div class="er">${msg||''}</div><button class="g" id="jn">참여하기</button>
   <button class="lk" id="lo">다른 계정으로 로그인</button>`);
  $('#mk').onclick=async()=>{try{const r=await rpc('create_family');await proceed();codeNote(r.code)}catch(x){familyView(x.message)}};
  $('#jn').onclick=async()=>{const c=$('#cd').value.trim();if(!c)return;try{await rpc('join_family',{c});await proceed()}catch(x){familyView(x.message)}};
  $('#lo').onclick=logout;
}
function codeNote(c){ /* 만든 직후 코드 안내는 더보기에서도 볼 수 있어요 */ }
async function proceed(){
  try{
    if(!(await loadMember()))return familyView();
    if(el){el.remove();el=null}
    ready();
  }catch(x){if(!sess)loginView('login');else loginView('login','연결에 실패했어요: '+x.message)}
}
function logout(){lss('gk-sess',null);sess=null;location.reload()}

/* ---------- db 호환 어댑터 (주기적으로 가져와 바뀌면 알려줘요) ---------- */
const subs=[];let timer=null;
const get=async p=>{const r=await raw(p);if(!r.ok)throw new Error(r.status);return r.json()};
async function read(kind){
  if(kind==='cfg'){const a=await get(`/rest/v1/families?id=eq.${FAM}&select=cfg`);return a[0]&&a[0].cfg?{exists:true,json:a[0].cfg}:{exists:false}}
  const a=await get(`/rest/v1/tx?family_id=eq.${FAM}&select=data&order=ord.desc.nullslast&limit=5000`);return a.map(x=>x.data);
}
async function tick(){
  for(const s of subs){
    try{const d=await read(s.kind),j=JSON.stringify(d);
      if(j!==s.last){s.last=j;
        if(s.kind==='cfg')s.cb({exists:d.exists,data:()=>({json:d.json})});
        else s.cb({docs:d.map(x=>({data:()=>x}))});}
      s.bad=false;
    }catch(e){if(!s.bad){s.bad=true;s.err&&s.err(e)}}
  }
}
function start(){if(!timer){timer=setInterval(tick,4000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})}tick()}
const db={
  doc(path){
    if(path==='family/cfg')return{
      onSnapshot(cb,err){subs.push({kind:'cfg',cb,err,last:null});start()},
      async set(o){const r=await raw(`/rest/v1/families?id=eq.${FAM}`,{method:'PATCH',headers:{Prefer:'return=minimal'},body:JSON.stringify({cfg:o.json})});if(!r.ok)throw new Error(await errMsg(r))}
    };
    const id=path.replace(/^tx\//,'');
    return{async delete(){const r=await raw(`/rest/v1/tx?family_id=eq.${FAM}&id=eq.${encodeURIComponent(id)}`,{method:'DELETE',headers:{Prefer:'return=minimal'}});if(!r.ok)throw new Error(await errMsg(r));setTimeout(tick,300)},async set(o){const r=await raw('/rest/v1/tx?on_conflict=family_id,id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify({family_id:FAM,id,ord:o.ord||0,data:o})});if(!r.ok)throw new Error(await errMsg(r));setTimeout(tick,400)}}
  },
  collection(name){return{onSnapshot(cb,err){subs.push({kind:'tx',cb,err,last:null});start()}}}
};
const user={async isOwner(){return ROLE==='A'}};
window.claude={use:async n=>{await gate;return n==='db'?db:n==='user'?user:null}};
window.GK={logout,async members(){return Number(await rpc('member_count'))||0},async kick(){const r=await rpc('remove_member');if(r&&r.code)CODE=r.code;return r},async deleteAccount(){await rpc('delete_account');lss('gk-sess',null);sess=null;try{['gk-imprules'].forEach(k=>localStorage.removeItem(k))}catch(e){}},async fn(name,body){const r=await raw('/functions/v1/'+name,{method:'POST',body:JSON.stringify(body)});let j=null;try{j=await r.json()}catch(e){}if(r.status===404)throw new Error('NOFN');if(!r.ok)throw new Error((j&&(j.error||j.message))||('오류 '+r.status));return j},async wipeTx(){const r=await raw(`/rest/v1/tx?family_id=eq.${FAM}`,{method:'DELETE',headers:{Prefer:'return=minimal'}});if(!r.ok)throw new Error(await errMsg(r));setTimeout(tick,300)},get code(){return CODE},get role(){return ROLE}};

document.addEventListener('DOMContentLoaded',()=>{
  if(!U||!K){show('<h1>설정이 필요해요</h1><p>config.js에 Supabase 주소와 공개 키를 넣어 주세요.</p>');return}
  const hp=hashParams();
  if(hp.get('type')==='recovery'&&hp.get('access_token')){resetView({access_token:hp.get('access_token'),refresh_token:hp.get('refresh_token')||''})}
  else if(hp.get('error_description')){try{history.replaceState(null,'',location.pathname)}catch(e){}loginView('login','링크가 만료되었거나 이미 사용되었어요. 비밀번호 찾기를 다시 시도해 주세요.')}
  else if(sess)proceed();else loginView('login');
});
})();

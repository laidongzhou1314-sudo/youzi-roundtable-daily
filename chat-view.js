(()=>{
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const rich=s=>esc(s).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/@([^\s，。；：！？、（）<>]{1,24})/g,'<span class="mention">@$1</span>').replace(/\n/g,'<br>');
 const cleanSpeech=s=>String(s??'').replace(/【\s*模拟\s*】|\[\s*模拟\s*\]/g,'').trim();
 const stockNames=new Set(window.RoundtableStockNames||[]);let stockPattern=null;
 function registerStocks(rows){let changed=false;for(const row of rows||[]){if(row?.name&&row?.code&&!stockNames.has(row.name)){stockNames.add(row.name);changed=true}}if(changed||!stockPattern)stockPattern=stockNames.size?new RegExp([...stockNames].sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g'):null}
 registerStocks([]);
 function stockText(value){return String(value??'').split(/(\*\*[^*\n]+\*\*)/g).map(part=>/^\*\*[^*\n]+\*\*$/.test(part)?rich(part):rich(stockPattern?part.replace(stockPattern,name=>'**'+name+'**'):part)).join('')}
 function speech(value){
  let text=cleanSpeech(value);
  // Remove past broad emphasis and transition words. Highlight only names and
  // concrete actions/conditions, independent of where a sentence starts.
  text=text.replace(/\*\*([^*\n]+)\*\*/g,(_,words)=>{const lead=words.match(/^(?:较上次|相比上次|相比之前|上轮|本轮|本次|目前|当前|接下来)[，、：:\s]*/)?.[0]||'';const point=words.slice(lead.length);return lead+(point&&point.length<=18&&!/^(?:判断依据|失效条件)$/.test(point)?'**'+point+'**':point)});
  const key=/(?:尚未|仍未|未能|并未|无法|不能|不再|不要|不宜|不应|不得|没有|未|不)?(?:再次|重新|仍|继续|已|已经|仍然)?(?:触发(?:冲板|修复|接力)?观察|撤销(?:本次|本轮)?(?:冲板|修复|接力)?观察|观察(?:已)?失效|谨慎观察|维持观察|空仓观察|放量突破|放量回封|缩量回踩|弱转强(?:继续)?待证|主线(?:尚未确认|待证)|量价加速(?:已)?消失|(?:区间放量和价格加速|放量|价格加速)(?:均已|已|均)?消失|跌破成交均价(?:\s*\d+(?:\.\d+)?元)?|跌回成交均价下方|跌破(?:关键点|支撑|前低|开盘价|修复低点)|站稳(?:均价|关键点|支撑)|跌停扩散|负溢价|正溢价|封板质量待证|总龙头(?:与弱转强)?继续待证|未封板|已封板|尚未确认主线|不能确认大单点火)/g;
  text=text.split(/(\*\*[^*\n]+\*\*)/g).map(part=>/^\*\*[^*\n]+\*\*$/.test(part)?part:part.replace(key,word=>'**'+word+'**')).join('');
  return stockText(text);
 }
 const tone=name=>[...String(name)].reduce((n,c)=>n+c.codePointAt(0),0)%7;
 // Crop the supplied reference in the browser; retain the original pixels.
 const portraits={'炒股养家':[46,37,73],'Asking':[291,37,74],'92科比':[544,37,74],'赵老哥':[46,175,74],'著名刺客':[291,175,74],'涅盘重升':[544,175,74],'章盟主':[46,312,74],'陈小群':[291,312,74],'方新侠':[544,312,74],'作手新一':[50,453,85],'小鳄鱼':[420,453,85]};
 const portraitAliases={'92kobe':'92科比','科比':'92科比','刺客':'著名刺客','晏盘':'涅盘重升'};
 function dateTime(value){if(!value)return '时间待补';const time=new Date(value);if(Number.isNaN(time.getTime()))return '时间待补';const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(time).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day+' '+p.hour+':'+p.minute+':'+p.second}
 function newest(items,fallback){const base=Date.parse(fallback)||0;return (items||[]).map((item,index)=>({item,index,time:Date.parse(item.generatedAt||item.createdAt)||base})).sort((a,b)=>b.time-a.time||b.index-a.index).map(x=>x.item)}
 function avatar(name,self=false){const photo=!self&&portraits[portraitAliases[name]||name];if(photo){const [x,y,size]=photo;return `<svg class="avatar avatar-photo" viewBox="${x} ${y} ${size} ${size}" aria-hidden="true" focusable="false"><image href="assets/youzi-reference.jpg" width="800" height="586"/></svg>`}const label=String(name||'圆').replace(/^[\d.\s]+/,'').slice(0,1)||'圆';return `<div class="avatar avatar-tone-${tone(name)}${self?' self-avatar':''}" aria-hidden="true">${esc(label)}</div>`}
 function message(name,body,{subtitle='时间待补',classes=''}={}){return `<article class="chat-message ${classes}" data-speaker="${esc(name)}">${avatar(name)}<div class="message-main"><div class="person message-meta"><b>${esc(name)}</b>${subtitle?`<span>${esc(subtitle)}</span>`:''}</div><div class="message-bubble">${body}</div></div></article>`}
 function voice(v,generatedAt){const subtitle=dateTime(v.generatedAt||v.createdAt||(typeof generatedAt==='string'?generatedAt:null));return message(v.name,`<div class="message-title">${speech(v.view||v.thesis)}</div><div class="message-section"><b class="section-label">判断依据</b><p>${speech(v.reason||v.evidence)}</p></div><div class="message-risk"><b class="section-label">失效条件</b><p>${speech(v.risk||v.invalidation)}</p></div>`,{subtitle,classes:'card reply'})}
 function debate(entries,generatedAt){const groups=new Map();for(const item of entries||[]){const text=cleanSpeech(item.text||item.detail||''),match=text.match(/^【([^】]+)】\s*/);const topic=match?match[1]:'观点交锋';if(!groups.has(topic))groups.set(topic,[]);groups.get(topic).push({name:item.speaker||(item.question||'').replace(/回应$/,'')||'圆桌成员',text:match?text.slice(match[0].length):text})}return [...groups].map(([topic,items])=>`<section class="debate"><h3 class="topic-label">${esc(topic)}</h3>${items.map(v=>message(v.name,`<p class="debate-text">${speech(v.text)}</p>`,{subtitle:dateTime(generatedAt)})).join('')}</section>`).join('')}
 function user(text){return `<article class="self-message"><div class="self-main"><div class="self-name">我</div><div class="user-bubble">${rich(text)}</div></div>${avatar('我',true)}</article>`}
 function intro(text,generatedAt){return message('圆桌助手',`<p>${speech(text)}</p>`,{subtitle:dateTime(generatedAt),classes:'host-message'})}
 function summary(r){return message('圆桌主持',`<div class="message-title">圆桌结论</div><p>${speech(r.conclusion)}</p>${r.watch?.length?`<div class="message-section"><b class="section-label">接下来核验</b><ul class="watchlist">${r.watch.map(x=>`<li>${speech(x)}</li>`).join('')}</ul></div>`:''}${r.missing?.length?`<details class="missing-details"><summary>尚缺的数据（${r.missing.length}项）</summary>${r.missing.map(x=>`<p>${speech(x)}</p>`).join('')}</details>`:''}`,{subtitle:dateTime(r.generatedAt),classes:'host-message'})}
 window.ChatView={escape:esc,rich,speech,stockText,registerStocks,dateTime,newest,voice,debate,user,intro,summary,message};
})();

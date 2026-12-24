'use strict';
const $=s=>document.querySelector(s), main=$('#main'),panel=$('#panel'), localKey='mori-local-v1:'+(document.baseURI?new URL('./',document.baseURI).pathname:'./');
let now=dateKey(),db=fresh(),page=0,focusDay=0,locked=false,notice,offline=false,restAt=0;
const icons=[
'<path d="M3 11 12 3l9 8v9H3Z"/><path d="M10 20v-6h4v6"/>',
'<path d="M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12"/>',
'<path d="M3 11h18c-1 6-4 9-9 9s-8-3-9-9ZM8 20h8M7 8c2-1-1-3 1-5m4 5c2-1-1-3 1-5m4 5c2-1-1-3 1-5"/>',
'<path d="M4 20V5m0 15h16M7 15l4-5 3 3 6-8"/>',
'<path d="M4 7h4m4 0h8M4 17h9m4 0h3"/><circle cx="10" cy="7" r="2"/><circle cx="15" cy="17" r="2"/>',
'<path d="M20 15a9 9 0 1 1-11-11 9 9 0 0 0 11 11Z"/>',
'<path d="m5 12 5 5 9-10"/>',
'<path d="M6 6l12 12M6 18 18 6"/>',
'<path d="M12 5v14M5 12h14"/>',
'<circle cx="12" cy="13" r="8"/><path d="M12 9v5l3 1M10 2h4"/>',
'<path d="M20 4c-10 1-16 3-16 10a6 6 0 0 0 6 6q11 0 10-16ZM4 21l10-10"/>'
];
const icon=i=>'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[i]+'</svg>';
const esc=t=>String(t??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(go,t,cl='soft',attr='')=>'<button type="button" data-go="'+go+'" class="'+cl+'" '+attr+'>'+t+'</button>';
const field=(name,label,val,lo,hi,step='0.1',req=true)=>'<label>'+label+'<input type="number" inputmode="'+(step===1?'numeric':'decimal')+'" name="'+name+'" value="'+esc(val)+'" min="'+lo+'" max="'+hi+'" step="'+step+'" '+(req?'required':'')+'></label>';
const clockfield=(name,label,val)=>'<label>'+label+'<input type="time" name="'+name+'" value="'+esc(val)+'"></label>';
const link=(url,label)=>'<a href="'+url+'" rel="noopener noreferrer" target="_blank">'+label+'</a>';
const day=()=>db.log[now]||{};
const pos=()=>position(db,now);
const plan=()=>plans[pos().index];
const c=()=>db.config;
// Anchor meals and training to waking, and wind-down time to bedtime.
function time(m,t=c()){
 const offset=(m===1350||m===1290)?minOf(t.bed||'22:30')-1350:minOf(t.wake||'07:00')-420;
 return fmt(m+offset+t.shift*15)
}
const pct=(v,t)=>t>0?Math.min(100,Math.round(v*100/t)):0;
const row=(a,b,cl='')=>'<div class="row '+cl+'">'+a+b+'</div>';
const card=(t,cls='')=>'<section class="box '+cls+'">'+t+'</section>';
const title=(t,sub)=>row('<h2>'+t+'</h2>',sub||'','title');
const muted=t=>'<p class="muted">'+t+'</p>';
const pill=t=>'<span class="pill">'+t+'</span>';
const group=t=>'<div class="group">'+t+'</div>';
const info=t=>'<div class="hint">'+t+'</div>';
const line=t=>'<div class="line">'+t+'</div>';
const blocks=(a,b)=>'<div class="layout"><div class="stack">'+a+'</div><div class="stack">'+b+'</div></div>';
const tabs=['今天','训练','三餐','记录'];
function notify(t){if(panel.open){alert(t);return}clearTimeout(notice);$('#toast').textContent=t;$('#toast').hidden=false;notice=setTimeout(()=>$('#toast').hidden=true,2600)}
function warning(t){$('#fail').textContent=t;$('#fail').hidden=false}
function read(){
 try{
  const raw=localStorage.getItem(localKey),value=raw?JSON.parse(raw):fresh();
  if(!checkBackup(value,now))throw Error();
  db=prepareData(value);locked=false;$('#fail').hidden=true
 }
 catch{locked=true;warning('未能读取本机数据，已暂停写入。请检查设备日期、浏览器存储权限或恢复备份。')}
}
function update(fn,msg){
 if(dateKey()!==now){rollover();notify('已跨天，请重新填写。');return false}
 if(locked){notify('存储不可用，请先从设置中恢复。');return false}
 const copy=JSON.parse(JSON.stringify(db));
 const d=copy.log[now]??={};d.idx=pos().index;fn(d,copy);
 if(!checkBackup(copy,now)){notify('有一项超出可记录范围，请检查。');return false}
 try{localStorage.setItem(localKey,JSON.stringify(copy))}
 catch{warning('没有保存成功。请检查浏览器存储空间和权限。');return false}
 db=copy;panel.close();render();if(msg)notify(msg);return true
}
function modal(h,t,act='',button='保存'){
 panel.innerHTML=row('<h2 id="heading">'+h+'</h2>',btn('close',icon(7),'icon','aria-label="关闭"'),'title')+(act?'<form id="editor" data-save="'+act+'">'+t+'<button class="primary full" type="submit">'+button+'</button></form>':t);
 if(!panel.open)panel.showModal();panel.scrollTop=0
}
function header(h,sub){return '<div class="pageh"><h1>'+h+'</h1>'+muted(sub)+'</div>'}
function hero(){
 const d=day(),p=pos(),rest=p.index===5,flag=d.done==='rest',finished=!!d.done;
 let words=flag?'今天多休一天':finished?'今天完成了':rest?'今天休息':plan()[1];
 let note=finished?'下一次 · '+plans[flag?p.index:(p.index+1)%6][1]:rest?'散步、备菜，给身体一点时间':time(990)+' 训练 · '+(plan().length-4)+' 个动作';
 return '<section class="hero"><div class="eyebrow">第 '+p.round+' 轮　/　'+(p.index+1)+' · 6</div><h1>'+words+'</h1><p>'+note+'</p>'+btn('tab1',finished?'查看记录':rest?'恢复安排':d.sets?.length?'继续训练':'开始训练','primary')+'</section>'
}
function strip(idx,go){
 return '<div class="strip">'+plans.map((p,i)=>btn(go+i,'<span>0'+(i+1)+'</span>'+p[0],(i===idx?'pick ':'')+(i===pos().index?'due':''),'aria-pressed="'+(i===idx)+'" aria-label="第'+(i+1)+'日 '+p[1]+'"')).join('')+'</div>'
}
function bars(){
 const totals=macros(day()),targets=[c().cal,c().protein,Math.round((c().cal-4*c().protein-9*c().fat)/4),c().fat];
 return '<div class="metrics">'+targets.map((n,i)=>'<div><div class="label">'+['热量','蛋白质','碳水','脂肪'][i]+'</div><strong>'+Math.round(totals[i])+'</strong><small> / '+n+(i?' g':' kcal')+'</small><div class="bar"><i style="width:'+pct(totals[i],n)+'%"></i></div></div>').join('')+'</div>'
}
function shortDate(k){return k.slice(5).replace('-','/')}
function todayView(){
 let d=day(),p=pos(),a=macros(d),s=hours(d.sleep,d.up);
 let left=hero()+card(title('六日循环',btn('tab1','查看计划','link'))+strip(p.index,'show')+muted(d.done==='rest'?'加休已记录，训练顺序保留。':p.round===1&&p.index!==5?'这轮先找回动作，每个动作 1 组就好。':plan()[2]));
 let right=card(title('今天吃了什么',btn('tab2','记一餐','link'))+bars()+muted(!a[0]?'从一顿家常饭开始，按实际吃的分量记。':a[1]>=c().protein?'今天蛋白质已达到参考量。':'还有约 '+Math.ceil(c().protein-a[1])+' g 蛋白质，先把正餐算进去。'));
 right+=card(title('今晚好好睡',btn('schedule','调作息','link'))+'<div class="sleep"><span>'+icon(5)+time(1350)+' 入睡</span><span>'+time(420)+' 起床</span></div>'+muted(time(1290)+' 结束游戏，关掉亮屏，洗漱放松。')+line(row('<span>昨夜　'+duration(s)+'</span>',btn('log',s?'编辑':'记录','link'))));
 right+=card(row('<div><h2>晨重和腰围</h2>'+muted((d.weight?d.weight+' kg':'晨重未填')+' · '+(d.waist?d.waist+' cm':'腰围可选'))+'</div>',btn('log','记一下')));
 return blocks(left,right)
}
function setsFor(d,i){return (d.sets||[]).filter(a=>a[0]===i)}
function lastSet(i){const k=keys(db).reverse().find(k=>k<now&&db.log[k].idx===pos().index&&setsFor(db.log[k],i).length);return k?setsFor(db.log[k],i).at(-1):null}
function formatSet(a){return (a[1]?a[1]+' kg':'自重')+' × '+a[2]+' 次'}
function lessons(i){
 const curl='https://www.bilibili.com/video/BV1nY4y1L7iG/',tri=plans[4][3];
 const topics=[
 [[plans[0][3],'一副哑铃练背'],[curl,'上斜弯举']],
 [[plans[1][3],'练胸基础动作'],[tri,'双哑铃臂屈伸']],
 [[plans[2][3],'侧平举训练记录']],
 [[plans[3][3],'臀腿基础动作']],
 [['https://www.bilibili.com/video/BV11e411y7f6/','二头训练'],[tri,'双哑铃臂屈伸']]
 ];
 return line('<b>B 站 · 烧毁一切就是美</b><div class="videos">'+topics[i].map(([url,t])=>link(url,t+' ↗')).join('')+'</div><small>按部位看示范，动作和组数按复训计划调整。</small>')
}
function workout(){
 const d=day(),p=pos(),a=plans[focusDay],owned=focusDay===p.index,preview=!owned,rest=focusDay===5,blocked=d.mood>=2;
 let left=card(title('我的六日循环',preview?btn('tab1','回到今天','link'):pill('第 '+p.round+' 轮'))+strip(focusDay,'show')+line('<h2>'+a[1]+(preview?' · 预览':'')+'</h2>'+muted(a[2]))+(rest?'':lessons(focusDay)));
 if(owned&&!d.done&&!rest)left+=card(title('身体感觉怎么样？')+'<div class="checks">'+recovery.map((t,i)=>btn('mood'+i,t,d.mood===i?'pick':'soft','aria-pressed="'+(d.mood===i)+'"')).join('')+'</div>'+info(tips[d.mood??0])+btn('soreness','酸痛时怎么安排','link'));
 left+=card(title('复训节奏')+muted(p.round===1?'热身后每个动作先做 1 组，约 12–15 次。不用追旧重量，动作不稳就停。':p.round===2?'恢复好时，背、胸、腿的第一个动作可做 2 组。其他动作保持 1 组。':'先稳定到每个动作 2 组，逐渐到 2–3 组。次数到上限且能控制，再加最小一档。')+btn('coach','增肌进阶建议','link'));
 let right='';
 if(owned&&d.done)right+=card(title(d.done==='rest'?'今天加休':'今天已完成',btn('undo','撤销','link'))+muted('下一个训练日 · '+plans[d.done==='yes'?(p.index+1)%6:p.index][1]));
 if(!rest)right+=card(title(preview?'动作预览':'动作和组数',pill(preview?'仅浏览':(d.sets?.length||0)+' 组已记'))+a.slice(4).map(([name,cue,side],i)=>{
 let sets=owned?setsFor(d,i):[],prev=owned?lastSet(i):null,target=p.round===1?1:p.round===2?([0,1,3].includes(focusDay)&&!i?2:1):2;
 let action=owned&&!d.done&&!blocked?btn('set'+i,icon(8)+'记一组','soft small'):'';
 return line(row('<b>'+name+'</b>',action)+muted(cue)+muted((side?'每侧 ':'')+target+' 组参考'+(prev?' · 上次 '+formatSet(prev):''))+sets.map((g,j)=>row('<span>'+icon(6)+'第 '+(j+1)+' 组　'+formatSet(g)+'</span>',!d.done?btn('del'+i+'-'+j,'删除','link'):'','record')).join(''))
 }).join(''));
 if(owned&&!d.done)right+=card((rest?muted('今天不必打卡运动。按计划休息也算完成。'):muted(blocked?'请先恢复，不用补课。':'记录实际完成的动作，完成后明天自动切换。'))+group((!rest?btn('delay','加休一天'):'')+(!blocked||rest?btn('finish',rest?'完成恢复日':'完成训练','primary'):'') )+(!rest&&!blocked?btn('timer',icon(9)+'组间休息 90 秒','link'):''));
 if(preview&&rest)right+=card(muted('轻松走走，适当放松，下一轮回到背日。'));
 return header('训练','可调哑铃 · 卧推椅　/　单只最高 '+c().dumbbellKg+' kg')+blocks(left,right)
}
function breakfastSource(id){
 if(['b19','b20','b09'].includes(id))return ['BV1aLhYzgEFu','隔夜燕麦','参考隔夜燕麦的主题，水果和奶制品可以按家里现有食材换。'];
 if(['b02','b05','b07','b15','b18'].includes(id))return ['BV1vx4y1R7pT','鸡蛋与豆制品早餐','参考鸡蛋和豆制品的搭配，用豆浆或豆腐配主食。'];
 if(['b17','b08','b10','b13','b16'].includes(id))return ['BV1BwpLz2EQn','平民增肌早餐',id==='b17'?'按视频标题的约 45 g 蛋白质思路，用鸡肉、鸡蛋和豆腐组合。':'参考平民增肌早餐，换成家里方便准备的蛋白质食物。'];
 return ['BV1Ls7mzWEy2','一顿正常人的减脂早餐','这是复训期的家常备选，保留足量主食，按全天摄入安排。']
}
function breakfastLink(id){
 const [bv,t]=breakfastSource(id);
 return '<div class="videos breakfast">'+link('https://www.bilibili.com/video/'+bv+'/','B 站 · 烧毁一切就是美 · '+t+' ↗')+'</div>'
}
function breakfastRef(id){return info(breakfastSource(id)[2]+' 食材、克数和步骤为家用改编。'+breakfastLink(id))}
const mealNames=['早餐','午餐','晚餐','可选加餐'];
const recipeChoices=()=>cookbook.menu(day(),pos().index);
function plate(){return recipeChoices().map(r=>r.meal)}
let menuSlot=0,filterMode='all',searchTerm='';
function walkText(){
 const km=c().walk,kg=weightAvg(db,now)??c().referenceKg;
 return '日均步行 '+km+' km，净消耗约 '+walkEnergy(km,kg)+' kcal，已计入目标。'
}
function walking(){
 const t=c(),avg=weightAvg(db,now),k=avg??t.referenceKg,km=day().km;
 const summary=info(walkText())+muted('按平路时速约 4 公里估算，扣除这段时间静坐也会消耗的热量。'+(avg?'采用近 7 天平均晨重 '+k+' kg。':'还没有近期晨重，先采用参考体重 '+k+' kg。'));
 const walked=line(row('<b>平常走路</b>',t.walk+' km · 约 '+walkEnergy(t.walk,k)+' kcal')+row('<b>今天实际</b>',km!=null?km+' km · 约 '+walkEnergy(km,k)+' kcal':'尚未记录')+btn('log','记今天的公里数','link'));
 const energy=line(row('<b>静息消耗估计</b>','约 '+restingEnergy(t)+' kcal / 天')+muted('用设置里的年龄、性别、身高和参考体重按 Mifflin–St Jeor 公式估算。全天消耗还受日常活动、消化和训练影响。'));
 modal('步行和热量',summary+walked+energy+line('<b>先观察两个星期</b>'+muted('每日总热量按包含日常步行设置。距离只用于估算，不重复加餐。观察晨重均值、腰围和训练表现后再调整目标。'))+btn('settings','修改资料和目标','primary full'))
}
function mealSize(m){return '约 '+Math.round(m[2])+' kcal · 蛋白质 '+Math.round(m[3])+' g'}
function picker(i,keep=false){
 menuSlot=i;if(!keep){filterMode='all';searchTerm=''}
 const lockedMeal=!!dataFor(day(),i);
 modal(mealNames[i]+'食谱','<label>按菜名或食材搜索<input type="search" name="search" id="dishSearch" placeholder="试试番茄、鸡胸肉或虾仁" value="'+esc(searchTerm)+'" autocomplete="off"></label><div id="filterTags" class="filters"></div>'+(lockedMeal?muted('这餐已经记过，仍可查看和收藏其他食谱。'):'')+'<div id="results"></div>');
 renderChoices()
}
function renderChoices(){
 const stars=c().stars||[],list=cookbook.find(menuSlot,searchTerm,filterMode,stars),current=recipeChoices()[menuSlot].id;
 $('#filterTags').innerHTML=[['all','全部'],['fast','15 分钟内'],['stars','已收藏']].map(([mode,name])=>btn('filter-'+mode,name,mode===filterMode?'pick':'soft','aria-pressed="'+(mode===filterMode)+'"')).join('');
 $('#results').innerHTML='<small role="status">'+list.length+' 份食谱</small>'+list.map(r=>btn('view-'+r.id,'<span><b>'+esc(r.meal[0])+'</b><small>'+r.minutes+' 分钟 · '+mealSize(r.meal)+'</small></span><span>'+(stars.includes(r.id)?'★ ':'')+(r.id===current?'已选':'›')+'</span>','option')).join('')+(!list.length?muted(filterMode==='stars'?'这里还没有匹配的收藏。进入食谱后，点“收藏”就可以存起来。':'没有找到这道菜。可以换一个食材名，或选择“全部”。'):'')
}
function dishDetail(i,id,fromList){
 menuSlot=i;
 const r=cookbook.book[id],f=r.meal,star=(c().stars||[]).includes(id),active=recipeChoices()[i].id===id,recorded=!!dataFor(day(),i);
 const actions=group(btn('star-'+id+'-'+(fromList?1:0),star?'★ 已收藏':'☆ 收藏')+(recorded?btn('close','看完了','primary'):active?btn('meal'+i,'记这餐','primary'):btn('choose-'+id,'选作'+mealNames[i],'primary')));
 const parts=r.items.map(([n,a,u])=>row('<span>'+esc(n)+'</span>','<b>'+a+' '+u+'</b>','part')).join('');
 modal(mealNames[i]+' · 一人份',(fromList?btn('backList','‹ 返回选菜','link'):'')+'<h2>'+esc(f[0])+'</h2>'+muted('约 '+r.minutes+' 分钟 · '+mealSize(f))+'<small>碳水 '+f[4]+' g　脂肪 '+f[5]+' g</small>'+actions+(i===0?breakfastRef(id):'')+line('<h3>准备食材</h3><div class="parts">'+parts+'</div>'+muted('米饭按熟重，其他食材按可食部分称。肉、鱼和蔬菜按生重。水按需加，盐按口味少放。'))+line('<h3>具体做法</h3><ol class="steps">'+r.steps.map(t=>'<li>'+esc(t)+'</li>').join('')+'</ol>')+muted('时间按已有熟饭等材料估算。生熟分开，肉、蛋和水产彻底煮熟。')+(!active&&!recorded?btn('choose-'+id,'选作'+mealNames[i],'primary full'):''))
}
function kitchen(){
 const d=day(),a=macros(d),choices=recipeChoices(),gap=Math.max(0,c().protein-a[1]);
 const planned=Object.assign(choices.map(r=>r.meal),d.meals||{});if(d.skipSnack&&!d.meals?.[3])delete planned[3];const projected=macros({meals:planned});
 let left=card(title('今日摄入',btn('settings','目标设置','link'))+bars()+line(muted(walkText())+btn('walk','查看步行估算','link')));
 left+=card(title('今天吃什么',btn('change','换一套','link'))+'<small>按餐挑选 · '+Object.keys(cookbook.book).length+' 份食谱</small>'+info('预计全天 '+mealSize(['','',...projected])+(d.skipSnack?'，已去掉加餐。':'，含可选加餐。')+'吃完点“记这餐”才会计入摄入。')+choices.map((r,i)=>{
 const item=dataFor(d,i),f=item||r.meal;
 if(i===3&&d.skipSnack&&!item)return line(row('<small>今天不加餐</small>',btn('toggleSnack','恢复加餐','link')));
 return line(row('<small>'+mealNames[i]+' · '+time([450,720,1110,930][i])+'</small>',item?pill('已记录'):btn('pick'+i,'换菜','link'))+'<h3>'+esc(f[0])+'</h3><small>'+(!item?r.minutes+' 分钟 · ':'')+mealSize(f)+'</small>'+row(btn('recipe'+i,'材料和做法','link'),btn('meal'+i,item?'编辑记录':'记这餐','soft small'),'recipeActions')+(item?btn('pick'+i,'逛逛食谱','link'):'')+(i===0?breakfastLink(r.id):'')+(i===3&&!item?btn('toggleSnack','今天不用加餐','link'):''))
 }).join('')+[4,5].map(i=>{const f=dataFor(d,i);return f?line(row('<b>'+esc(f[0])+'</b>',btn(i===4?'powder':'meal5','修改','link'))+muted(mealSize(f))):''}).join(''));
 let right=card(title('厨房备忘',pill('一人份'))+muted('饭用熟重，肉、鱼、蔬菜用生重。食材和用油都算入估值，品牌和烹调方式会影响实际营养。')+btn('list','查看采购清单','primary full')+line('<b>B 站 · 好人松松</b>'+link('https://www.bilibili.com/video/BV1zu4m1N76R/?p=2','增肌减脂饮食底表')+link('https://www.bilibili.com/video/BV1zu4m1N76R/?p=3','饮食全解')+link('https://www.bilibili.com/video/BV1yX4y1q7LP/','健身新手的饮食完全手册')+muted('参考配餐思路，食谱与用量按居家复训另配。')));
 right+=card(title('蛋白粉',pill('按需补充'))+muted(!gap?'已达到今天的蛋白质参考量。':'距离目标还有约 '+Math.ceil(gap)+' g 蛋白质。先记完其余正餐，再补差额。')+muted('目前标签按每 '+c().portion+' g 粉含 '+c().whey+' g 蛋白质计算，可在设置修改。')+group(btn('powder',d.meals?.[4]?'修改粉量':'记录蛋白粉')+btn('meal5',d.meals?.[5]?'编辑加餐':'其他食物')));
 return header('三餐','挑一道想吃的，按实际分量记录。')+blocks(left,right)
}
function spark(series,suffix){
 const pts=series.slice(-14);
 if(pts.length<2)return muted(pts.length?'再记录一次就能看到变化。':'首次记录后，将从这里开始追踪变化。');
 const v=pts.map(x=>x[1]),lo=Math.min(...v),span=Math.max(.5,Math.max(...v)-lo);
 const xy=pts.map((x,i)=>[12+276*i/(v.length-1),68-52*(x[1]-lo)/span]);
 return '<figure><svg role="img" aria-label="最近'+pts.length+'次测量，'+v.join('、')+suffix+'" viewBox="0 0 300 86"><path fill="#def2e8" d="M12 80 L'+xy.join(' L')+' L288 80Z"/><polyline points="'+xy.join(' ')+'" fill="none" stroke="#287962" stroke-width="2.4" stroke-linejoin="round"/>'+xy.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="3.8" fill="#1b6753"/>').join('')+'</svg>'+row('<small>'+shortDate(pts[0][0])+' · '+pts[0][1]+' '+suffix+'</small>','<small>'+shortDate(pts.at(-1)[0])+' · '+v.at(-1)+' '+suffix+'</small>')+'</figure>'
}
let historyLimit=14;
function journal(){
 const all=keys(db).filter(k=>{const d=db.log[k];return d.weight||d.waist||d.km!=null||d.up||d.sleep||d.done||d.sets?.length||d.mood!=null||Object.keys(d.meals||{}).length});
 const wk=all.filter(k=>k>addDate(now,-7)), w=weightAvg(db,now), prior=weightAvg(db,addDate(now,-7)),n=wk.filter(k=>db.log[k].weight).length;
 const series=all.filter(k=>db.log[k].weight).map(k=>[k,db.log[k].weight]),delta=prior&&w?+(w-prior).toFixed(2):null;
 const nights=wk.map(k=>hours(db.log[k].sleep,db.log[k].up)).filter(Boolean),work=wk.filter(k=>db.log[k].idx<5&&db.log[k].done==='yes').length;
 const latestWaist=all.filter(k=>db.log[k].waist).map(k=>[k,db.log[k].waist]);
 const avg=nights.length?duration(Math.round(nights.reduce((a,b)=>a+b,0)/nights.length)):'待记录';
 let left=card(title('近 7 天',btn('log','记晨重和睡眠','link'))+group('<div class="stat"><small>晨重均值</small><h2>'+(w?w+' kg':'待记录')+'</h2></div><div class="stat"><small>力量训练</small><h2>'+work+' 次</h2></div>')+spark(series,'kg')+muted('晨重 '+n+' 次'+(delta!=null?'，较上个 7 天 '+(delta>0?'+':'')+delta+' kg':'，缺失的记录不计入平均。'))+line(row('<b>睡眠时长均值</b>','<span>'+avg+'</span>')+muted(nights.length+' 晚已记录，按起床日归档。'))+line(row('<b>最近腰围</b>','<span>'+(latestWaist.length?latestWaist.at(-1)[1]+' cm':'未记录')+'</span>')+(latestWaist.length>1?spark(latestWaist,'cm'):'')));
 const trips=wk.map(k=>db.log[k].km).filter(x=>x!=null);
 left+=card(title('本周步行',btn('log','记步行','link'))+muted(trips.length?'近 7 天已记 '+trips.length+' 天，共 '+Number(trips.reduce((a,b)=>a+b,0).toFixed(1))+' km。':'没有记录时不假设已经走完。')+muted(walkText())+btn('walk','估算方式','link'));
 let suggestion='先用两个完整星期观察晨重、腰围、动作表现。体重稳定而力量提高，就继续保持。';
 if(n>=3&&delta!=null&&all.filter(k=>k>addDate(now,-14)&&k<=addDate(now,-7)&&db.log[k].weight).length>=3){
 suggestion=delta>.4?'暂时不用再加餐。观察腰围变化，也留意水分、盐和测量条件。':delta<-.2?'晨重均值在下降。如果继续下降且训练乏力，可适量多吃些主食。':'变化不大。看同样的重量能否稳定多做一两次，别只盯体重。'
 }
 left+=card(title('这周的提示')+muted(suggestion)+btn('coach','怎么进阶','link'));
 const right=card(title('训练与生活',pill(all.length+' 天'))+(all.length?all.slice(-historyLimit).reverse().map(k=>{
 const d=db.log[k],p=plans[d.idx??0],t=macros(d),dur=hours(d.sleep,d.up),meals=Object.values(d.meals||{});
 return '<details class="line"><summary><b>'+k+'</b>　'+(d.done==='rest'?'加休':d.done?p[1]:d.sets?.length?'已练 '+d.sets.length+' 组':'生活记录')+'</summary>'+muted([d.weight?d.weight+' kg':'',d.km!=null?'步行 '+d.km+' km':'',d.waist?'腰围 '+d.waist+' cm':'',dur?d.sleep+' – '+d.up+' · '+duration(dur):'',d.mood!=null?recovery[d.mood]:''].filter(Boolean).join('　'))+(d.sets||[]).map(s=>'<p>'+esc(p[s[0]+4]?.[0]||'动作')+' · '+formatSet(s)+'</p>').join('')+(meals.length?muted(meals.map(r=>esc(r[0])).join('、'))+muted('约 '+Math.round(t[0])+' kcal，蛋白质 '+Math.round(t[1])+' g'):'')+'</details>'
 }).join(''):muted('还没有条目。你记录的睡眠、训练和饮食会出现在这里。'))+(all.length>historyLimit?btn('older','更早的记录','link'):''));
 return header('记录','按实际记录计算，体重是参考，力量和恢复也同样重要。')+blocks(left,right)
}
function render(){
 const dt=new Date(now+'T12:00:00');
 $('#today').textContent=(dt.getMonth()+1)+'月'+dt.getDate()+'日　周'+'日一二三四五六'[dt.getDay()];
 $('#gear').innerHTML=icon(4);
 $('#nav').innerHTML=tabs.map((t,i)=>btn('tab'+i,icon(i)+t,page===i?'current':'',page===i?'aria-current="page"':'')).join('');
 main.innerHTML=[todayView,workout,kitchen,journal][page]();
}
function rollover(){
 if(now===dateKey())return;
 now=dateKey();panel.close();focusDay=pos().index;render()
}
function routePage(i,f){
 panel.close();page=i;focusDay=f??pos().index;render();window.scrollTo(0,0)
}
function addSet(i){
 let a=plan()[i+4],prev=setsFor(day(),i).at(-1)||lastSet(i);
 modal(a[0],muted(a[1])+group(field('kg','单只重量 · kg',prev&&prev[1]<=c().dumbbellKg?prev[1]:'',0,c().dumbbellKg,0.01)+field('reps',(a[2]?'每侧':'实际')+'次数',prev?.[2]??'',1,100,1))+muted('自重记 0 kg。第一轮从轻重量开始，一组就可以。')+'<label class="opt"><input type="checkbox" name="timer" checked>记完开始 90 秒休息计时</label>','set'+i,'保存这一组')
}
function logForm(){
 const d=day();
 modal('身体与睡眠记录',muted('选填，睡眠归入醒来的这一天。')+group(field('weight','晨重 · kg',d.weight,25,350,.1,false)+field('waist','腰围 · cm',d.waist,30,250,.1,false))+field('km','今天已走 · km（选填）',d.km,0,100,.1,false)+group(clockfield('sleep','昨晚实际入睡',d.sleep)+clockfield('up','今天实际起床',d.up))+'<div id="calc" class="hint"></div>','log'); sleepCalc()
}
function sleepCalc(){
 const f=$('#editor').elements;$('#calc').textContent='睡眠时长　'+duration(hours(f.sleep.value,f.up.value))
}
function schedule(){
 const times=group(clockfield('bed','目标入睡',c().bed??'22:30')+clockfield('wake','目标起床',c().wake??'07:00'));
 modal('设置作息',muted('先选择目标时间。滑块放在最右边就按目标执行，向左可以把当前阶段的作息整体推后。')+times+'<div id="scheduleDisplay"></div><label>当前阶段<input aria-label="当前阶段作息" type="range" name="phase" min="0" max="28" value="'+(28-c().shift)+'"></label>'+row('<small>推后 7 小时</small>','<small>目标时间</small>')+group(btn('later','推后 15 分钟')+btn('earlier','提前 15 分钟'))+muted('只调整计划时间，不改手机闹钟。'+link('https://support.apple.com/zh-cn/guide/iphone/iph304a683a0/27/ios/27','设置 iPhone 睡眠定时')),'schedule','保存当前阶段'); showSchedule()
}
function showSchedule(){
 const input=$('#editor').elements,f=input.phase;
 const t={bed:input.bed.value||'22:30',wake:input.wake.value||'07:00',shift:28-Number(f.value)};
 f.setAttribute('aria-valuetext',time(1350,t)+' 入睡');
 $('#scheduleDisplay').innerHTML='<div class="sleep"><b>'+time(1350,t)+' 入睡</b><b>'+time(420,t)+' 起床</b></div>'+[[420,'起床，拉开窗帘，散步晒太阳'],[450,'早餐'],[720,'午饭'],[990,pos().index===5||day().done==='rest'?'放松或散步':'训练'],[1110,'晚饭'],[1290,'结束游戏，洗漱放松']].map(([m,label])=>row('<b>'+time(m,t)+'</b>',label,'timeitem')).join('');
 $('[data-go="later"]').disabled=+f.value===0;$('[data-go="earlier"]').disabled=+f.value===28
}
function mealForm(i){
 const old=dataFor(day(),i),m=old||plate()[i]||['','','','','',''];
 modal(['早餐','午餐','晚餐','可选加餐','','其他食物合计'][i],'<label>吃了什么<input type="text" name="name" maxlength="64" value="'+esc(m[0])+'" placeholder="例如自制鸡肉饭" required></label><label>食材与分量<textarea rows="2" name="desc" maxlength="480">'+esc(m[1])+'</textarea></label>'+group(field('cal','热量 · kcal',m[2],0,10000,.1)+field('pro','蛋白质 · g',m[3],0,1000,.1))+group(field('carb','碳水 · g',m[4],0,1000,.1)+field('fat','脂肪 · g',m[5],0,1000,.1))+muted('按这一餐合计。修改菜名或食材后，请一并修改营养值。')+(old?btn('remove'+i,'删除记录','danger link'):''),'meal'+i,'保存这餐')
}
function shake(){
 const old=dataFor(day(),4);
 const gap=Math.max(0,c().protein-macros(day())[1]+(old?old[3]:0)),suggested=Math.round(gap*c().portion/c().whey);
 const ref=gap>c().whey?'计划内的正餐先吃够，再估算需要补充的量。':gap>0?'如果正餐已经吃完，按当前标签换算约 '+suggested+' g 粉。':'这一天已达到参考量，无需额外补充。';
 modal('蛋白粉记录',info(ref)+muted('每 '+c().portion+' g 粉含 '+c().whey+' g 蛋白质。默认标签为示例，请按包装核对。')+group(field('g','实际粉量 · g',old?parseFloat(old[1]):'',.1,500,.1)+field('kcal','这次总热量 · kcal',old?.[2]??'',0,5000,.1))+'<div id="shakeHint" class="muted"></div>'+btn('settings','修改包装数据','link')+(old?btn('remove4','删除记录','link danger'):''),'powder','记录这次摄入');powCalc()
}
function powCalc(){const weight=Number($('#editor').elements.g.value);$('#shakeHint').textContent='折合蛋白质 '+(weight*c().whey/c().portion).toFixed(1)+' g · 碳水和脂肪可记入其他食物。'}
function shopping(span=2){
 const d=day(),j=((d.menu??pos().index)+1)%6,remaining=recipeChoices().filter((r,i)=>!dataFor(d,i)&&!(i===3&&d.skipSnack)),next=cookbook.menu({},j);
 const goods=cookbook.groceries(remaining.concat(span===2?next:[]));
 modal('采购清单',group(btn('shop1','今天剩余',span===1?'pick':'soft')+btn('shop2','加下一套',span===2?'pick':'soft'))+muted('今天只统计未记录的餐。米饭标的是熟重，家里已有的可以勾掉。')+(span===2?'<details class="line"><summary>下一套菜单 '+(j+1)+' · 含加餐</summary>'+next.map(r=>muted(r.meal[0])).join('')+'</details>':'')+(goods.length?goods.map(([n,v,u])=>'<label class="opt shop"><input type="checkbox"><span>'+esc(n)+'</span><b>'+v+' '+u+'</b></label>').join(''):muted('今天已没有待做的餐。'))+btn('close','完成备菜','primary full'))
}
function settings(){
 const t=c();
 const sex='<label>性别<select name="sex"><option value="male" '+(t.sex==='male'?'selected':'')+'>男</option><option value="female" '+(t.sex==='female'?'selected':'')+'>女</option></select></label>';
 const profile='<details class="profile"><summary><b>基础资料和器械</b><br><small>'+t.age+' 岁 · '+(t.sex==='female'?'女':'男')+' · '+t.height+' cm · '+t.referenceKg+' kg</small></summary>'+group(field('age','年龄 · 岁',t.age,18,110,1)+sex)+group(field('height','身高 · cm',t.height,80,250,.1)+field('referenceKg','参考体重 · kg',t.referenceKg,25,350,.1))+field('dumbbellKg','单只哑铃上限 · kg',t.dumbbellKg,.01,500,.01)+muted('参考体重用于估算消耗，不计入晨重记录。修改资料后，每日营养目标仍由你手动决定。')+'</details>';
 modal('目标与备份',profile+muted('按两周试行。每日总热量已含步行，调整公里数只改变估算。')+field('walk','平常每天走路 · km',t.walk,0,100,.1)+group(field('cal','每天热量 · kcal',t.cal,1200,6000,1)+field('protein','蛋白质 · g',t.protein,30,250,1))+group(field('fat','脂肪 · g',t.fat,25,200,1)+'<div id="carb" class="stat"></div>')+'<h3>蛋白粉包装上的值</h3>'+group(field('portion','每份粉重 · g',t.portion,1,200)+field('whey','每份蛋白质 · g',t.whey,1,200))+'<button type="submit" class="primary full">保存目标</button>'+line('<h3>设备上的数据</h3>'+muted('记录保存在当前浏览器。同一设备共用一个浏览器配置时，也会共用记录。换设备或清除网站数据前请导出备份，并妥善保管。')+group(btn('export','导出备份')+btn('import','导入备份'))+'<input hidden type="file" id="restore" accept=".json,application/json">'+muted(offline?'应用资源已缓存。教学链接仍需联网。':'尚未确认离线缓存，请保持联网。')),'prefs','关闭');
 const f=$('#editor');f.lastElementChild.remove();carbCalc()
}
function carbCalc(){const t=$('#editor').elements;$('#carb').textContent='碳水约 '+Math.round((+t.cal.value-4*t.protein.value-9*t.fat.value)/4)+' g'}
function saveFile(){
 if(locked)return;
 const a=document.createElement('a');a.download='mori-'+now+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(db)],{type:'application/json'}));document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
async function restoreFile(file){
 if(!file)return;
 try{
 if(file.size>5000000)throw Error();
 const data=JSON.parse(await file.text());if(!checkBackup(data,now))throw Error();
 if(!confirm('备份共含 '+keys(data).length+' 天，将替换本机现有记录。确定恢复？'))return;
 const migrated=prepareData(data);localStorage.setItem(localKey,JSON.stringify(migrated));db=migrated;locked=false;$('#fail').hidden=true;routePage(0);notify('已恢复备份')
 }catch{alert('不能导入。请检查文件、设备日期和剩余空间。')}
}
function submit(e){
 e.preventDefault();const f=e.target,action=f.dataset.save;
 const v=Object.fromEntries(new FormData(f)),n=k=>v[k]?Number(v[k]):null;
 if(action.startsWith('set')){
  const j=+action.slice(3);
  if(day().done||day().mood>=2)return;
  if(n('kg')>c().dumbbellKg)return alert('超过当前单只哑铃上限。更换器械后可在设置里调整。');
  if(update(d=>(d.sets??=[]).push([j,n('kg'),n('reps')]),'已记录一组')&&v.timer)startTimer()
 }else if(action==='log'){
  if(Boolean(v.sleep)!==Boolean(v.up)||v.sleep&&v.sleep===v.up)return alert('入睡和起床时间要成对填写，且不能相同。');
  update(d=>Object.assign(d,{weight:n('weight'),waist:n('waist'),km:n('km'),sleep:v.sleep||null,up:v.up||null}),'已保存晨间记录')
 }else if(action==='prefs'){
  if(n('whey')>n('portion')||4*n('protein')+9*n('fat')>=n('cal'))return alert('每份蛋白质不能超过粉重，且蛋白质和脂肪热量合计应低于总热量。');
  update((d,x)=>Object.assign(x.config,{age:n('age'),sex:v.sex??x.config.sex,height:n('height'),referenceKg:n('referenceKg'),dumbbellKg:n('dumbbellKg'),walk:n('walk'),cal:n('cal'),protein:n('protein'),fat:n('fat'),portion:n('portion'),whey:n('whey')}),'目标已保存')
 }else if(action==='schedule'){
  if(!v.bed||!v.wake||v.bed===v.wake)return alert('请填写不同的入睡和起床时间。');
  update((d,x)=>Object.assign(x.config,{bed:v.bed,wake:v.wake,shift:28-n('phase')}),'已调整今日计划。系统闹钟需另设。')
 }else if(action.startsWith('meal')){
  if(!v.name.trim())return alert('请填写菜名。');
  update(d=>(d.meals??={})[+action.slice(4)]=[v.name.trim(),v.desc.trim(),n('cal'),n('pro'),n('carb'),n('fat')],'已记录这一餐')
 }else if(action==='powder'){
  update(d=>(d.meals??={})[4]=['蛋白粉',n('g')+' g',n('kcal'),+(n('g')*c().whey/c().portion).toFixed(1),0,0],'已记录蛋白粉')
 }
}
function startTimer(){restAt=Date.now()+90000;tick()}
function tick(){
 const t=Math.ceil((restAt-Date.now())/1000);
 if(t<=0){if(restAt>0){notify('休息计时结束，准备好再开始。');restAt=0}$('#timer').hidden=true;document.body.classList.remove('timed');return}
 $('#timer').hidden=false;document.body.classList.add('timed');
 $('#timeText').textContent='组间休息　'+Math.floor(t/60)+':'+zero(t%60)
}
function act(a){
 if(!a)return;
 const i=Number(a.at(-1));const d=day();
 if(a==='close')panel.close();
 else if(a.startsWith('tab'))routePage(i);
 else if(a.startsWith('show'))routePage(1,i);
 else if(a==='settings')settings();
 else if(a==='schedule')schedule();
 else if(a==='earlier'||a==='later'){const f=$('#editor').elements.phase;f.value=Number(f.value)+(a==='earlier'?1:-1);showSchedule()}
 else if(a==='log')logForm();
 else if(a==='powder')shake();
 else if(a==='walk')walking();
 else if(a==='list')shopping();
 else if(a==='shop1'||a==='shop2')shopping(i);
 else if(a==='change')update(t=>{
   const menu=recipeChoices();
   t.picks=Object.fromEntries(menu.map((r,j)=>[j,r.id]).filter(([slot])=>dataFor(t,slot)));
   t.menu=((t.menu??pos().index)+1)%6
 },'未记录的餐已更换，原有记录保留');
 else if(a==='toggleSnack')update(t=>t.skipSnack=!t.skipSnack);
 else if(/^pick[0-3]$/.test(a))picker(i);
 else if(/^recipe[0-3]$/.test(a))dishDetail(i,recipeChoices()[i].id,false);
 else if(a==='backList')picker(menuSlot,true);
 else if(a.startsWith('filter-')){filterMode=a.slice(7);renderChoices()}
 else if(a.startsWith('view-'))dishDetail(menuSlot,a.slice(5),true);
 else if(a.startsWith('star-')){
  const id=a.split('-')[1];
  if(update((t,x)=>{let saved=new Set(x.config.stars||[]);saved.has(id)?saved.delete(id):saved.add(id);x.config.stars=[...saved]}))dishDetail(menuSlot,id,!!i)
 }
 else if(a.startsWith('choose-')){
  if(dataFor(day(),menuSlot))return;
  update(t=>{(t.picks??={})[menuSlot]=a.slice(7);if(menuSlot===3)t.skipSnack=false},'菜单和采购清单已更新')
 }
 else if(a.startsWith('meal'))mealForm(i);
 else if(a.startsWith('remove')){if(confirm('确定删除这条饮食记录？'))update(t=>delete t.meals[i],'已移除')}
 else if(a.startsWith('mood')){
  if(i>=2){restAt=0;tick()}
  update(t=>t.mood=i);
  if(i===3)act('soreness')
 }
 else if(a==='soreness')modal('练后酸痛怎么办',info('先别硬练。异常剧痛、明显肿胀、异常乏力、茶色或可乐色尿，任一项都需要立即就医。')+line('<b>刚开始，提前预防</b>'+muted('用轻重量找回动作。第一次腿日先从徒手开始。训练量按恢复增加，不需要练到力竭。'))+line('<b>练后 1–3 天酸胀</b>'+muted('常见于迟发性肌肉酸痛。轻松散步、温水澡、正常吃饭喝水和充足睡眠。有酸痛的部位先避免高强度训练。'))+line('<b>动作变形或关节疼</b>'+muted('暂停受影响的动作，选择加休。突然刺痛、疼痛加重或几天后仍未好转请就医。'))+link('https://my.clevelandclinic.org/health/diseases/delayed-onset-muscle-soreness','克利夫兰医学中心 · 肌肉酸痛')+link('https://www.cdc.gov/niosh/rhabdo/signs-symptoms/','CDC · 横纹肌溶解警示症状')+btn('close','知道了','primary full'));
 else if(a==='coach')modal('下一步怎么练',muted('前两轮只看动作和恢复。每个动作记单只重量，与上一次做同一动作时对比。')+line('<b>先加次数，再加重量</b>'+muted('动作稳定、没有关节痛、连续两次能轻松到次数上限，再加最小一档。一次只改一个变量。哑铃到上限后可增加可控的次数或改用单侧动作。'))+line('<b>给大肌群更多机会</b>'+muted('目前的六日循环里，胸背腿各有一个主练日。适应后可以考虑把手臂日的一部分留给背、胸或下肢，视恢复程度调整，不额外堆组数。'))+line('<b>每天吃得稳定</b>'+muted('优先照顾正餐与睡眠。用两周观察晨重均值、腰围和训练表现，无需强迫自己快速增重。'))+link('https://acsm.org/resistance-training-guidelines-update-2026/','ACSM · 力量训练指南')+btn('close','知道了','primary full'));
 else if(a.startsWith('set'))addSet(i);
 else if(/^del[0-2]-[0-9]+$/.test(a)){
  const [j,z]=a.slice(3).split('-').map(Number);
  if(confirm('移除这一组记录？'))update(t=>{let v=setsFor(t,j)[z];t.sets.splice(t.sets.indexOf(v),1)})
 }
 else if(a==='finish'||a==='delay'){
  if(d.done||a==='finish'&&pos().index!==5&&d.mood>=2)return;
  if(a==='finish'&&pos().index!==5&&!d.sets?.length&&!confirm('还没记录组数。确认已经练过并完成今天的训练？'))return;
  if(a==='delay'&&d.sets?.length&&!confirm('今天的组数会保留，下次仍从这个部位开始。确定加休？'))return;
  restAt=0;tick();update(t=>t.done=a==='delay'?'rest':'yes',a==='delay'?'已加休，训练顺延。':'完成了，给身体一些恢复时间。')
 }
 else if(a==='undo')update(t=>delete t.done);
 else if(a==='timer')startTimer();
 else if(a==='more'){restAt+=30000;tick()}
 else if(a==='cancel'){restAt=0;tick()}
 else if(a==='older'){historyLimit+=21;render()}
 else if(a==='export')saveFile();
 else if(a==='import')$('#restore').click()
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;if(dateKey()!==now){rollover();notify('日期已切换');return}act(b.dataset.go)});
document.addEventListener('input',e=>{if(e.target.id==='dishSearch'){searchTerm=e.target.value;renderChoices();return}const type=e.target.form?.dataset.save;
 if(type==='schedule')showSchedule();
 if(type==='log')sleepCalc();
 if(type==='prefs')carbCalc();
 if(type==='powder')powCalc()
});
document.addEventListener('change',e=>{if(e.target.id==='restore'){restoreFile(e.target.files[0]);e.target.value=''}});
document.addEventListener('submit',submit);
read();focusDay=pos().index;render();
setInterval(()=>{if(restAt)tick();rollover()},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){rollover();tick()}});
window.addEventListener('storage',e=>{if(e.key===localKey||e.key===null){read();routePage(page)}});
if('serviceWorker' in navigator && location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offline=true}).catch(()=>{offline=false})
}

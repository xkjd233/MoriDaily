'use strict';
const plans=[
 ['背','背部＋二头','稳定躯干，先找回背部发力。','https://www.bilibili.com/video/BV1jJHLz3Ecx/',
 ['扶凳单臂划船','一手扶稳椅面，拉向髋部，避免转腰。每侧完成后记一组。',1],
 ['上斜凳俯卧划船','胸贴靠垫，双肘向后，受控放下。'],
 ['哑铃交替弯举','肘靠近身体，不要前后摆动。每侧计次。',1]],
 ['胸','胸部＋三头','检查椅背和哑铃卡扣。独自卧推保留余力。','https://www.bilibili.com/video/BV1XrmuBAEou/',
 ['平板哑铃卧推','脚踩稳，肩胛贴凳。全程保持重量可控。'],
 ['低上斜哑铃卧推','靠背低角度，避免耸肩。刚复训可以跳过。'],
 ['仰卧哑铃臂屈伸','用轻重量，保持上臂稳定，缓慢屈伸肘关节。']],
 ['肩','肩部','昨天卧推也用到肩前束。肩肘还累就多休息。','https://www.bilibili.com/video/BV1eeQGYfEuv/',
 ['坐姿哑铃侧平举','小重量，不耸肩，不用惯性甩起。'],
 ['上斜凳俯卧反向飞鸟','胸部贴稳椅背，手肘微曲，向两侧展开。']],
 ['腿臀','腿部＋臀部','第一轮先徒手练习下蹲和屈髋。','https://www.bilibili.com/video/BV1fHWCz8EaA/',
 ['高脚杯深蹲','双手托住一只哑铃，脚掌踩稳，在舒适幅度内下蹲。'],
 ['哑铃罗马尼亚硬拉','膝微屈、髋后送，哑铃贴近腿。背部能保持稳定即可。'],
 ['地面臀桥','先用自重，脚掌发力抬髋，不向上顶腰。']],
 ['手臂','二头＋三头','前面已经练过手臂，肘部不适时请暂停。','https://www.bilibili.com/video/BV17gQZBpEeh/',
 ['哑铃锤式弯举','掌心相对，肘部贴近两侧，避免身体摆动。'],
 ['扶凳俯身臂屈伸','上臂靠近躯干，伸直再收回前臂。两侧做完记一组。',1]],
 ['休','恢复日','不安排力量训练。可以轻松散步、做饭，给肌肉恢复的时间。','']
];
const recovery=['活动自如','轻微酸胀','活动受限','刺痛或异常'];
const tips=['热身后用轻重量，每组结束时至少还能做 2–3 次。','今天避开仍酸痛的部位，轻松走走。若活动正常，可练不受影响的部位。','今天加休，不补课。等活动范围和发力恢复再练。持续不缓解或加重请就医。','停止训练。突然刺痛或关节痛应评估损伤。剧痛、显著肿胀、异常无力或茶色尿需立即就医。'];
const cookbook=typeof module==='undefined'?RecipeBook:require('./recipes.js');
const packets=cookbook.patterns.map((_,i)=>cookbook.menu({},i).map(r=>r.meal));
const defaults=Object.freeze({age:21,sex:'male',height:185,referenceKg:76,dumbbellKg:25,cal:2500,protein:130,fat:72,portion:30,whey:24,shift:0,bed:'22:30',wake:'07:00',walk:2});
const walkEnergy=(km,kg)=>Math.round(km*(kg??defaults.referenceKg)/2);
function restingEnergy(t){
 return Math.round(10*t.referenceKg+6.25*t.height-5*t.age+(t.sex==='female'?-161:5))
}
function prepareData(data){
 return {...data,config:{...defaults,stars:[],...data.config}}
}
const zero=n=>String(n).padStart(2,'0');
function dateKey(d=new Date()){return [d.getFullYear(),zero(d.getMonth()+1),zero(d.getDate())].join('-')}
function addDate(key,n){let d=new Date(key+'T12:00:00');d.setDate(d.getDate()+n);return dateKey(d)}
function fmt(m){m=(m+1440)%1440;return zero(Math.floor(m/60))+':'+zero(m%60)}
const minOf=t=>+t.slice(0,2)*60+ +t.slice(3);
function hours(a,b){if(!a||!b)return 0;return (minOf(b)-minOf(a)+1440)%1440}
const duration=m=>m?Math.floor(m/60)+' 小时 '+(m%60?m%60+' 分':''):'未记录';
function fresh(){return prepareData({v:1,log:{},config:{}})}
const keys=x=>Object.keys(x.log).sort();
function position(x,date){
 let count=keys(x).filter(k=>k<date&&x.log[k].done==='yes').length;
 return {index:count%6,round:Math.floor(count/6)+1}
}
function dataFor(day,index){return day.meals?.[index]||null}
function macros(day){return Object.values(day.meals||{}).reduce((v,m)=>v.map((a,i)=>a+m[i+2]),[0,0,0,0])}
function weightAvg(x,key,days=7){
 const values=keys(x).filter(k=>k<=key&&k>addDate(key,-days)&&x.log[k].weight).map(k=>x.log[k].weight);
 return values.length?Number((values.reduce((a,b)=>a+b,0)/values.length).toFixed(2)):null
}
function checkBackup(x,today){
 const good=(a,l,h)=>Number.isFinite(a)&&a>=l&&a<=h;
 const count=(a,l,h)=>Number.isInteger(a)&&good(a,l,h);
 const validTime=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
 if(x?.v!==1||!x.config||!x.log||Object.getPrototypeOf(x.log)!==Object.prototype)return false;
 const c=x.config;
 if(Object.getPrototypeOf(c)!==Object.prototype)return false;
 if(!count(c.age??defaults.age,18,110)||!['male','female'].includes(c.sex??defaults.sex)||!good(c.height??defaults.height,80,250)||!good(c.referenceKg??defaults.referenceKg,25,350)||!good(c.dumbbellKg??defaults.dumbbellKg,0.01,500))return false;
 if(!validTime(c.bed??'22:30')||!validTime(c.wake??'07:00')||(c.bed??'22:30')===(c.wake??'07:00'))return false;
 if(!good(c.cal,1200,6000)||!good(c.protein,30,250)||!good(c.fat,25,200)||c.cal<=4*c.protein+9*c.fat||!good(c.portion,1,200)||!good(c.whey,1,c.portion)||!count(c.shift,0,28))return false;
 if(!good(c.walk??2,0,100)||!Array.isArray(c.stars??[])||(c.stars??[]).some(id=>typeof id!=='string'||!cookbook.book[id]))return false;
 for(const k of keys(x)){
  const d=x.log[k];
  if(!/^\d{4}-\d{2}-\d{2}$/.test(k)||addDate(k,0)!==k||k>today||!d||Object.getPrototypeOf(d)!==Object.prototype)return false;
  if(d.km!=null&&!good(d.km,0,100)||d.skipSnack!=null&&typeof d.skipSnack!=='boolean')return false;
  if(d.picks!=null&&(Object.getPrototypeOf(d.picks)!==Object.prototype||!Object.entries(d.picks).every(([i,id])=>/^[0-3]$/.test(i)&&typeof id==='string'&&cookbook.book[id]&&cookbook.type(+i)===id[0])))return false;
  if(d.weight!=null&&!good(d.weight,25,350)||d.waist!=null&&!good(d.waist,30,250)||d.sleep!=null&&!validTime(d.sleep)||d.up!=null&&!validTime(d.up))return false;
  if(![undefined,null,'yes','rest'].includes(d.done)||!count(d.mood??0,0,3)||!count(d.menu??0,0,5)||!count(d.idx??0,0,5))return false;
  if(d.sets!=null&&(!Array.isArray(d.sets)||!d.sets.every(p=>Array.isArray(p)&&count(p[0],0,2)&&good(p[1],0,500)&&count(p[2],1,100))))return false;
  if(d.meals!=null&&(![null,Object.prototype].includes(Object.getPrototypeOf(d.meals))||!Object.entries(d.meals).every(([j,p])=>/^[0-5]$/.test(j)&&Array.isArray(p)&&p.length===6&&typeof p[0]==='string'&&typeof p[1]==='string'&&p.slice(2).every(a=>good(a,0,10000)))))return false;
 }
 return true
}
if(typeof module!=='undefined')module.exports={defaults,restingEnergy,prepareData,plans,packets,cookbook,walkEnergy,fmt,addDate,hours,fresh,position,weightAvg,checkBackup,macros};

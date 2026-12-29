// TaxBalance: exact rational arithmetic (BigInt), no dependencies.
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.TaxBalance = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const abs = n => n < 0n ? -n : n;
  function gcd(a,b){ a=abs(a); b=abs(b); while(b){[a,b]=[b,a%b]} return a||1n; }
  class Q {
    constructor(n,d=1n){if(d===0n)throw Error('divide by zero');if(d<0n){n=-n;d=-d}const g=gcd(n,d);this.n=n/g;this.d=d/g;}
    static of(v){if(v instanceof Q)return v;if(typeof v==='bigint')return new Q(v);let s=String(v).replace(/[\s\u00a0\u202f]/g,'').replace(',','.');if(!/^-?\d+(\.\d+)?$/.test(s))throw Error('invalid decimal '+s);const neg=s[0]==='-';if(neg)s=s.slice(1);const [a,b='']=s.split('.');return new Q(BigInt(a+b)*(neg?-1n:1n),10n**BigInt(b.length));}
    add(v){v=Q.of(v);return new Q(this.n*v.d+v.n*this.d,this.d*v.d)}
    sub(v){v=Q.of(v);return new Q(this.n*v.d-v.n*this.d,this.d*v.d)}
    mul(v){v=Q.of(v);return new Q(this.n*v.n,this.d*v.d)}
    div(v){v=Q.of(v);return new Q(this.n*v.d,this.d*v.n)}
    cmp(v){v=Q.of(v);const x=this.n*v.d-v.n*this.d;return x<0n?-1:x>0n?1:0}
    round(digits=0){const factor=10n**BigInt(digits);const n=this.n*factor;const sign=n<0n?-1n:1n;const a=abs(n);return new Q(sign*((a*2n+this.d)/(2n*this.d)),factor)}
    value(){return Number(this.n)/Number(this.d)}
  }
  const q=Q.of, min=(a,b)=>q(a).cmp(b)<=0?q(a):q(b), max=(a,b)=>q(a).cmp(b)>=0?q(a):q(b), pct=v=>q(v).div(100), sum=a=>a.reduce((s,x)=>s.add(x),q(0));
  const defaultConfig = Object.freeze({
    year:2026, usnD:6, usnDR:15, usnMin:1, ausnD:8, ausnDR:20, ausnMin:3, eshn:6, profit:25, agriProfit:0,
    vat5:5, vat7:7, vat10:10, vat22:22, fixed:57390, extraThreshold:300000, extraRate:1, extraCap:321818, injury:2959,
    deductStaff:50, deductNoStaff:100, deflator:1.09, usnIncomeBase:450000000, vat5Base:250000000, usnOsBase:200000000,
    usnVatExempt:20000000, eshnVatExempt:60000000, osno3:2000000, ausnIncome:60000000, ausnOs:150000000, usnStaff:130, ausnStaff:5, legalShare:25, agriShare:70,
    ndflB1:2400000,ndflB2:5000000,ndflB3:20000000,ndflB4:50000000,ndflR1:13,ndflR2:15,ndflR3:18,ndflR4:20,ndflR5:22
  });
  const example = Object.freeze({
    form:'ip', R:'10000000', V:'4000000', C:'2000000', W:'500000', n:'3', hasStaff:'yes', os:'0', separateOS:false, osAusn:'0', share:'0',
    v5:'0',v7:'0',v10:'0',v22:'0',c5:'0',c7:'0',c10:'0',c22:'0',s10:'0',prev:'10000000',isNew:false,
    entryUSN:'yes',entryAUSN:'yes',entryESHN:'yes',ausnOk:'yes',ausnEven:'yes',vatSpecialOK:'yes',vatGeneralOK:'yes',osnoExempt:'yes',
    agri:false,agriShare:'100',agriPrev:'yes',agriException:'no',eshnVAT:'never',prevESHN:'10000000',m:'1',regYear:'2020',kfhExempt:'no',kfhSingleTaxpayer:'yes',agriProfit:'no',region:'',regionalOK:false,taxHoliday:false
  });
  const blank = {...example, R:'0',V:'0',C:'0',W:'0',n:'0',hasStaff:'no',prev:'',prevESHN:'',entryUSN:'unknown',entryAUSN:'unknown',entryESHN:'unknown',ausnOk:'unknown',ausnEven:'unknown',vatSpecialOK:'unknown',vatGeneralOK:'unknown',osnoExempt:'unknown',agriPrev:'unknown',agriException:'unknown',eshnVAT:'unknown',kfhExempt:'unknown',kfhSingleTaxpayer:'unknown',agriProfit:'unknown'};
  const fm = {ip:'ИП',ooo:'ООО',kfh:'ИП — глава КФХ'};
  const modes=[['usnD','УСН «Доходы»'],['usnDR','УСН «Доходы − расходы»'],['osno','ОСНО'],['ausnD','АУСН «Доходы»'],['ausnDR','АУСН «Доходы − расходы»'],['eshn','ЕСХН']];
  const candidates=modes.flatMap(([mode,label])=>(mode.startsWith('usn')?['free','special','general']:mode.startsWith('ausn')?['free']:['free','general']).map(vat=>({id:mode+'-'+vat,mode,label,vat})));
  const configDerived=c=>({ usnIncome:q(c.usnIncomeBase).mul(c.deflator), vat5Limit:q(c.vat5Base).mul(c.deflator), usnOS:q(c.usnOsBase).mul(c.deflator), osnoAnnual:q(c.osno3).mul(4), maxOwn:q(c.fixed).add(c.extraCap)});
  function parsed(v,{optional=false,maxValue=1e13,precision=2,integer=false,minValue=0}={}){
    const s=String(v??'').trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');
    if(!s&&optional)return null;
    if(!/^\d+(\.\d+)?$/.test(s))throw Error('Введите неотрицательное число.');
    if(s.includes('.')&&s.split('.')[1].length>precision)throw Error('Не более '+precision+' знаков после запятой.');
    const x=q(s); if(x.cmp(minValue)<0||x.cmp(maxValue)>0)throw Error('Допустимо от '+minValue.toLocaleString('ru-RU')+' до '+maxValue.toLocaleString('ru-RU')+'.');
    if(integer&&x.d!==1n)throw Error('Введите целое число.'); return x;
  }
  function validate(raw,cfg=defaultConfig){
    const d={...example,...raw}, e={};
    // Only an explicitly true checkbox (or the KFH form) activates agricultural status.
    d.agri=d.form==='kfh'||d.agri===true;
    const x={...d};
    const get=(k,options)=>{try{x[k]=parsed(d[k],options)}catch(err){e[k]=err.message}};
    for(const k of ['R','V','C','W','os'])get(k);
    if(d.separateOS&&d.form==='ooo')get('osAusn');else x.osAusn=x.os;
    if(d.form==='ooo')get('share',{maxValue:100});else x.share=q(0);
    get('n',{maxValue:1000000,precision:2});
    for(const k of ['v5','v7','v10','v22','c5','c7','c10','c22','s10'])get(k,{maxValue:100,precision:4});
    if(d.isNew)x.prev=q(0);else get('prev',{optional:true});
    if(d.agri||d.form==='kfh'){
      get('agriShare',{maxValue:100,precision:4});
      if(d.eshnVAT!=='first')get('prevESHN',{optional:true});else x.prevESHN=q(0);
    }
    if(d.form==='kfh'){get('m',{minValue:1,maxValue:1000000,integer:true,precision:0});get('regYear',{minValue:1900,maxValue:Number(cfg.year),integer:true,precision:0});}
    if(!['ip','ooo','kfh'].includes(d.form))e.form='Выберите категорию.';
    for(const group of ['v','c']){
      const a=[5,7,10,22].map(k=>x[group+k]);
      if(a.every(i=>i instanceof Q)){const tot=sum(a); if(tot.cmp(100)>0)e[group+'22']='Сумма долей превышает 100%.';else x[group+'0']=q(100).sub(tot)}
    }
    if(x.W instanceof Q&&x.C instanceof Q&&x.c0 instanceof Q&&x.W.cmp(x.C.mul(pct(x.c0)))>0)e.W='Взносы не могут превышать постоянные расходы без НДС.';
    if(d.form!=='ooo'&&d.hasStaff==='no'&&((x.n instanceof Q&&x.n.cmp(0)>0)||(x.W instanceof Q&&x.W.cmp(0)>0)))e.hasStaff='При работниках или взносах выберите «Да».';
    return {errors:e, data:x, valid:Object.keys(e).length===0}
  }
  const configGroups=[
    {title:'Налоговые ставки, %',fields:[['usnD','УСН «Доходы»',0,6],['usnDR','УСН «Доходы − расходы»',0,15],['usnMin','Минимальный налог УСН',0,100],['eshn','ЕСХН',0,6],['ausnD','АУСН «Доходы»',0,100],['ausnDR','АУСН «Доходы − расходы»',0,100],['ausnMin','Минимальный налог АУСН',0,100],['profit','Налог на прибыль ООО',0,100],['agriProfit','Налог на квалифицируемую агроприбыль',0,100],['vat5','Специальная ставка НДС 1',0,100],['vat7','Специальная ставка НДС 2',0,100],['vat10','Общая пониженная ставка НДС',0,100],['vat22','Основная ставка НДС',0,100]]},
    {title:'Взносы и вычеты',fields:[['fixed','Фиксированные взносы ИП / члена КФХ, ₽',0,1e12],['extraThreshold','Порог дополнительного взноса, ₽',0,1e12],['extraRate','Дополнительный взнос, %',0,100],['extraCap','Предельный дополнительный взнос, ₽',0,1e12],['injury','Травматизм на АУСН, ₽/год',0,1e12],['deductStaff','Вычет УСН с выплатами, %',0,100],['deductNoStaff','Вычет УСН без выплат, %',0,100]]},
    {title:'Лимиты и ограничения',fields:[['deflator','Коэффициент-дефлятор',0.001,10],['usnIncomeBase','База лимита дохода УСН, ₽',1,1e12],['vat5Base','База порога спецставки 1, ₽',1,1e12],['usnOsBase','База лимита ОС УСН, ₽',1,1e12],['usnVatExempt','Освобождение УСН от НДС, ₽',0,1e12],['eshnVatExempt','Освобождение ЕСХН от НДС, ₽',0,1e12],['osno3','Освобождение ОСНО за 3 месяца, ₽',0,1e12],['ausnIncome','Доход АУСН, ₽',1,1e12],['ausnOs','ОС АУСН, ₽',1,1e12],['usnStaff','Численность УСН, чел.',0,1000000],['ausnStaff','Численность АУСН, чел.',0,1000000],['legalShare','Макс. доля юридических лиц, %',0,100],['agriShare','Мин. доля сельхоздохода, %',0,100]]},
    {title:'НДФЛ: прогрессивная шкала',fields:[['ndflB1','Верхняя граница ступени 1, ₽',1,1e12],['ndflB2','Верхняя граница ступени 2, ₽',1,1e12],['ndflB3','Верхняя граница ступени 3, ₽',1,1e12],['ndflB4','Верхняя граница ступени 4, ₽',1,1e12],['ndflR1','Ставка ступени 1, %',0,100],['ndflR2','Ставка ступени 2, %',0,100],['ndflR3','Ставка ступени 3, %',0,100],['ndflR4','Ставка ступени 4, %',0,100],['ndflR5','Ставка ступени 5, %',0,100]]}
  ];
  function validateConfig(raw){
    const cfg={...defaultConfig,...raw}, errors={};
    try{cfg.year=parsed(cfg.year,{minValue:2026,maxValue:2100,integer:true,precision:0}).value()}catch(e){errors.year=e.message}
    for(const {fields} of configGroups)for(const [key,_,lo,hi] of fields){
      try{cfg[key]=parsed(cfg[key],{minValue:lo,maxValue:hi,precision:key==='deflator'?4:2}).value()}catch(e){errors[key]=e.message}
    }
    if(!errors.usnD&&cfg.usnD!==0&&cfg.usnD<1)errors.usnD='От 1 до 6%, либо 0% при праве на каникулы.';
    if(!errors.usnDR&&cfg.usnDR!==0&&cfg.usnDR<5)errors.usnDR='От 5 до 15%, либо 0% при праве на каникулы.';
    if(cfg.vat5Base>cfg.usnIncomeBase)errors.vat5Base='Порог спецставки не может быть выше общего лимита.';
    if(cfg.vat5>=cfg.vat7)errors.vat7='Вторая спецставка должна быть выше первой.';
    if(cfg.vat10>cfg.vat22)errors.vat22='Основная ставка не ниже пониженной.';
    for(let i=2;i<=4;i++)if(cfg['ndflB'+i]<=cfg['ndflB'+(i-1)])errors['ndflB'+i]='Границы строго возрастают.';
    return {valid:Object.keys(errors).length===0,errors,config:cfg};
  }
  function ndfl(B,c){B=max(B,0);let total=q(0),lo=q(0);for(let i=1;i<=5;i++){const hi=i===5?B:q(c['ndflB'+i]);total=total.add(max(min(B,hi).sub(lo),0).mul(pct(c['ndflR'+i])));lo=hi}return total;}
  function taxBaseExpenses(X,d,group,c,general){
    const shares=[0,5,7,10,22];
    return shares.map(k=>{const gross=X.mul(pct(d[group+k]));const net=general&&k?gross.div(q(1).add(pct(c['vat'+k]))):gross;return {rate:k,gross,net,vat:gross.sub(net)};});
  }
  const rub=x=>Math.round(q(x).value()).toLocaleString('ru-RU')+' ₽';
  function evaluate(raw,rawConfig=defaultConfig,options={}){
    const vc=validateConfig(rawConfig);if(!vc.valid)return {valid:false,errors:{},configErrors:vc.errors,results:[],best:[]};
    const c=vc.config;if(c.year!==2026&&!options.manualConfirmed)return {valid:false,errors:{},configErrors:{manualConfirmed:'Для другого года подтвердите вручную проверенный набор параметров.'},results:[],best:[]};const L=configDerived(c),v=validate(raw,c);if(!v.valid)return {valid:false,errors:v.errors,configErrors:{},results:[],best:[]};
    const d=v.data,configChanged=Object.keys(defaultConfig).some(k=>c[k]!==defaultConfig[k]), regionalChanges=['usnD','usnDR','eshn'].some(k=>c[k]!==defaultConfig[k]), otherChanges=Object.keys(defaultConfig).some(k=>!['usnD','usnDR','eshn'].includes(k)&&c[k]!==defaultConfig[k]), R=d.R, vList=taxBaseExpenses(d.V,d,'v',c,false),cList=taxBaseExpenses(d.C,d,'c',c,false), V=d.V,C=d.C,W=d.W;
    function calcCandidate(o){
      const {mode,vat}=o,isUSN=mode.startsWith('usn'),isAUSN=mode.startsWith('ausn'),isES=mode==='eshn',general=vat==='general';
      const fails=[],conds=[],notes=[],warn=s=>{if(!notes.includes(s))notes.push(s)}, fail=(priority,msg)=>fails.push({priority,msg}), cond=(priority,msg,field='')=>conds.push({priority,msg,field}), limit=(priority,amount,cap,name)=>{if(q(amount).cmp(cap)>0)fail(priority,name+' '+(name==='Численность'?q(amount).value().toLocaleString('ru-RU')+' чел.':rub(amount))+' выше лимита '+(name==='Численность'?q(cap).value().toLocaleString('ru-RU')+' чел.':rub(cap))+'.')};
      const confirm=(key,priority,negative,unknown)=>{if(d[key]==='no')fail(priority,negative);else if(d[key]!=='yes')cond(priority,unknown,key)};
      let specialRate=null, mix=false,N=R, outgoing=q(0), incoming=q(0),VATbalance=q(0), vatLabel='Без НДС',revParts=[];
      if(general){let r10=R.mul(pct(d.s10)),r22=R.sub(r10);let n10=r10.div(q(1).add(pct(c.vat10))),n22=r22.div(q(1).add(pct(c.vat22)));N=n10.add(n22);outgoing=R.sub(N);revParts=[{rate:c.vat10,gross:r10,net:n10},{rate:c.vat22,gross:r22,net:n22}].filter(a=>a.gross.cmp(0)>0);vatLabel='НДС '+(d.s10.cmp(0)===0?c.vat22+'%':d.s10.cmp(100)===0?c.vat10+'%':c.vat10+'% / '+c.vat22+'%')}
      if(vat==='special'){
        specialRate=d.prev!==null&&d.prev.cmp(L.vat5Limit)>0?c.vat7:c.vat5;
        const one=q(1).add(pct(specialRate));let g5=L.vat5Limit.mul(one);
        if(specialRate===c.vat5&&R.cmp(g5)>0){mix=true;N=L.vat5Limit.add(R.sub(g5).div(q(1).add(pct(c.vat7))));cond(2,'Плановое превышение порога спецставки: переход '+c.vat5+'% → '+c.vat7+'% внутри года.','R');warn('Разделение оборота по порогу — учебная оценка. Фактическая ставка меняется со следующего месяца.');vatLabel='НДС '+c.vat5+'% → '+c.vat7+'% (оценка)';revParts=[{rate:c.vat5,gross:g5,net:L.vat5Limit},{rate:c.vat7,gross:R.sub(g5),net:N.sub(L.vat5Limit)}];}
        else {N=R.div(one);vatLabel='НДС '+specialRate+'%';revParts=[{rate:specialRate,gross:R,net:N}];}outgoing=R.sub(N);
      }
      let vParts=general?taxBaseExpenses(V,d,'v',c,true):vList,cParts=general?taxBaseExpenses(C,d,'c',c,true):cList, Ev=sum(vParts.map(a=>a.net)),Ec=sum(cParts.map(a=>a.net)),Weff=W;
      if(general)incoming=V.add(C).sub(Ev).sub(Ec);
      outgoing=outgoing.round(2);incoming=incoming.round(2);VATbalance=outgoing.sub(incoming);
      if(isAUSN){Weff=d.form==='ooo'||d.hasStaff==='yes'?q(c.injury):q(0);Ec=C.sub(W).add(Weff);cParts=cParts.map(a=>a.rate===0?{...a,net:a.net.sub(W).add(Weff),gross:a.gross.sub(W).add(Weff)}:a);vatLabel='Без НДС';}
      const grossProfit=N.sub(Ev),P=grossProfit.sub(Ec);
      if(isUSN){
        limit(1,N,L.usnIncome,'Доход');limit(3,d.n,c.usnStaff,'Численность');limit(4,d.os,L.usnOS,'Стоимость ОС');if(d.form==='ooo'&&d.share.cmp(c.legalShare)>0)fail(5,'Доля участия юрлиц '+d.share.value()+'% выше лимита '+c.legalShare+'%.');
        // Annual comparison: an entirely VAT-free USN year is excluded once planned receipts exceed the exemption threshold.
        // The VAT-paying alternatives retain a provisional status when the actual transition month or last year's income is unknown.
        if(vat==='free'&&R.cmp(c.usnVatExempt)>0)fail(2,'При выручке выше '+rub(c.usnVatExempt)+' появляется НДС. Вариант без НДС за полный год недоступен.');
        if(d.prev===null){
          cond(2,'Укажите доход предыдущего года.','prev');
          warn('Оценка за полный год; ставка и право на освобождение требуют подтверждения.');
          if(R.cmp(c.usnVatExempt)>0&&vat!=='free'){cond(2,'Оценка за полный год: если порог превышен в текущем году, НДС платят со следующего месяца после превышения.','R');}
        }else if(d.prev.cmp(c.usnVatExempt)<=0){
          if(R.cmp(c.usnVatExempt)<=0){if(vat!=='free')fail(2,'При доходе до '+rub(c.usnVatExempt)+' освобождение от НДС обязательно.');}
          else if(vat!=='free'){
            cond(2,'Оценка за полный год: НДС платят со следующего месяца после превышения.','R');
            warn('Дата и фактическая сумма НДС без помесячных данных неизвестны. При превышении в декабре НДС возникает в следующем году.');
          }
        }else{if(vat==='free')fail(2,'Доход предыдущего года превышает порог освобождения '+rub(c.usnVatExempt)+'.');if(vat==='special'&&d.prev.cmp(L.usnIncome)>0)fail(2,'Доход предыдущего года выше предела специальной ставки.');}
        if(vat==='special')confirm('vatSpecialOK',7,'Выбор специальной ставки не разрешён.','Не подтверждено право выбора специальной ставки.');
        if(vat==='general')confirm('vatGeneralOK',7,'Выбор общих ставок не разрешён.','Не подтверждено право выбора общих ставок.');
        confirm('entryUSN',7,'Не выполнены прочие условия УСН / перехода.','Не подтверждены прочие условия УСН / перехода.');
      }else if(isAUSN){
        if(d.form==='kfh')fail(0,'КФХ не вправе применять АУСН (п. 32 ч. 2 ст. 3 закона № 17-ФЗ).');
        limit(1,N,c.ausnIncome,'Доход');limit(3,d.n,c.ausnStaff,'Численность');
        if(d.form==='ooo'){limit(4,d.osAusn,c.ausnOs,'Стоимость ОС');if(d.share.cmp(c.legalShare)>0)fail(5,'Доля участия юрлиц '+d.share.value()+'% выше лимита '+c.legalShare+'%.')}
        confirm('ausnOk',7,'Регион, деятельность или другие условия не допускают АУСН.','Не подтверждены регион, деятельность и условия АУСН.');
        confirm('entryAUSN',7,'Не выполнены условия перехода на АУСН.','Не подтверждены условия перехода на АУСН.');
        if(mode==='ausnDR'){warn('АУСН: годовая оценка при равномерных доходах и расходах. Налог рассчитывается за каждый месяц, фактическая сумма может отличаться.');if(d.ausnEven!=='yes')cond(7,'Не подтверждена равномерность доходов и расходов АУСН.','ausnEven');}
      }else if(mode==='osno'){
        if(vat==='free'){warn('Освобождение от НДС на ОСНО: '+rub(c.osno3)+' за каждые три последовательных месяца; '+rub(L.osnoAnnual)+' за год — только при равномерной выручке.');limit(2,R,L.osnoAnnual,'Выручка');confirm('osnoExempt',7,'Право на освобождение по ст. 145 НК РФ отсутствует.','Не подтверждено освобождение по ст. 145 НК РФ.');}
      }else if(isES){
        if(!(d.agri||d.form==='kfh'))fail(6,'Не указана сельскохозяйственная деятельность.');
        else{
          if(d.agriShare.cmp(c.agriShare)<0){
            const exceptionApplicable=Number(c.year)>=2026&&Number(c.year)<=2028;
            if(d.agriException==='yes'&&exceptionApplicable)warn('Применяется подтверждённое исключение пп. 5 п. 2 ст. 346.2 НК РФ.');
            else if(d.agriException==='unknown'&&exceptionApplicable)cond(6,'Доля ниже '+c.agriShare+'%, право на исключение не подтверждено.','agriException');
            else fail(6,'Доля профильного дохода '+d.agriShare.value()+'% ниже '+c.agriShare+'%.');
          }
          if(d.agriPrev==='no'&&!(d.agriException==='yes'&&c.year>=2026&&c.year<=2028))fail(6,'Не выполнен критерий сельхоздоходов за предшествующий период.');
          else if(d.agriPrev!=='yes'&&!(d.agriException==='yes'&&c.year>=2026&&c.year<=2028)&&!d.isNew)cond(6,'Не подтверждён критерий сельхоздоходов за требуемый период.','agriPrev');
          const stat=d.eshnVAT,prior=d.prevESHN,over=R.cmp(c.eshnVatExempt)>0;
          if(vat==='free'){
            if(stat==='lost')fail(2,'После утраты права повторное освобождение на ЕСХН недоступно.');
            else if(stat==='unknown')cond(2,'Неизвестен статус освобождения ЕСХН от НДС.','eshnVAT');
            else if(stat!=='first'&&prior===null)cond(2,'Не указан доход от реализации на ЕСХН за предыдущий год.','prevESHN');
            else if(stat!=='first'&&prior.cmp(c.eshnVatExempt)>0)fail(2,'Доход реализации на ЕСХН за предыдущий год выше '+rub(c.eshnVatExempt)+'.');
            if(over)fail(2,'Годовая выручка превышает лимит освобождения ЕСХН '+rub(c.eshnVatExempt)+'.');
            warn('Освобождение ЕСХН добровольное при наличии права и уведомлении; 60 млн — лимит освобождения, не режима.');
          }else{
            if(stat==='used'){
              if(prior!==null&&prior.cmp(c.eshnVatExempt)>0){cond(2,'Указано действующее освобождение, но доход предыдущего года выше лимита. Уточните статус.','eshnVAT');}
              else if(over){cond(2,'Освобождение ЕСХН утрачивается в месяце превышения.','R');warn('Оценка НДС за полный год: точная сумма зависит от месяца превышения.')}
              else fail(2,'Используемое освобождение ЕСХН нельзя прекратить добровольно.');
            }else if(stat==='unknown')cond(2,'Неизвестно, использовалось ли освобождение ЕСХН.','eshnVAT');
          }
          confirm('entryESHN',7,'Не выполнены прочие условия ЕСХН / перехода.','Не подтверждены прочие условия ЕСХН / перехода.');
        }
      }
      // Common tax logic, with current-year contribution attribution as specified in the model.
      let I=q(0),ownFixed=q(0),ownExtra=q(0),extraBase=q(0);
      if(!isAUSN&&d.form!=='ooo'){
        ownFixed=q(c.fixed).mul(d.form==='kfh'?d.m:1);
        if(d.form==='ip'){extraBase=mode==='usnD'?N:max(P,0);ownExtra=min(max(extraBase.sub(c.extraThreshold).mul(pct(c.extraRate)),0),c.extraCap)}
        I=ownFixed.add(ownExtra).round(2);
      }
      let T=q(0),regular=q(0),minimum=q(0),deduction=q(0),base=max(P.sub(I),0),effectiveRate=0,formula='',baseLabel='Налоговая база: прибыль за вычетом личных взносов';
      function regional(key){
        const r=c[key],def=defaultConfig[key];if(r===def)return r;
        if(!d.regionalOK){warn('Региональная ставка '+r+'% не подтверждена: применена базовая '+def+'%.');return def}
        if(r===0&&key!=='eshn'&&(d.form==='ooo'||!d.taxHoliday)){warn('Ставка УСН 0% не подтверждена налоговыми каникулами: применена базовая '+def+'%.');return def}return r;
      }
      if(mode==='usnD'){
        effectiveRate=regional('usnD');base=N;baseLabel='Налоговая база: выручка без НДС';regular=N.mul(pct(effectiveRate));let cap=d.form==='ooo'||d.hasStaff==='yes'?c.deductStaff:c.deductNoStaff;deduction=min(I.add(W),regular.mul(pct(cap)));T=max(regular.sub(deduction),0);formula='Налог = выручка × ставка − MIN(взносы, исчисленный налог × '+cap+'%)';
      }else if(mode==='usnDR'){
        effectiveRate=regional('usnDR');regular=base.mul(pct(effectiveRate));minimum=effectiveRate===0&&d.taxHoliday&&d.regionalOK&&d.form!=='ooo'?q(0):N.mul(pct(c.usnMin));T=max(regular,minimum);formula='Налог = MAX(прибыль за вычетом личных взносов × ставка, выручка × минимальная ставка)';
      }else if(isES){effectiveRate=regional('eshn');T=regular=base.mul(pct(effectiveRate));formula='ЕСХН = MAX(операционная прибыль − личные взносы, 0) × ставка';
      }else if(mode==='ausnD'){effectiveRate=c.ausnD;base=N;baseLabel='Налоговая база: выручка';T=regular=N.mul(pct(effectiveRate));formula='Налог = выручка × ставка АУСН';
      }else if(mode==='ausnDR'){effectiveRate=c.ausnDR;regular=max(P,0).mul(pct(effectiveRate));minimum=N.mul(pct(c.ausnMin));T=max(regular,minimum);base=max(P,0);formula='Налог ≈ MAX(операционная прибыль × ставка, выручка × минимальная ставка)';
      }else if(mode==='osno'){
        if(d.form==='ooo'){effectiveRate=c.profit;if(d.agri&&d.agriProfit==='yes'&&(d.agriShare.cmp(c.agriShare)>=0||(d.agriException==='yes'&&c.year>=2026&&c.year<=2028)))effectiveRate=c.agriProfit;else if(d.agri&&['mixed','unknown'].includes(d.agriProfit)){cond(7,'Необходим раздельный учёт сельскохозяйственной и иной прибыли ООО.','agriProfit');warn('Условная оценка по общей ставке налога на прибыль.')}
          else if(d.agri&&d.agriProfit==='yes'){cond(7,'Не подтверждён статус сельхозтоваропроизводителя для налога на прибыль.','agriShare');}
          T=regular=base.mul(pct(effectiveRate));formula='Налог на прибыль = MAX(операционная прибыль, 0) × ставка';
        }else{effectiveRate=null;let entitled=false;
          if(d.form==='kfh'){
            const age=Number(c.year)-d.regYear.value();if(age>=0&&age<5){
              if(d.kfhExempt==='yes'){entitled=true;base=q(0);warn('Пятилетнее освобождение НДФЛ применено только при подтверждении квалифицируемых доходов всех членов КФХ.')}
              else if(d.kfhExempt==='mixed'||d.kfhExempt==='unknown'){cond(7,'Требуется раздельный расчёт НДФЛ по лицам и видам дохода.','kfhExempt');warn('Условная оценка без частичного освобождения.')}
            }
            if(!entitled&&d.m.cmp(1)>0&&d.kfhSingleTaxpayer!=='yes'){cond(7,'Не подтверждено, что облагаемая база относится к одному налогоплательщику.','kfhSingleTaxpayer');warn('Условная оценка НДФЛ на агрегированной базе.')}
          }
          T=regular=ndfl(base,c);formula=entitled?'НДФЛ = 0 (подтверждённая льгота п. 14 ст. 217 НК РФ)':'НДФЛ = сумма налога по ступеням прогрессивной шкалы';
        }
      }
      T=T.round(0);
      const NP=P.sub(I).sub(T),loadNoVat=T.add(I).add(Weff),load=loadNoVat.add(VATbalance);
      if(otherChanges&&!options.manualConfirmed)cond(8,'Нормативные параметры изменены вручную и не подтверждены.','manualConfirmed');
      if(configChanged)warn('Часть параметров изменена вручную. Сверьте действующее законодательство; проверенный базовый набор — 2026 год.');
      fails.sort((a,b)=>a.priority-b.priority);conds.sort((a,b)=>a.priority-b.priority);
      const status=fails.length?'unavailable':conds.length?'conditional':'available';
      const reason=(fails[0]||conds[0]||{}).msg||'Критерии модели выполнены.';
      const clean=a=>a.map(({rate,gross,net,vat})=>({rate,gross:gross.value(),net:net.value(),vat:vat?.value()??0}));
      return {...o,vatLabel,status,reason,conditions:conds.map(({msg,field})=>({message:msg,field})),notes:[...new Set([...fails.slice(1).map(t=>t.msg),...conds.slice(fails.length?0:1).map(t=>t.msg),...notes])],metrics:status==='unavailable'?null:{
        R:R.value(),N:N.value(),Ev:Ev.value(),Ec:Ec.value(),grossProfit:grossProfit.value(),P:P.value(),I:I.value(),ownFixed:ownFixed.value(),ownExtra:ownExtra.value(),extraBase:extraBase.value(),T:T.value(),regular:regular.value(),minimum:minimum.value(),deduction:deduction.value(),base:base.value(),baseLabel,NP:NP.round(2).value(),Weff:Weff.value(),outgoing:outgoing.round(2).value(),incoming:incoming.round(2).value(),VATbalance:VATbalance.round(2).value(),VATdue:max(VATbalance,0).round(2).value(),VATrefund:max(VATbalance.mul(-1),0).round(2).value(),loadNoVat:loadNoVat.value(),load:load.round(2).value(),margin:N.cmp(0)===0?null:NP.div(N).mul(100).value(),loadPercent:R.cmp(0)===0?null:load.div(R).mul(100).value(),effectiveRate,formula,revParts:clean(revParts),vParts:clean(vParts),cParts:clean(cParts), specialRate,mix}};
    }
    const results=candidates.map(calcCandidate),available=results.filter(r=>r.status==='available');
    const highest=available.length?Math.max(...available.map(r=>r.metrics.NP)):null;
    const best=available.filter(r=>r.metrics.NP===highest);
    const approximate=results.filter(r=>r.status==='conditional'&&r.metrics).sort((a,b)=>b.metrics.NP-a.metrics.NP);
    const preliminary=approximate.length>0&&(!best.length||approximate[0].metrics.NP>highest);
    const recommendation=preliminary?approximate.filter(r=>r.metrics.NP===approximate[0].metrics.NP):best;
    return {valid:true,errors:{},configErrors:{},results,best,preliminary,recommendation,available:available.length,conditional:results.filter(r=>r.status==='conditional').length,configChanged,regionalChanges,otherChanges,limits:Object.fromEntries(Object.entries(L).map(([k,z])=>[k,z.value()]))};
  }
  return {Q,q,parsed,defaultConfig,example,blank,fm,modes,candidates,configGroups,configDerived,validate,validateConfig,ndfl,evaluate};
});

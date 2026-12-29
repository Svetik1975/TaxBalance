(function(){
'use strict';
const M=window.TaxBalance, $=x=>document.getElementById(x);
const STORAGE='taxbalance-v2-state', tabs=['input','compare','detail','settings'];
const esc=v=>String(v??'').replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const num=v=>Number(String(v??'').replace(/[\s\u00a0\u202f]/g,'').replace(',','.'));
const fmt=(v,digits=0)=>v===null||v===undefined||!Number.isFinite(Number(v))?'—':Number(v).toLocaleString('ru-RU',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const fmtMoney=v=>v===null||v===undefined?'—':fmt(v)+' ₽';
const pctFmt=v=>v===null||v===undefined?'—':fmt(v,2)+'%';
const exact=v=>fmt(v,2)+' ₽';
const numberFormatInput=v=>{if(v===null||v===undefined||v==='')return '';let s=String(v).trim().replace(/[\s\u00a0\u202f]/g,'').replace(',','.');if(!/^\d+(\.\d+)?$/.test(s))return String(v);let [a,b]=s.split('.');a=a.replace(/^0+(?=\d)/,'').replace(/\B(?=(\d{3})+(?!\d))/g,' ');return a+(b!==undefined?','+b:'')};
let d={...M.example}, cfg={...M.defaultConfig}, demo=true, manualConfirmed=false, tab='input', detailId='', touched=new Set(), settingsTouched=new Set(), calc=null, storageOK=true;
try{const saved=JSON.parse(localStorage.getItem(STORAGE)||'null');if(saved&&saved.data&&saved.config){d={...M.example,...saved.data};cfg={...M.defaultConfig,...saved.config};d.agri=d.form==='kfh'||d.agri===true;manualConfirmed=!!saved.manualConfirmed;demo=!!saved.demo;tab=tabs.includes(saved.tab)?saved.tab:'input';detailId=typeof saved.detailId==='string'?saved.detailId:'';}}catch(e){storageOK=false;}
function save(){try{localStorage.setItem(STORAGE,JSON.stringify({data:d,config:cfg,manualConfirmed,demo,tab,detailId}));}catch(e){storageOK=false;}}
const fieldLabels={};
function field(key,label,opt={}){
  const {unit='',hint='',placeholder='',source='data',select=null,check=false,wide=false}=opt, obj=source==='config'?cfg:d, id=(source==='config'?'cfg-':'')+key, val=obj[key]; 
  fieldLabels[id]=/^[vc](5|7|10|22)$/.test(id)?(id[0]==='v'?'Переменные расходы — ':'Постоянные расходы — ')+label:label;
  if(check)return '<label class="checkline" for="'+id+'"><input id="'+id+'" data-source="'+source+'" data-field="'+key+'" type="checkbox" '+(val?'checked':'')+'><span>'+esc(label)+(hint?'<span class="hint">'+esc(hint)+'</span>':'')+'</span></label>';
  let el='';
  if(select)el='<select id="'+id+'" data-source="'+source+'" data-field="'+key+'" aria-describedby="error-'+id+'">'+select.map(([value,text])=>'<option value="'+esc(value)+'" '+(String(val)===value?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select>';
  else if(opt.text)el='<input id="'+id+'" data-source="'+source+'" data-field="'+key+'" data-text="true" type="text" maxlength="120" value="'+esc(val)+'" placeholder="'+esc(placeholder)+'">';
  else el='<div class="'+(unit?'unit-input':'')+'"><input id="'+id+'" data-source="'+source+'" data-field="'+key+'" data-number="true" type="text" inputmode="'+(opt.integer?'numeric':'decimal')+'" autocomplete="off" spellcheck="false" maxlength="32" value="'+esc((['year','regYear'].includes(key)?String(val??'').replace(/\s/g,''):numberFormatInput(val)))+'" placeholder="'+esc(placeholder)+'" aria-describedby="error-'+id+(hint?' hint-'+id:'')+'">'+(unit?'<span aria-hidden="true">'+esc(unit)+'</span>':'')+'</div>';
  return '<div class="field'+(wide?' wide':'')+'"><label for="'+id+'">'+esc(label)+'</label>'+el+(hint?'<small class="hint" id="hint-'+id+'">'+esc(hint)+'</small>':'')+'<span class="error" id="error-'+id+'"></span></div>';
}
const tri=[['unknown','Не подтверждено'],['yes','Да'],['no','Нет']];
const yn=[['no','Нет'],['yes','Да']];
const card=(title,sub,inside)=>'<section class="card"><h3>'+esc(title)+'</h3>'+(sub?'<p class="card-sub">'+esc(sub)+'</p>':'')+inside+'</section>';
const grid=(inside,extra='')=>'<div class="field-grid '+extra+'">'+inside+'</div>';
const btn=(text,attrs='',className='secondary')=>'<button type="button" class="button '+className+'" '+attrs+'>'+esc(text)+'</button>';
const details=(title,inside,open=false)=>'<details class="compact-details" '+(open?'open':'')+'><summary>'+esc(title)+'</summary><div class="details-inner">'+inside+'</div></details>';
const sourceLinks=[
['ФНС — налоговые изменения 2026 года','https://www.nalog.gov.ru/new2026/'],
['ФНС — УСН','https://www.nalog.gov.ru/rn77/ip/ip_pay_taxes/usn/'],
['ФНС — АУСН','https://www.nalog.gov.ru/ausn/'],
['ФНС — ЕСХН','https://www.nalog.gov.ru/rn77/taxation/taxes/eshn/'],
['НК РФ, ст. 284 — налог на прибыль','https://www.consultant.ru/document/cons_doc_LAW_28165/eb9180fc785448d58fe76ef323fb67d1832b9363/'],
['НК РФ, ст. 164 — ставки НДС','https://www.consultant.ru/document/cons_doc_LAW_28165/35cc6698564adc4507baa31c9cfdbb4f2516d068/'],
['ФНС — взносы ИП','https://www.nalog.gov.ru/rn12/ifns/oper12/info/16683861/'],
['НК РФ, ст. 430 — взносы ИП и КФХ','https://www.consultant.ru/document/cons_doc_LAW_28165/c03008a92ccba28226abe4034e9aa43e3a2ffeb4/'],
['СФР — страховые взносы на травматизм','https://sfr.gov.ru/branches/arkhangelsk/info/~2026/10/17/15141?info_category=2'],
['НК РФ, ст. 346.21 — вычеты УСН','https://www.consultant.ru/document/cons_doc_LAW_28165/22c21f60902851e312e9a7ebc582ba92ecea94a6/'],
['НК РФ, ст. 145 — освобождение от НДС','https://www.consultant.ru/document/cons_doc_LAW_28165/8f399ec989074fdad875f9a672a1b091ea9bf05c/'],
['НК РФ, ст. 346.12 — ограничения УСН','https://www.consultant.ru/document/cons_doc_LAW_28165/a1d86f7078e645869b02fde85e8c972193557dee/'],
['НК РФ, ст. 346.2 — критерии ЕСХН и исключение','https://www.consultant.ru/document/cons_doc_LAW_28165/fcec304852288b991a30f34bb06ce146433b7ee8/'],
['ФНС — база дополнительного взноса 1%','https://www.nalog.gov.ru/rn77/taxation/insprem/16683191/'],
['НК РФ, ст. 217 — льгота НДФЛ КФХ','https://base.garant.ru/77680496/4132834011083186a07350b1579a99a1/'],
['ФНС — шкала НДФЛ','https://ausn.nalog.gov.ru/create_business/ip/in_progress/ndfl/year_results/'],
['17-ФЗ, ст. 3 — запрет АУСН для КФХ','https://www.consultant.ru/document/cons_doc_LAW_410240/c27893d3683f66ba8bc5788c7372c424744f083f/'],
['ФНС — лимиты УСН','https://www.nalog.gov.ru/rn70/news/seminar/16679341/'],
['ФНС — переход со специальных ставок НДС','https://www.nalog.gov.ru/rn59/news/activities_fts/16605198/'],
['ФНС — взносы главы КФХ','https://www.nalog.gov.ru/rn95/news/tax_doc_news/16643642/']
];
function renderForm(){
  const isK=d.form==='kfh',ooo=d.form==='ooo',agri=isK||d.agri;
  let html=card('Категория налогоплательщика','', '<div class="choice-grid" role="radiogroup" aria-label="Категория">'+[['ip','ИП','Предприниматель'],['ooo','ООО','Организация'],['kfh','ИП — глава КФХ','Фермерское хозяйство']].map(([k,l,s])=>'<label class="choice"><input type="radio" name="form" data-field="form" data-source="data" value="'+k+'" '+(d.form===k?'checked':'')+'><span>'+l+'<small>'+s+'</small></span></label>').join('')+'</div>'+(!isK?field('agri','Сельскохозяйственная деятельность',{check:true}):'<p class="info-line">Для главы КФХ учитываются фиксированные взносы за всех членов хозяйства. АУСН недоступна.</p>'));
  html+=card('Доходы и расходы','Введите суммы, включая НДС, если он предъявлен покупателю или поставщиком.',grid(field('R','Выручка за год',{unit:'₽',hint:'Ожидаемая выручка за расчётный год с учётом НДС (если он предъявлен). Задаёт масштаб расчёта на текущий год. При изменении сверьте «Доход за предыдущий год без НДС» в блоке «Условия применения» — он проверяется отдельно для лимитов, ставок и сценариев.'})+field('V','Переменные расходы за год',{unit:'₽',hint:'Сырьё, закупки и другие переменные расходы.'})+field('C','Постоянные расходы за год',{unit:'₽',hint:'Включают взносы за работников. Личные взносы ИП или КФХ не включайте.'})+field('W','Взносы за работников за год',{unit:'₽',hint:ooo?'Учитываются в постоянных расходах; включите взносы за директора.':'Включены в постоянные расходы без НДС, включая травматизм.'})));
  html+=card('НДС по продажам и расходам','При общих ставках входящий НДС по подтверждённым покупкам принимается к вычету.',field('s10','Доля продаж с пониженной общей ставкой '+fmt(num(cfg.vat10))+'%',{unit:'%',hint:'Доля от суммы платежей с НДС. Остальные продажи — по основной ставке '+fmt(num(cfg.vat22))+'%. Ставка зависит от вида продукции.'})+
    ['v','c'].map((g,i)=>'<div class="vat-row-head"><span>'+['Переменные расходы','Постоянные расходы'][i]+'</span>'+btn('Все с НДС '+fmt(num(cfg.vat22))+'%','data-vat-all="'+g+'"','secondary small')+'</div><div class="vat-grid">'+[5,7,10,22].map(k=>field(g+k,'НДС '+fmt(num(cfg['vat'+k]))+'%',{unit:'%'})).join('')+'</div><div class="vat-residue" id="residue-'+g+'">Остаток без НДС: —</div>').join('')+
    '<p class="info-line">Доли каждой группы не должны превышать 100%. Взносы за сотрудников относятся к расходам без НДС.</p>');
  html+=card('Работники и ограничения','Для определения доступности спецрежимов.',grid(field('n','Средняя численность работников за год',{unit:'чел.',hint:isK?'Членов КФХ не включайте, если они не наёмные работники.':''})+field('hasStaff','Выплаты работникам или подрядчикам',{select:yn,hint:'Влияют на вычет УСН и травматизм АУСН.'})+field('os','Стоимость основных средств на конец года',{unit:'₽',hint:'Балансовая стоимость для УСН; для АУСН — остаточная стоимость.'})+(ooo?field('share','Доля участия юридических лиц',{unit:'%'}):''))+(ooo?field('separateOS','Для АУСН остаточная стоимость ОС отличается',{check:true})+(d.separateOS?grid(field('osAusn','Остаточная стоимость ОС для АУСН',{unit:'₽'})):''):''));
  html+=card('Условия применения','Подтвердите критерии, которые невозможно определить по годовым суммам.',field('isNew','Вновь зарегистрированный бизнес в расчётном году',{check:true})+grid((!d.isNew?field('prev','Доход за предыдущий год без НДС',{unit:'₽',placeholder:'Неизвестно',hint:'Доход за прошлый год без НДС по правилам НК РФ (не прибыль) — фактический или заданный для проверяемого сценария. По нему оцениваются лимиты и условия применения режимов и ставок НДС; не подставляйте сюда плановую выручку текущего года. Для нового бизнеса отметьте чекбокс выше.'}):'<div class="info-line">Для проверки порога УСН доход предыдущего года = 0.</div>')+field('entryUSN','Прочие условия УСН и перехода выполнены',{select:tri,hint:'Уведомление, допустимые виды деятельности, отсутствие запрещённых филиалов; для ООО — лимит за 9 месяцев.'})+field('osnoExempt','Подтверждено право на освобождение ОСНО от НДС',{select:tri,hint:'Не более '+fmt(num(cfg.osno3))+' ₽ за каждые 3 последовательных месяца; годовой порог — только оценка.'}))+
    details('Условия выбора ставок НДС на УСН',grid(field('vatSpecialOK','Выбор специальных ставок разрешён',{select:tri,hint:'С учётом ранее выбранной ставки и требований ст. 164 НК РФ.'})+field('vatGeneralOK','Выбор общих ставок разрешён',{select:tri,hint:'С учётом ограничений на отказ от специальных ставок.'})))+
    (!isK?details('Условия АУСН',grid(field('ausnOk','Регион, деятельность и ограничения допускают АУСН',{select:tri,hint:'Включая уполномоченные банки, форму выплат, ограничения по численности каждого месяца.'})+field('entryAUSN','Условия перехода на АУСН соблюдены',{select:tri})+field('ausnEven','Доходы и расходы равномерны по месяцам',{select:tri,hint:'Для годовой оценки АУСН «Доходы − расходы».'})),true):''));
  if(agri){
    html+=card('Сельскохозяйственная деятельность','Проверяем ЕСХН и специальные льготы.',grid(field('agriShare','Доля профильного дохода от реализации',{unit:'%',hint:'Сельхозпродукция собственного производства и квалифицируемые услуги по ст. 346.2 НК РФ.'})+field('agriPrev','Критерий за предшествующий период подтверждён',{select:tri})+field('agriException','Право на исключение из 70% (2026–2028)',{select:tri,hint:'Пп. 5 п. 2 ст. 346.2 НК РФ. Подтвердите соответствие условиям по итогам 2025 года.'})+field('entryESHN','Прочие условия ЕСХН и перехода выполнены',{select:tri})+field('eshnVAT','Статус освобождения ЕСХН от НДС',{select:[['unknown','Неизвестно'],['first','Впервые переходит на ЕСХН'],['never','Не пользовался освобождением'],['used','Уже использует освобождение'],['lost','Утратил право на освобождение']],hint:'Освобождение добровольное при наличии права и уведомлении. После утраты повторно не предоставляется.'})+(d.eshnVAT!=='first'?field('prevESHN','Доход от реализации на ЕСХН за прошлый год',{unit:'₽',placeholder:'Неизвестно',hint:'Без НДС. Для впервые переходящих этот показатель не нужен.'}):'')+(ooo?field('agriProfit','Прибыль ООО от собственной сельхозпродукции',{select:[['unknown','Неизвестно'],['yes','Вся прибыль квалифицируется'],['no','Нет права на ставку 0%'],['mixed','Смешанная деятельность']],hint:'Нулевая ставка налога на прибыль только при выполнении ст. 284 п. 1.3 НК РФ.'}):'')));
  }
  if(isK)html+=card('Члены КФХ','Личные страховые взносы рассчитываются отдельно.',grid(field('m','Количество членов, включая главу',{integer:true,unit:'чел.',hint:'Все члены участвуют полный год.'})+field('regYear','Год регистрации КФХ',{integer:true})+field('kfhExempt','Пятилетняя льгота НДФЛ подтверждена',{select:[['unknown','Неизвестно'],['yes','Да, все доходы квалифицируются'],['no','Нет'],['mixed','Часть доходов / членов']],hint:'В течение пяти лет с года регистрации, если льгота ранее не применялась.'})+field('kfhSingleTaxpayer','Облагаемая база относится к одному лицу',{select:tri,hint:'Если доходы распределены между членами, требуется отдельный НДФЛ на каждого.'})));
  html+=card('Региональные ставки','По умолчанию применяются федеральные ставки. Изменить их можно в настройках.',grid(field('region','Регион регистрации (необязательно)',{text:true,placeholder:'Например, Вологодская область'})+('<div class="field"><span class="field-label">Ставки из настроек</span><p class="info-line">УСН: '+fmt(num(cfg.usnD),2).replace(/,00$/,'')+'% / '+fmt(num(cfg.usnDR),2).replace(/,00$/,'')+'%; ЕСХН: '+fmt(num(cfg.eshn),2).replace(/,00$/,'')+'% '+btn('Настроить','data-go="settings"','secondary small')+'</p></div>'))+field('regionalOK','Региональные ставки проверены и применимы',{check:true})+(!ooo?field('taxHoliday','Подтверждено право на налоговые каникулы УСН 0%',{check:true}):''));
  html+='<div class="actions"><button class="button primary full" type="button" data-go="compare">Сравнить налоговые режимы</button></div>';
  $('form-container').innerHTML=html; updateResidue();
}
function updateResidue(){for(const g of ['v','c']){const target=$('residue-'+g);if(!target)continue;let total=0,valid=true;for(const k of [5,7,10,22])try{total+=M.parsed(d[g+k],{maxValue:100,precision:4}).value()}catch(e){valid=false}target.textContent=valid?'Остаток без НДС: '+fmt(100-total,2).replace(/,00$/,'')+'%':'Остаток без НДС: —';target.style.color=total>100?'var(--red)':''}}
function renderSettings(){
 let html='<div class="settings-grid"><div>'+card('Расчётный период','2026 год — единственный встроенный проверенный набор. Для другого года введите параметры законодательства и подтвердите ручную сверку.',grid(field('year','Расчётный год',{source:'config',integer:true})+'<div class="field"><span class="field-label">Статус</span><div id="config-status" class="info-line"></div></div>')+'<label class="checkline"><input id="manualConfirmed" type="checkbox" '+(manualConfirmed?'checked':'')+'><span>Проверены вручную изменённые нормативные параметры</span></label><span class="error" id="error-manualConfirmed"></span>');
 for(const group of M.configGroups){html+='<details class="settings-group" '+(group.title==='Налоговые ставки, %'?'open':'')+'><summary>'+esc(group.title)+'</summary><div class="settings-body">'+grid(group.fields.map(([k,l])=>field(k,l,{source:'config',integer:k.startsWith('ndflB')||k==='usnStaff'||k==='ausnStaff'})).join(''))+'</div></details>'}
 html+='</div><aside class="settings-sticky">'+card('Вычисляемые параметры','Обновляются автоматически, вручную не редактируются.','<div id="derived-content"></div>')+card('Нормативные источники','Проверяйте правовые редакции и региональные нормы.','<ol class="source-list">'+sourceLinks.map(([t,u])=>'<li><a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">'+esc(t)+'</a></li>').join('')+'</ol>')+'</aside></div>';
 $('settings-container').innerHTML=html;renderDerived();
}
function renderDerived(){
  const cv=M.validateConfig(cfg),target=$('derived-content'),status=$('config-status');if(!target)return;
  if(!cv.valid){target.innerHTML='<div class="empty">Исправьте настройки.</div>';status.textContent='Есть ошибки';return}
  const c=cv.config,L=M.configDerived(c),changed=Object.keys(M.defaultConfig).some(k=>c[k]!==M.defaultConfig[k]);status.textContent=changed?'Ручной набор · не верифицирован автоматически':'Проверенный набор 2026';
  const items=[['Лимит дохода УСН',L.usnIncome.value(),fmt(c.usnIncomeBase)+' × '+fmt(c.deflator,3)],['Порог специальной ставки 1',L.vat5Limit.value(),fmt(c.vat5Base)+' × '+fmt(c.deflator,3)],['Лимит ОС УСН',L.usnOS.value(),fmt(c.usnOsBase)+' × '+fmt(c.deflator,3)],['ОСНО: оценочный порог за год',L.osnoAnnual.value(),fmt(c.osno3)+' × 4'],['Максимальные взносы обычного ИП',L.maxOwn.value(),fmt(c.fixed)+' + '+fmt(c.extraCap)]];
  target.innerHTML=items.map(([l,v,f])=>'<div class="derived-item"><span>'+esc(l)+'</span><strong>'+fmtMoney(v)+'</strong><small>'+esc(f)+' = '+fmt(v)+'</small></div>').join('');
}
// Reconcile the visible agricultural checkbox before any calculation/navigation.
 // Browsers may restore form control values independently of saved JS state.
 function syncAgriculture(){
   if(d.form==='kfh'){d.agri=true;return}
   const control=$('agri');
   if(tab==='input'&&control&&control.type==='checkbox'){
     const checked=control.checked===true;
     if(d.agri!==checked){d.agri=checked;markDemo();renderForm();}
   }else d.agri=d.agri===true;
 }
 function recompute({showAll=false}={}){
  syncAgriculture();
  syncStaff();
  calc=M.evaluate(String(d.R??'').trim()===''?{...d,R:'0'}:d,cfg,{manualConfirmed});
  $('header-year').textContent=String(num(cfg.year)||'—');updateResidue();renderDerived();applyErrors(showAll);renderSidebar();renderMobile();if(tab==='compare')renderCompare();if(tab==='detail')renderDetail();save();
}
function applyErrors(showAll=false){
  for(const input of document.querySelectorAll('[data-field]')){
    const key=input.dataset.field,isCfg=input.dataset.source==='config',err=(isCfg?calc.configErrors:calc.errors)?.[key], display=err;const node=$('error-'+input.id);
    if(node)node.textContent=display?err:'';
    if(input.type!=='radio'&&input.type!=='checkbox')input.setAttribute('aria-invalid',display?'true':'false');
  }
  if($('error-manualConfirmed'))$('error-manualConfirmed').textContent=calc.configErrors?.manualConfirmed||'';
  if($('manualConfirmed'))$('manualConfirmed').setAttribute('aria-invalid',calc.configErrors?.manualConfirmed?'true':'false');
}
const bestNames=()=>calc.recommendation.map(r=>r.label+' · '+r.vatLabel).join('; ');
const empty=msg=>'<div class="empty">'+esc(msg)+'</div>';
const waiting=()=>calc.valid&&num(d.R)===0;
const result=()=>calc.valid&&!waiting()?calc.recommendation[0]:null;
const labelProfit=(r)=>r&&r.metrics.NP<0?'Наименьший убыток':calc.preliminary?'Расчётная прибыль (оценка)':'Максимальная расчётная прибыль';
const nameOf=r=>r.label+' · '+r.vatLabel;
function errorsList(){
 const pairs=[...Object.entries(calc.errors||{}),...Object.entries(calc.configErrors||{}).map(([k,v])=>[k==='manualConfirmed'?k:'cfg-'+k,v])];
 return pairs.map(([id,message])=>({id,message,label:fieldLabels[id]||({manualConfirmed:'Подтверждение нормативных параметров',form:'Категория налогоплательщика'}[id])||id}));
}
function jumpButton(id,message){return btn(message,'data-jump="'+esc(id)+'"','jump-link');}
function errorLinks(){return '<div class="notice error-notice"><strong>Исправьте исходные данные или настройки:</strong><ul class="check-list">'+errorsList().map(e=>'<li>'+jumpButton(e.id,e.label+': '+e.message)+'</li>').join('')+'</ul></div>';}
function conditionsHtml(r){
 if(!r||r.status!=='conditional')return '';
 const conditions=r.conditions||[];
 return '<div class="notice warn-notice"><strong>Что нужно проверить</strong><ul class="check-list">'+conditions.map(e=>'<li>'+(e.field?jumpButton(e.field,e.message):esc(e.message))+'</li>').join('')+'</ul><p class="subtext">Предварительная оценка, не подтверждение права на режим.</p>'+(calc.best.length?'<p class="subtext">Лучший подтверждённый вариант: '+esc(nameOf(calc.best[0]))+' — '+fmtMoney(calc.best[0].metrics.NP)+'.</p>':'')+'</div>';
}
// Preserve action buttons across blur/recompute so a pending click is not lost.
const renderedMarkup=new WeakMap();
function stableMarkup(el,html){if(renderedMarkup.get(el)!==html){el.innerHTML=html;renderedMarkup.set(el,html);}}
function renderSidebar(){
 const s=$('sidebar');if(!s)return;
 let vals=[];for(const [k,l] of [['R','Выручка'],['V','Переменные расходы'],['C','Постоянные расходы']]){try{vals.push([l,fmtMoney(M.parsed(d[k]).value())])}catch(e){vals.push([l,'—'])}}
 if(calc.valid&&d.form==='kfh')vals.push(['Взносы членов КФХ',fmtMoney(num(cfg.fixed)*Number(String(d.m).replace(/\s/g,'')))]);
 let html='<section class="card"><h3>Сводка за год</h3><p class="card-sub">'+esc(M.fm[d.form])+' · '+esc(num(cfg.year)||'—')+'</p><dl class="mini-list">'+vals.map(([l,v])=>'<div><dt>'+esc(l)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>';
 const r=result();
 if(!calc.valid)html+=errorLinks();
 else if(waiting())html+='<div class="summary-best unknown"><strong>Введите выручку и расходы</strong></div>';
 else if(r){html+='<div class="summary-best '+(calc.preliminary?'unknown':'')+'"><div class="eyebrow">'+(calc.preliminary?'Предварительно · ':'')+labelProfit(r)+'</div><strong>'+esc(bestNames())+'</strong><div class="amount">'+fmtMoney(r.metrics.NP)+'</div><div class="muted">'+(calc.preliminary?'Требуется подтверждение условий':'Среди подтверждённых вариантов')+'</div></div>'+conditionsHtml(r)+'<p class="subtext">'+calc.available+' доступно · '+calc.conditional+' условно</p>'}
 else html+='<div class="summary-best unknown"><strong>Нет доступных или условных вариантов</strong></div>';
 html+='<hr class="divider">'+btn('Сравнить налоговые режимы','data-go="compare"','primary full')+'<p class="subtext">Годовая оценка для выбора режима. Не заменяет налоговую декларацию.</p></section>';
 if(!storageOK)html+='<div class="notice warn-notice">Браузер не позволяет сохранять данные локально.</div>';
 stableMarkup(s,html);
}
function renderMobile(){
 const el=$('mobile-summary');if(!el)return;
 let line='',sub='',action=btn('Сравнить','data-go="compare"','primary small');
 const r=result();
 if(!calc.valid){const e=errorsList()[0];line='Ошибка: '+(e?.label||'Проверьте данные');sub=e?.message||'';if(e)action=jumpButton(e.id,'Исправить');}
 else if(waiting())line='Введите выручку и расходы';
 else if(r){line=(calc.preliminary?'Предварительно · ':'')+(r.metrics.NP<0?'Наименьший убыток · ':'')+nameOf(r);sub=fmtMoney(r.metrics.NP);}
 else line='Нет доступных вариантов';
 stableMarkup(el,'<div class="mobile-summary-copy"><strong>'+esc(line)+'</strong><span>'+esc(sub)+'</span></div>'+action);
}
function syncStaff(){if(num(d.W)>0||num(d.n)>0){d.hasStaff='yes';const el=$('hasStaff');if(el)el.value='yes';}}
function goField(id){
 const destination=id.startsWith('cfg-')||id==='manualConfirmed'?'settings':'input';
 if(tab!==destination)setTab(destination);
 const el=$(id);if(!el)return;
 for(let parent=el.parentElement;parent;parent=parent.parentElement)if(parent.tagName==='DETAILS')parent.open=true;
 el.focus({preventScroll:true});el.scrollIntoView({block:'center',behavior:'smooth'});
}
const statusLabel=r=>r.status==='available'?'Доступен':r.status==='conditional'?'Условно':'Недоступен';
const isBest=r=>calc.recommendation.some(b=>b.id===r.id);
const statusBadge=r=>'<span class="status '+r.status+'">'+statusLabel(r)+'</span>';
const changedNotice=()=>calc.configChanged?'<div class="notice warn-notice">Часть нормативных параметров изменена вручную. Проверьте их применимость в расчётном году.</div>':'';
const notesHtml=r=>r.notes.length?'<details class="compact-details"><summary>Оговорки и проверки</summary><div class="details-inner">'+r.notes.map(t=>'<p class="subtext">'+esc(t)+'</p>').join('')+'</div></details>':'';
function renderCompare(){
 const target=$('compare-content');if(!calc.valid){target.innerHTML=errorLinks();return}if(waiting()){target.innerHTML=empty('Введите выручку и расходы')+btn('К исходным данным','data-go="input"');return}
 const b=result(),rs=calc.results, avail=rs.filter(r=>r.status==='available'), ranked=[...avail].sort((a,b)=>b.metrics.NP-a.metrics.NP);
 const kpi=(label,main,small='',best=false)=>'<div class="kpi '+(best?'best':'')+'"><div class="kpi-label">'+esc(label)+'</div><div class="kpi-main">'+esc(main)+'</div>'+(small?'<div class="kpi-small">'+esc(small)+'</div>':'')+'</div>';
 let html=changedNotice()+'<div class="kpi-grid">'+kpi(calc.preliminary?'Предварительно':'Лучший режим',b?b.label:'Не определён',b?b.vatLabel+(calc.recommendation.length>1?' · несколько равных вариантов':''):'Недостаточно подтверждённых данных',!!b)+kpi(b&&b.metrics.NP<0?'Наименьший убыток':calc.preliminary?'Расчётная прибыль (оценка)':'Максимальная чистая прибыль',b?fmtMoney(b.metrics.NP):'—',b?'Рентабельность '+pctFmt(b.metrics.margin):'',!!b)+kpi('Налоговая нагрузка',b?pctFmt(b.metrics.loadPercent):'—',b?fmtMoney(b.metrics.load)+' нетто':'')+kpi('Доступные режимы',String(calc.available)+' из '+rs.length,calc.conditional+' условно')+'</div>';
 html+=conditionsHtml(b);
 if(calc.recommendation.length>1)html+='<div class="notice">Равная максимальная прибыль: '+esc(bestNames())+'.</div>';
 html+=card('Сравнительная таблица','Чистая прибыль, налог и фискальная нагрузка. Недоступные режимы не участвуют в выборе.', '<div class="table-wrap compare-table"><table><thead><tr><th>Налоговый режим / НДС</th><th class="money">Чистая прибыль</th><th class="money">Налог</th><th class="money">Нагрузка, ₽</th><th class="money">Нагрузка, %</th><th>Применимость</th><th>Расчёт</th></tr></thead><tbody>'+rs.map(r=>{
 const m=r.metrics,top=isBest(r);return '<tr class="'+r.status+(top?' top':'')+'" data-result-id="'+r.id+'"><td class="regime">'+esc(r.label)+'<small>'+esc(r.vatLabel)+'</small>'+(top?'<span class="status '+(calc.preliminary?'conditional':'best-badge')+'">'+(calc.preliminary?'Предварительно':r.metrics.NP<0?'Наименьший убыток':'Максимум')+'</span>':'')+'</td><td class="money"><strong>'+(m?fmtMoney(m.NP):'—')+'</strong></td><td class="money">'+(m?fmtMoney(m.T):'—')+'</td><td class="money">'+(m?fmtMoney(m.load):'—')+'</td><td class="money">'+(m?pctFmt(m.loadPercent):'—')+'</td><td class="status-cell">'+statusBadge(r)+(r.status!=='available'?'<span class="reason">'+esc(r.reason)+'</span>':'')+'</td><td>'+(m?btn('Детали','data-detail="'+r.id+'"','secondary small'):'—')+'</td></tr>'
 }).join('')+'</tbody></table></div><div class="result-mobile">'+rs.map(r=>{let m=r.metrics;return '<article class="result-card '+r.status+(isBest(r)?' top':'')+'" data-mobile-result="'+r.id+'"><div class="result-card-head"><div class="result-card-name">'+esc(r.label)+'<small>'+esc(r.vatLabel)+'</small></div>'+statusBadge(r)+'</div>'+(r.status!=='available'?'<p class="reason">'+esc(r.reason)+'</p>':'')+(m?'<div class="mobile-metrics"><div class="profit"><span>Чистая прибыль'+(isBest(r)?(calc.preliminary?' · предварительно':m.NP<0?' · наименьший убыток':' · максимум'):'')+'</span><strong>'+fmtMoney(m.NP)+'</strong></div><div><span>Налог</span><strong>'+fmtMoney(m.T)+'</strong></div><div><span>Нагрузка</span><strong>'+fmtMoney(m.load)+'</strong></div><div><span>Доля от поступлений</span><strong>'+pctFmt(m.loadPercent)+'</strong></div></div><div style="margin-top:10px">'+btn('Как рассчитано','data-detail="'+r.id+'"','secondary small')+'</div>':'')+'</article>'}).join('')+'</div><p class="subtext">Нагрузка — налог, личные взносы, взносы работодателя и сальдо НДС. Условный вариант с большей прибылью показан предварительно; подтверждённый результат указан отдельно. Диаграмма показывает только доступные режимы. Проверяйте право на применение режима, НДС и региональные льготы.</p>');
 let chart='';
 if(ranked.length){const all=ranked.map(r=>r.metrics.NP),lo=Math.min(0,...all),hi=Math.max(0,...all),span=hi-lo||1,zero=(-lo/span)*100;
 chart='<div class="chart" role="img" aria-label="Диаграмма чистой прибыли по доступным режимам">'+ranked.map(r=>{const n=r.metrics.NP,left=Math.min(zero,(n-lo)/span*100),width=Math.abs(n/span*100);return '<div class="chart-row"><div class="chart-label">'+esc(r.label)+'<small>'+esc(r.vatLabel)+'</small></div><div class="bar-area"><span class="bar-zero" style="left:'+Math.min(99.7,zero)+'%"></span><span class="bar '+(n<0?'negative ':'')+(isBest(r)?'best':'')+'" style="left:'+left+'%;width:'+Math.max(.15,width)+'%"></span></div><div class="chart-value">'+fmtMoney(n)+'</div></div>'}).join('')+'</div><p class="chart-caption">Только подтверждённо доступные варианты. Отрицательная прибыль отложена влево от нулевой оси.</p>';
 }else chart=empty('Нет подтверждённых вариантов для диаграммы.');
 html+=card('Чистая прибыль по доступным режимам','За календарный год, ₽',chart);
 html+='<div class="notice">Сравнительный расчёт за год. Не проверены все специальные запреты, фактические даты перехода, особые расходы, распределение доходов между лицами и региональные льготы. АУСН «Доходы − расходы» — годовая оценка при равномерных показателях.</div>';
 target.innerHTML=html;
}
function pnlRow(label,val,m,cls='',signed=false){return '<tr class="'+cls+'"><td>'+esc(label)+'</td><td class="money">'+(signed&&val>0?'+':'')+fmtMoney(val)+'</td><td class="money">'+pctFmt(m.N===0?null:val/m.N*100)+'</td></tr>'}
function rateBreakdown(parts,prefix,m){return parts.filter(a=>Math.abs(a.gross)>0.000001).map(a=>pnlRow(prefix+(a.rate?' с НДС '+fmt(num(cfg['vat'+a.rate]))+'%':' без НДС'),-a.net,m,'subrow')).join('')}
function detailRank(r){
 const confirmed=calc.best[0],leader=calc.recommendation[0],reference=confirmed||leader;
 const delta=reference?Math.round((r.metrics.NP-reference.metrics.NP)*100)/100:0;
 const gap=n=>{const amount=Math.round(Math.abs(n)*100)/100;return Number.isInteger(amount)?fmtMoney(amount):exact(amount);};
 let headline='',description='',tone='neutral';
 if(r.status==='available'){
   const optimal=calc.best.some(b=>b.id===r.id);
   headline=optimal?'Оптимальный среди доступных':'Не оптимальный среди доступных';
   tone=optimal?'good':'neutral';
   description=optimal?(calc.best.length>1?'Несколько режимов с одинаковым лучшим результатом.':'Лучший подтверждённый результат по чистой прибыли.'):
     'На '+gap(delta)+' меньше чистой прибыли, чем '+nameOf(confirmed)+'.';
   if(calc.preliminary&&leader)description+=' Предварительный лидер: '+nameOf(leader)+'; преимущество над выбранным: '+gap(leader.metrics.NP-r.metrics.NP)+'.';
 }else{
   tone='pending';
   headline=isBest(r)?'Предварительно · потенциальный лидер':'Условный вариант · требует подтверждения';
   if(reference&&delta!==0)description=(delta>0?'На '+gap(delta)+' больше':'На '+gap(delta)+' меньше')+' чистой прибыли, чем '+(confirmed?'у лучшего доступного: ':'у предварительного лидера: ')+nameOf(reference)+'.';
   else if(reference&&r.id!==reference.id)description='Равный результат с '+nameOf(reference)+'.';
   else description='Подтверждённый оптимальный режим пока не определён.';
   if(confirmed&&delta===0&&r.id!==confirmed.id)description='Равный результат с лучшим доступным режимом: '+nameOf(confirmed)+'.';
 }
 return '<div class="detail-rank '+tone+'" role="status"><strong>'+esc(headline)+'</strong><small>'+esc(description)+'</small></div>';
}
function ausnAdjustment(m){
 const W=num(d.W),C=num(d.C);
 return {W,C,saving:Math.round((W-m.Weff)*100)/100};
}
function permanentRows(r){
 const m=r.metrics;
 if(!r.mode.startsWith('ausn'))return pnlRow('Постоянные расходы',-m.Ec,m)+rateBreakdown(m.cParts,'Расходы',m);
 const a=ausnAdjustment(m);
 return pnlRow('Исходные постоянные расходы',-a.C,m)+pnlRow('Исключены исходные взносы за работников',a.W,m,'adjustment',true)+pnlRow('Фиксированный взнос на травматизм',-m.Weff,m,'adjustment')+pnlRow('Постоянные расходы после корректировки',-m.Ec,m,'subtotal');
}
function formulas(r){
 const m=r.metrics,blocks=[];
 const add=(t,f,description)=>blocks.push('<div class="formula-block"><strong>'+esc(t)+'</strong><p><code>'+esc(f)+'</code></p>'+(description?'<p>'+esc(description)+'</p>':'')+'</div>');
 if(r.vat==='free')add('Выручка без НДС',fmtMoney(m.R)+' = '+fmtMoney(m.N),'В рамках варианта НДС с обычной реализации не начисляется.');
 else add('Выручка без НДС',m.revParts.map(p=>exact(p.gross)+' / '+fmt(1+p.rate/100,2)).join(' + ')+' = '+exact(m.N),r.vat==='special'?'Спецставка; входящий НДС к вычету не принимается.':'Отдельно очищаются части выручки по соответствующим ставкам.');
 if(r.mode.startsWith('ausn')){const a=ausnAdjustment(m);add('Корректировка взносов при АУСН',exact(a.W)+' − '+exact(m.Weff)+' = '+exact(a.saving), (a.saving>=0?'Расчётная экономия взносов.':'Расчётное увеличение взносов.')+' Из постоянных расходов исключаются исходные взносы за работников и включается фиксированный взнос на травматизм. Это не фактический возврат денег; корректировка уже учтена в прибыли.');}
 add('Расходы и операционная прибыль',exact(m.N)+' − '+exact(m.Ev)+' − '+exact(m.Ec)+' = '+exact(m.P),r.vat==='general'?'Расходы за вычетом подтверждённого входящего НДС.':r.mode.startsWith('ausn')?'Взносы за работников заменены фиксированным взносом на травматизм.':'Входящий НДС включён в расходы.');
 if(d.form==='kfh')add('Фиксированные взносы КФХ',fmtMoney(num(cfg.fixed))+' × '+d.m+' = '+exact(m.I),'Дополнительный взнос 1% по деятельности КФХ не начисляется.');
 else if(d.form==='ip'&&!r.mode.startsWith('ausn'))add('Личные взносы ИП',fmtMoney(m.ownFixed)+' + MIN(MAX(('+exact(m.extraBase)+' − '+fmtMoney(num(cfg.extraThreshold))+') × '+fmt(num(cfg.extraRate),2)+'%, 0), '+fmtMoney(num(cfg.extraCap))+') = '+exact(m.I),'Дополнительный взнос: '+exact(m.ownExtra)+'.');
 else add('Личные взносы',fmtMoney(m.I),'На АУСН — ноль, для ООО личных взносов предпринимателя нет.');
 add('Налог',m.formula+' = '+fmtMoney(m.T),m.baseLabel+': '+exact(m.base)+'.'+(m.effectiveRate!==null?' Ставка '+fmt(m.effectiveRate,2)+'%.':'')+(m.minimum>0?' Минимальный налог '+exact(m.minimum)+'.':'')+(m.deduction>0?' Вычет '+exact(m.deduction)+'.':''));
 if(r.mode==='osno'&&d.form!=='ooo'&&m.base>0){let lower=0;const lines=[];for(let i=1;i<=5;i++){const hi=i===5?m.base:num(cfg['ndflB'+i]),portion=Math.max(0,Math.min(m.base,hi)-lower),rate=num(cfg['ndflR'+i]);if(portion>0)lines.push(exact(portion)+' × '+fmt(rate)+'% = '+exact(portion*rate/100));lower=hi}add('Прогрессивная шкала НДФЛ',lines.join(' + '),'Налог округляется до рубля.')}
 const vatRates=[...new Set(m.revParts.filter(p=>p.gross>0).map(p=>fmt(p.rate,4).replace(/0+$/,'').replace(/,$/,'')+'%'))].join(' / ');
 const vatExplanation=r.vat==='free'?'В этом варианте НДС с обычной реализации не начисляется, входящий НДС к вычету не принимается.':r.vat==='general'?'Начисленный НДС с выручки по ставке '+vatRates+' за вычетом входящего НДС, принимаемого к вычету.':'Начисленный НДС с выручки по специальной ставке '+vatRates+'; входящий НДС к вычету не принимается.';
 add('НДС',exact(m.outgoing)+' − '+exact(m.incoming)+' = '+exact(m.VATbalance),vatExplanation+' Это расчётная сумма по годовой модели, а не фактическое кассовое или бухгалтерское сальдо.'+(m.VATbalance<0?' Потенциальное возмещение / перенос, не гарантированный возврат.':'')+' Повторно из прибыли не вычитается.');
 add('Чистая прибыль',exact(m.P)+' − '+exact(m.I)+' − '+fmtMoney(m.T)+' = '+exact(m.NP),'Расходы и НДС уже учтены в операционной прибыли.');
 add('Фискальная нагрузка',fmtMoney(m.T)+' + '+exact(m.I)+' + '+exact(m.Weff)+' + ('+exact(m.VATbalance)+') = '+exact(m.load),'Налоговая нагрузка от поступлений: '+pctFmt(m.loadPercent)+'. Без НДС: '+exact(m.loadNoVat)+'.');
 return blocks.join('');
}
function renderDetail(){
 const target=$('detail-content');if(!calc.valid){target.innerHTML=errorLinks();return}if(waiting()){target.innerHTML=empty('Введите выручку и расходы');return}
 const rs=calc.results.filter(r=>r.metrics);if(!rs.length){target.innerHTML=empty('Нет доступных или условно рассчитанных вариантов.');return}
 let r=rs.find(r=>r.id===detailId)||result()||rs[0];detailId=r.id;const m=r.metrics;
 let html='<div class="detail-toolbar"><div class="field"><label for="detail-select">Налоговый режим</label><select id="detail-select">'+rs.map(a=>'<option value="'+a.id+'" '+(r.id===a.id?'selected':'')+'>'+esc(a.label+' · '+a.vatLabel+(a.status==='conditional'?' · условно':''))+'</option>').join('')+'</select></div>'+statusBadge(r)+detailRank(r)+'</div>';
 if(r.status==='conditional')html+=conditionsHtml(r);
 const pnl='<table class="pnl"><thead><tr><th>Показатель</th><th class="money">Сумма, ₽</th><th class="money">% выручки</th></tr></thead><tbody>'+pnlRow('Выручка без НДС',m.N,m)+pnlRow('Переменные расходы',-m.Ev,m)+rateBreakdown(m.vParts,'Расходы',m)+pnlRow('Валовая прибыль',m.grossProfit,m,'subtotal')+permanentRows(r)+pnlRow('Операционная прибыль',m.P,m,'subtotal')+pnlRow(d.form==='kfh'?'Взносы за главу и членов КФХ':'Взносы ИП за себя',-m.I,m)+pnlRow('Налог',-m.T,m)+pnlRow('Чистая прибыль',m.NP,m,'total')+'</tbody></table><p class="subtext">Рентабельность чистой прибыли: '+pctFmt(m.margin)+'. Взносы работодателя уже учтены в постоянных расходах.</p>'+(r.mode.startsWith('ausn')?'<p class="subtext">Корректировка взносов — '+(ausnAdjustment(m).saving>=0?'расчётная экономия ':'расчётное увеличение ')+fmtMoney(Math.abs(ausnAdjustment(m).saving))+'. Это не возврат денег и не дополнительное поступление.</p>':'');
 html+='<div class="detail-layout"><div>'+card('Отчёт о прибылях и убытках','Годовые суммы. Расходы показаны со знаком минус.',pnl)+card('НДС и нагрузка','Справочно — эти суммы не вычитаются из прибыли повторно.','<dl class="mini-list">'+[['НДС с продаж',m.outgoing],['НДС к вычету',m.incoming],['Расчётный НДС к уплате',m.VATdue],['Потенциальное возмещение / перенос',m.VATrefund],['Взносы работодателя',m.Weff],['Налоги и взносы без НДС',m.loadNoVat],['Фискальная нагрузка (нетто)',m.load]].map(([l,v])=>'<div><dt>'+esc(l)+'</dt><dd>'+exact(v)+'</dd></div>').join('')+'</dl>'+notesHtml(r))+'</div><div>'+card('Как рассчитано','Формулы с подставленными значениями.',formulas(r))+'</div></div>';
 target.innerHTML=html;save();
}
function setTab(t,showAll=true){
 if(!tabs.includes(t))return;syncAgriculture();if(t==='input'&&tab!=='input')renderForm();tab=t;for(const name of tabs){$('panel-'+name).hidden=name!==t;const btnEl=$('tab-'+name);btnEl.setAttribute('aria-selected',String(t===name));btnEl.tabIndex=t===name?0:-1;}
 recompute({showAll});if(t==='compare'||t==='detail'||t==='settings'||t==='input')window.scrollTo({top:0,behavior:'instant'});save();
}
function markDemo(){if(demo){demo=false;$('demo-message').hidden=true}}
function changeField(el){
 const key=el.dataset.field,source=el.dataset.source;if(!key)return;
 if(source==='config'){cfg[key]=el.value;manualConfirmed=false;if($('manualConfirmed'))$('manualConfirmed').checked=false;settingsTouched.add(key);recompute();return}
 const prev=d.form;d[key]=el.type==='checkbox'?el.checked:el.value;markDemo();touched.add(key);
 if(key==='form'){if(d.form==='kfh'){d.agri=true;d.kfhSingleTaxpayer=Number(d.m)===1?'yes':'unknown'}else if(prev==='kfh'){d.agri=false}if(d.form==='ooo')d.taxHoliday=false;}
 if(['form','agri','separateOS','isNew','eshnVAT'].includes(key))renderForm();
 recompute();
}
document.addEventListener('input',event=>{
 const el=event.target;if(el.matches('[data-number]')){
  const key=el.dataset.field;if(el.dataset.source==='config'){cfg[key]=el.value;manualConfirmed=false;if($('manualConfirmed'))$('manualConfirmed').checked=false;}
  else {if(key==='m'&&num(d.m)<=1&&num(el.value)>1){d.kfhSingleTaxpayer='unknown';if($('kfhSingleTaxpayer'))$('kfhSingleTaxpayer').value='unknown'}d[key]=el.value;markDemo();}
  recompute();
 }else if(el.matches('[data-text]')){d[el.dataset.field]=el.value;markDemo();save();}
});
document.addEventListener('change',event=>{
 const el=event.target;
 if(el.id==='manualConfirmed'){manualConfirmed=el.checked;recompute();return}
 if(el.id==='detail-select'){detailId=el.value;renderDetail();return}
 if(el.matches('[data-field]:not([data-number]):not([data-text])'))changeField(el);
});
document.addEventListener('focusout',event=>{
 const el=event.target;if(!el.matches('[data-number]'))return;const isCfg=el.dataset.source==='config',key=el.dataset.field;(isCfg?settingsTouched:touched).add(key);
 try{let val=el.value;const optional=['prev','prevESHN'].includes(key);if(val.trim()||!optional){M.parsed(val,{maxValue:1e13,precision:4});el.value=['year','regYear'].includes(key)?String(val).replace(/\s/g,''):numberFormatInput(val)}else el.value='';}catch(e){}
 const obj=isCfg?cfg:d,previous=obj[key];obj[key]=el.value;
 // Formatting alone does not change the result; keep the clicked button alive.
 const normalize=v=>String(v??'').replace(/\s/g,'').replace(',','.');
 if(normalize(previous)===normalize(el.value))save();else recompute();
});
document.addEventListener('click',event=>{
 const el=event.target.closest('button');if(!el)return;
 if(el.dataset.jump){goField(el.dataset.jump);return}
 if(el.dataset.tab){setTab(el.dataset.tab);return}
 if(el.dataset.go){if(el.dataset.go==='compare'&&!calc.valid){const e=errorsList()[0];if(e)goField(e.id);return}setTab(el.dataset.go);return}
 if(el.dataset.detail){detailId=el.dataset.detail;setTab('detail');return}
 if(el.dataset.vatAll){const g=el.dataset.vatAll;let rate='100';
 if(g==='c'){try{const C=M.parsed(d.C),W=M.parsed(d.W);if(C.cmp(0)<=0||W.cmp(C)>0)rate='0';else{const fraction=C.sub(W).mul(100).div(C);rate=String(Number(fraction.n*10000n/fraction.d)/10000)}}catch(e){rate='0'}}
 for(const k of [5,7,10,22]){d[g+k]=k===22?rate:'0';const i=$(g+k);if(i)i.value=d[g+k]}markDemo();recompute({showAll:true});return}
 if(el.id==='load-example'){d={...M.example};demo=true;touched.clear();$('demo-message').hidden=false;renderForm();recompute();$('live-status').textContent='Учебный пример загружен.';return}
 if(el.id==='reset-data'){if(!window.confirm('Сбросить исходные данные? Настройки ставок сохранятся.'))return;d={...M.blank,R:''};demo=false;touched.clear();$('demo-message').hidden=true;renderForm();recompute();$('live-status').textContent='Исходные данные сброшены.';return}
 if(el.id==='reset-settings'){if(!window.confirm('Восстановить проверенный набор параметров 2026 года?'))return;cfg={...M.defaultConfig};manualConfirmed=false;settingsTouched.clear();renderSettings();renderForm();recompute();return}
});
document.querySelector('.tabs').addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();let i=tabs.indexOf(tab);i=e.key==='Home'?0:e.key==='End'?tabs.length-1:(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;setTab(tabs[i]);$('tab-'+tabs[i]).focus()});
try{renderForm();renderSettings();$('demo-message').hidden=!demo;setTab(tab,false);$('live-status').textContent='Калькулятор готов.';}catch(e){console.error(e);$('runtime-error').hidden=false;$('runtime-error').textContent='Не удалось загрузить калькулятор. Попробуйте обновить страницу.';}
})();

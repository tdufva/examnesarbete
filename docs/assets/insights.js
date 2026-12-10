import {renderGroupPicker,restoreSelection} from './group-picker.mjs?v=20261210-explore2';
import {relationshipSummary} from './explore-math.mjs?v=20261210-explore2';
import {insightScope,describeInsight,annualInsights} from './insights-math.mjs?v=20261210-explore2';
import {aggregateWorks,periodYears,commonTracks,valuesFor,groupsFor} from './newsroom-math.mjs?v=20261210-explore2';
import {articleMetrics,matchingEvidence,rareSpotlights} from './editorial-stats.mjs?v=20261210';
import {METHOD_FIELDS,MISSING,layerNote} from './method-layers.mjs?v=20261210';
import {correctionUrl} from './analysis-export.mjs?v=20261109-v2d';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>new Intl.NumberFormat('sv-SE',{maximumFractionDigits:1}).format(n),share=(n,total)=>total?num(100*n/total)+' %':'—';
const labels={all:'Bild och slöjd tillsammans',bild:'Bildkonstpedagogik',slojd:'Slöjd'},params=new URLSearchParams(location.search);
let view=['all','bild','slojd','separate'].includes(params.get('view'))?params.get('view'):['bild','slojd'].includes(params.get('discipline'))?params.get('discipline'):'all';
let year=['all','2024','2025','2026'].includes(params.get('year'))?params.get('year'):'all',balance=params.get('balance')==='common'?'common':'all',period=['2024-2025','2025-2026','2024-2026'].includes(params.get('period'))?params.get('period'):'2024-2025';
let data,editorial;
let groupBy=['university','track','country'].includes(params.get('groupBy'))?params.get('groupBy'):'university';
let trackIds=params.has('trackIds')?params.get('trackIds').split(',').filter(Boolean):null;
const scope={country:params.get('country')||'all',degree:params.get('degree')||'all',credits:params.get('credits')||'all'};
const options=()=>({balance,period,groupBy,trackIds,...scope});
function analysisLink(discipline,field='topics',category='',selectedYear=year,work='',university='',focusIds=null){
 const p=new URLSearchParams({discipline,year:selectedYear,field,balance,period});if(category)p.set('category',category);if(work)p.set('work',work);if(university)p.set('university',university);p.set('groupBy',groupBy);for(const [key,value] of Object.entries(scope))if(value!=='all')p.set(key,value);if(focusIds!==null||trackIds!==null)p.set('trackIds',(focusIds??trackIds).join(','));p.set('view',work?'works':field in METHOD_FIELDS?'methods':'themes');
 return './?'+p+(work?'#work-'+work:'#jamfor');
}
const link=(discipline,field,category,text,selectedYear=year)=>`<a href="${esc(analysisLink(discipline,field,category,selectedYear))}">${esc(text)} →</a>`;
function sourceCard(e,discipline){
 const r=data.records.find(r=>r.id===e.record_id);if(!r)return '';
 const institutions=[...new Set(r.track_ids.map(id=>data.tracks.find(t=>t.id===id).university_label))];
 return `<article class="ed-source-card"><p class="eyebrow">${e.role==='counterexample'?'Ett exempel som nyanserar':'Ett konkret exempel'} · ${r.year}</p><h5 lang="${esc(r.language)}">${esc(r.original_title)}</h5>${r.title_sv!==r.original_title?`<p class="ed-translation">Svensk titel · AI-översättning: ${esc(r.title_sv)}</p>`:''}<p class="nr-fine">${esc([r.authors,...institutions].filter(Boolean).join(' · '))}</p><p>${esc(e.commentary_sv)}</p><p class="nr-fine">${esc(e.limitation_sv)}</p><a href="${esc(analysisLink(discipline,'themes','',String(r.year),r.id))}">Läs analysreferat och metodbelägg →</a><a class="ed-correction-link" href="${esc(correctionUrl(r))}" target="_blank" rel="noopener">Föreslå rättelse för arbetet ↗</a></article>`;
}
function metricTable(works,article,discipline){
 const subjects=discipline==='all'?['bild','slojd']:[discipline];
 return '<div class="ed-metric-scroll"><table class="ed-metric-table"><thead><tr><th scope="col">Kodad aspekt</th>'+subjects.map(d=>`<th scope="col">${esc(labels[d])}</th>`).join('')+'</tr></thead><tbody>'+articleMetrics(works,article.id).map(metric=>`<tr><th scope="row">${esc(metric.label)}</th>${subjects.map(d=>{const subset=works.filter(r=>r.track_ids.some(id=>data.tracks.find(t=>t.id===id).discipline===d)),m=articleMetrics(subset,article.id).find(m=>m.label===metric.label);return `<td>${m.total?`${m.count}/${m.total}<small>${share(m.count,m.total)}</small>`:'—<small>Underlag saknas</small>'}</td>`;}).join('')}</tr>`).join('')+'</tbody></table></div>';
}
function articleBlock(article,c,discipline,index){
 const evidence=matchingEvidence(article,c.works),metrics=articleMetrics(c.works,article.id),first=metrics[0];
 return `<details class="ed-question" ${index===0?'open':''}><summary><span class="eyebrow">Fråga ${index+1}</span><span>${esc(article.title_sv)}</span></summary><div class="ed-question-body"><p class="ed-question-deck">${esc(article.question_sv)}</p><p class="nr-fine">Tolkningsbakgrund för hela samlingen. Siffror och visade källexempel nedan följer ditt aktuella urval.</p><p>${esc(article.intro_sv)}</p>${metricTable(c.works,article,discipline)}<p class="nr-fine">${esc(article.stat_plan_sv)} Flera aspekter kan finnas i samma arbete.</p><div class="ed-source-grid">${evidence.map(e=>sourceCard(e,discipline)).join('')||'<p>Inget av de redaktionellt valda exemplen ingår i detta år och ämnesurval. Öppna analysen för att granska hela det aktuella underlaget.</p>'}</div>${link(discipline,first.field||'themes',first.category||'','Undersök frågans kodning i analysen')}</div></details>`;
}
function institutionProfiles(works,discipline){
 return '<details class="ed-more"><summary>Profiler för de valda grupperna</summary>'+groupsFor(data.tracks,{...options(),discipline}).map(group=>{
  const tracks=data.tracks.filter(t=>group.track_ids.includes(t.id));
  const ids=new Set(tracks.map(t=>t.id));
  const subset=works.filter(r=>r.track_ids.some(id=>ids.has(id)));
  if(!subset.length)return '';
  const institution=group.label;
  const theme=aggregateWorks(subset,'themes').ranking[0];
  const collection=aggregateWorks(subset,'collection').ranking.find(r=>r.label!==MISSING);
  const lines=tracks.map(track=>({track,works:subset.filter(r=>r.track_ids.includes(track.id))})).filter(row=>row.works.length);
  const linesTable=groupBy==='university'&&lines.length>1?`<div class="ed-metric-scroll"><table class="ed-metric-table ed-institution-table"><caption>Linjer i det aktuella urvalet</caption><thead><tr><th scope="col">Linje</th><th scope="col">Antal</th><th scope="col">Vanligaste tema</th></tr></thead><tbody>${lines.map(({track,works:rows})=>{const top=aggregateWorks(rows,'themes').ranking[0];return `<tr><th scope="row">${esc(track.label)}</th><td>${rows.length}</td><td>${esc(top.label)}<small>${top.count}/${rows.length} · ${share(top.count,rows.length)}</small></td></tr>`;}).join('')}</tbody></table></div>`:'';
  return `<aside class="ed-overview ed-institution-profile" aria-label="${esc(institution)} i urvalet"><p><strong>${esc(institution)}</strong> bidrar med ${subset.length}/${works.length} arbeten i urvalet.</p><p>Vanligaste temat är ${esc(theme.label)}, ${theme.count}/${subset.length} (${share(theme.count,subset.length)}). ${collection?`Vanligaste insamlingskoden är ${esc(collection.label)}, ${collection.count}/${subset.length} (${share(collection.count,subset.length)}).`:''}</p>${linesTable}<p class="nr-fine"><a href="${esc(analysisLink(discipline,'topics','',year,'','',group.track_ids))}">Granska ${esc(institution)} i analysen</a></p></aside>`;
 }).join('')+'</details>';
}
function renderCohort(discipline){
 const c=describeInsight(data.records,data.tracks,discipline,year,options()),periodLabel=year==='all'?(balance==='common'?period.replace('-','–'):'2024–2026'):year;
 if(!c.total)return `<section class="ed-cohort ed-empty"><p class="eyebrow">${esc(labels[discipline])} / ${periodLabel}</p><h2>Underlag saknas för detta val.</h2><p>Inga arbeten ingår efter dina avgränsningar. Vid valet samma linjer krävs underlag varje år i perioden. Saknat underlag är inte ett belägg för att inga arbeten har producerats.</p>${link(discipline,'themes','','Granska urval och täckning')}</section>`;
 const theme=c.themes.ranking[0],collection=aggregateWorks(c.works,'collection'),leading=collection.ranking.find(r=>r.label!==MISSING),annual=[2024,2025,2026].map(y=>({year:y,works:insightScope(data.records,data.tracks,discipline,String(y),options())})),rare=rareSpotlights(editorial,c.works);
 return `<section class="ed-cohort" data-insight-cohort="${discipline}"><header class="ed-cohort-heading"><div><p class="eyebrow">${periodLabel} / ${esc(labels[discipline])}</p><h2>${esc(labels[discipline])}</h2></div><p class="ed-cohort-n"><strong>${c.total}</strong> arbeten · ${c.universities} lärosäten</p></header>
 <div class="ed-overview"><p><strong>${esc(theme.label)}</strong> finns i ${theme.count}/${c.total} arbeten (${share(theme.count,c.total)}). ${leading?`Vanligaste uttryckliga insamlingskod: <strong>${esc(leading.label)}</strong>, ${leading.count}/${c.total} (${share(leading.count,c.total)}).`:''}</p><p class="nr-fine">En överblick över detta urval. Vid delad förstaplats visas den alfabetiskt första koden. Frågorna nedan fördjupar vad kategorierna kan betyda.</p></div>
 ${institutionProfiles(c.works,discipline)}
 ${cohortRelationships(c,discipline)}
 <section class="ed-question-section" aria-label="Frågestyrda artiklar">${editorial.articles.map((article,i)=>articleBlock(article,c,discipline,i)).join('')}</section>
 <section class="ed-annual"><h3>Årgångarna bakom läsningen</h3><p class="nr-fine">${balance==='common'?'Samma linjer krävs varje år i den valda perioden. År utanför perioden visas inte som en saknad leverans.':'Årgångarna kan ha olika linjesammansättning. Välj ”Samma linjer varje år” ovan för en jämförelse med oförändrade linjer.'}</p><div class="ed-year-grid">${annual.map(y=>{const outside=balance==='common'&&!periodYears(period).includes(y.year),n=y.works.length,themes=aggregateWorks(y.works,'themes').ranking;return `<article class="ed-year ${String(y.year)===year?'is-selected':''}"><p class="eyebrow">${y.year}${y.year===2026?' · pågående':''}</p><h4>${outside?'Utanför vald period':n?n+' arbeten':'Underlag saknas'}</h4>${n?`<p>${esc(themes[0].label)}: ${themes[0].count}/${n} (${share(themes[0].count,n)}).</p>${link(discipline,'themes',themes[0].label,'Granska årgången',String(y.year))}`:outside?'<p>Periodavgränsningen utesluter detta år.</p>':'<p>Inga texter ingår efter aktuella avgränsningar. Detta betyder inte noll publicerade arbeten.</p>'}</article>`;}).join('')}</div></section>
 <section class="ed-rare"><p class="eyebrow">Även små frågor bär kunskap</p><h3>Smala ämnesingångar</h3><p class="nr-fine">Nischerna är valda redaktionellt. Träffantalet gäller de synliga titelorden i ditt urval och mäter inte ett ämnes sällsynthet i all forskning.</p><div class="ed-rare-grid">${rare.map(s=>{const r=data.records.find(r=>r.id===s.record_id);return `<article><h4 lang="${esc(r.language)}">${esc(s.original_title)}</h4>${s.original_title!==s.title_sv?`<p class="ed-translation">Svensk titel · AI-översättning: ${esc(s.title_sv)}</p>`:''}<p class="nr-fine">${s.year} · ${esc(r.authors)}</p><p>${esc(s.analysis_sv)}</p><p class="nr-rare-count"><strong>${s.count}/${s.total}</strong> titlar träffar ${esc(s.title_search_terms.join(' / '))}.</p><p class="nr-fine">${esc(s.rarity_basis_sv)}</p><a href="${esc(analysisLink(discipline,'themes','',String(r.year),r.id))}">Granska arbetets metodbelägg →</a><a class="ed-correction-link" href="${esc(correctionUrl(r))}" target="_blank" rel="noopener">Föreslå en rättelse ↗</a></article>`;}).join('')||'<p>Inget av de valda nischexemplen ingår i detta urval. Frånvaron fylls inte med andra års arbeten.</p>'}</div></section>
 <details class="ed-more"><summary>Metodlager och arbetsformer i urvalet</summary>${Object.entries(METHOD_FIELDS).map(([field,label])=>{const a=aggregateWorks(c.works,field),top=a.ranking.filter(r=>r.label!==MISSING).slice(0,3),missing=a.ranking.find(r=>r.label===MISSING)?.count||0;return `<h4>${esc(label)}</h4><p>${top.map(r=>`${esc(r.label)}: ${r.count}/${c.total} (${share(r.count,c.total)})`).join(' · ')||'Inga uttryckliga koder.'}</p><p class="nr-fine">${missing}/${c.total} saknar uppgift i detta lager.</p>`;}).join('')}<p class="nr-fine">${esc(layerNote)}</p><p>Par-/grupparbeten: ${c.designs.coauthored}/${c.designs.known_authors} med känd författaruppgift. Individuellt belagda poäng för enbart arbetet: ${c.designs.known_credits}/${c.total}.</p></details></section>`;
}
function render(){
 if(balance==='common'&&year!=='all'&&!periodYears(period).includes(Number(year)))period=year==='2024'?'2024-2025':'2025-2026';
 $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));$('#ed-year').value=year;$('#ed-balance').value=balance;$('#ed-period').value=period;$('#ed-period').disabled=balance!=='common';
 const subjects=view==='separate'?['bild','slojd']:[view];$('#ed-cohorts').classList.toggle('ed-separate',view==='separate');$('#ed-cohorts').classList.toggle('ed-only-one',view==='separate'&&subjects.filter(d=>insightScope(data.records,data.tracks,d,year,options()).length>0).length<2);$('#ed-cohorts').innerHTML=subjects.map(renderCohort).join('');
 const discipline=view==='separate'?'all':view,c=describeInsight(data.records,data.tracks,discipline,year,options()),ids=commonTracks(data.records,data.tracks,{...options(),discipline,period});
 $('#ed-selection').textContent=`${year==='all'?(balance==='common'?period.replace('-','–'):'2024–2026'):year} · ${view==='separate'?'Bild och slöjd var för sig':labels[view]} · ${c.total} unika arbeten${balance==='common'?' · samma linjer':''}`;
 $('#ed-period-note').textContent=(balance==='common'?`${ids.length} linjer har underlag varje år i ${period.replace('-','–')}. `:'')+(year==='2026'||balance==='common'&&period.includes('2026')?'2026 är pågående. Leveransen för 2026 omfattar slöjdarbeten från fyra finländska lärosäten och HDK-Valand. Bildarbeten samt leveranser från Konstfack och Umeå saknas för detta år.':'Texterna tolkar den levererade samlingen. Andelar har synliga nämnare, teman överlappar och skillnader visar inte kvalitet eller orsakssamband.');
 const picker=renderGroupPicker($('#ed-groups'),data.tracks,{...options(),discipline},ids=>{trackIds=ids;render();});
 $('#ed-picker-count').textContent=picker.selected+' av '+picker.total+' synliga grupper valda.';$('#ed-grouping').value=groupBy;
 const explorerUrl=new URL(analysisLink(discipline,'topics',''),location.href);explorerUrl.searchParams.set('view','relations');$$('a[data-explorer-nav],a[href="./"]').forEach(link=>{link.dataset.explorerNav='true';link.href=explorerUrl.href;});
 $('#ed-sticky-selection').textContent=$('#ed-selection').textContent;
 const url=new URL(location.href);url.search=new URLSearchParams({view,year,balance,period,groupBy,...scope}).toString();if(trackIds!==null)url.searchParams.set('trackIds',trackIds.join(','));history.replaceState(null,'',url);
}
try{
 const responses=await Promise.all([fetch('data/newsroom.json?v=20261210-explore2'),fetch('data/editorial.json?v=20261210')]);for(const r of responses)if(!r.ok)throw Error('HTTP '+r.status);[data,editorial]=await Promise.all(responses.map(r=>r.json()));
 for(const key of ['country','degree','credits']){const select=$('#ed-'+key);if(![...select.options].some(option=>option.value===scope[key]))scope[key]='all';select.value=scope[key];select.addEventListener('change',()=>{scope[key]=select.value;render();});}
 $('#ed-extra-scope').open=Object.values(scope).some(value=>value!=='all');
 trackIds=restoreSelection(data.tracks,{...options(),university:params.get('university')||'all',track:params.get('track')||'all',groups:params.has('groups')?params.get('groups').split(','):null});
 $('#ed-grouping').addEventListener('change',()=>{groupBy=$('#ed-grouping').value;render();});
 $('#ed-all-groups').addEventListener('click',()=>{trackIds=null;render();});$('#ed-none-groups').addEventListener('click',()=>{trackIds=[];render();});
 $('#ed-updated').textContent='Kontrollerat '+data.metadata.checked_sv;$$('[data-view]').forEach(b=>b.addEventListener('click',()=>{view=b.dataset.view;render();}));for(const [id,key] of [['ed-year','year'],['ed-balance','balance'],['ed-period','period']])$('#'+id).addEventListener('change',()=>{if(key==='year')year=$('#'+id).value;if(key==='balance'){balance=$('#'+id).value;year='all';}if(key==='period'){period=$('#'+id).value;year='all';}render();});render();
}catch(error){$('#ed-cohorts').innerHTML='<p class="error-state">Insikterna kunde inte laddas. Försök ladda om sidan.</p>';console.error(error);}

function cohortRelationships(cohort,discipline){
 const reading=relationshipSummary(cohort.works,data.tracks,{...options(),discipline},'topics','collection');
 const top=aggregateWorks(cohort.works,'topics').ranking[0];
 const combination=reading.combination;
 const relationUrl=new URL(analysisLink(discipline,'topics',combination?.topic||''),location.href);relationUrl.searchParams.set('view','relations');
 const difference=reading.different;
 const observations=difference?.observations.filter(group=>group.total>=5).sort((a,b)=>a.percent-b.percent)||[];
 const low=observations[0],high=observations.at(-1);
 const differenceText=difference&&low&&high?`<p><strong>${esc(difference.label)}</strong>: ${esc(low.label)} ${low.count}/${low.total} (${share(low.count,low.total)}), ${esc(high.label)} ${high.count}/${high.total} (${share(high.count,high.total)}).</p><p class="nr-fine">Skillnaden beskriver valda grupper med minst fem arbeten i beräkningen. <a href="${esc(analysisLink(discipline,'collection',difference.label))}">Jämför arbetssättet mellan alla valda grupper</a></p>`:'';

 return `<section class="ed-current-relationships"><h3>Ämnen och arbetssätt i ditt urval</h3>${top?`<p><strong>${esc(top.label)}</strong> återfinns i ${top.count}/${cohort.total} arbeten (${share(top.count,cohort.total)}).</p>`:''}${combination?`<p>${esc(combination.category)} används i ${combination.count}/${combination.topicCount} arbeten med ämnet ${esc(combination.topic)}.</p>`:''}${differenceText}<p class="nr-fine">Preciserade ämnen är analytiska koder från titlar och befintliga referat. Flera koder kan förekomma i samma arbete.</p><div class="ed-source-grid">${reading.examples.map(record=>`<article class="ed-source-card"><p class="eyebrow">${record.year} · ${esc(record.track_ids.map(id=>data.tracks.find(track=>track.id===id).short_label).join(' / '))}</p><h4>${esc(record.original_title)}</h4><p>${esc(record.topic_sv)}</p><p class="nr-fine">${esc(valuesFor(record,'collection').join(' · '))}</p><a href="${esc(analysisLink(discipline,'topics','',String(record.year),record.id))}">Läs arbetets analysreferat och metodbelägg</a></article>`).join('')}</div><a href="${esc(relationUrl.href)}">Öppna samma urval i jämförelsen</a></section>`;
}

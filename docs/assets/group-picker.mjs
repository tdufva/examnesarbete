import {groupsFor,matchingTracks} from './newsroom-math.mjs?v=20261210-explore2';
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));

export function restoreSelection(tracks,filters){
 let ids=filters.trackIds;
 const legacy=matchingTracks(tracks,{...filters,trackIds:null});
 if(filters.groups!==null&&filters.groups!==undefined){
  const groups=groupsFor(tracks,{...filters,trackIds:null}).filter(group=>filters.groups.includes(group.id));
  const legacyIds=new Set(groups.flatMap(group=>group.track_ids));
  ids=ids==null?[...legacyIds]:ids.filter(id=>legacyIds.has(id));
 }else if((filters.university&&filters.university!=='all')||(filters.track&&filters.track!=='all')){
  const allowed=new Set(legacy.map(track=>track.id));
  ids=ids==null?[...allowed]:ids.filter(id=>allowed.has(id));
 }
 const valid=new Set(tracks.map(track=>track.id));
 return ids==null?null:ids.filter(id=>valid.has(id));
}

export function renderGroupPicker(container,tracks,filters,onChange,color=()=> '#2448c6'){
 const groups=groupsFor(tracks,{...filters,trackIds:null,university:'all',track:'all',groups:null});
 const selected=new Set(filters.trackIds??tracks.map(track=>track.id));
 container.innerHTML=groups.map(group=>{
  const count=group.track_ids.filter(id=>selected.has(id)).length;
  return `<div class="nr-picker-item" style="--group-color:${color(group)}"><label><input type="checkbox" data-group="${esc(group.id)}" ${count===group.track_ids.length?'checked':''} aria-checked="${count>0&&count<group.track_ids.length?'mixed':count===group.track_ids.length?'true':'false'}"><span>${esc(group.label)}${count>0&&count<group.track_ids.length?`<small>${count}/${group.track_ids.length} linjer valda</small>`:''}</span></label><button type="button" class="nr-only-group" data-only-group="${esc(group.id)}" aria-label="Visa bara ${esc(group.label)}">Visa enbart</button></div>`;
 }).join('');
 groups.forEach(group=>{
  const input=container.querySelector(`[data-group="${group.id}"]`);
  const count=group.track_ids.filter(id=>selected.has(id)).length;
  input.indeterminate=count>0&&count<group.track_ids.length;
  input.addEventListener('change',()=>{
   const next=new Set(filters.trackIds??tracks.map(track=>track.id));
   group.track_ids.forEach(id=>input.checked?next.add(id):next.delete(id));
   onChange([...next]);
   container.querySelector(`[data-group="${group.id}"]`)?.focus();
  });
  container.querySelector(`[data-only-group="${group.id}"]`).addEventListener('click',()=>onChange([...group.track_ids]));
 });
 return {total:groups.length,selected:groups.filter(group=>group.track_ids.some(id=>selected.has(id))).length};
}

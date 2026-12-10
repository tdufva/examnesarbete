import {aggregateWorks,themeMethodMatrix,valuesFor,sharedAndDifferent} from './newsroom-math.mjs?v=20261210-explore2';
import {MISSING} from './method-layers.mjs?v=20261210';

export function relationshipSummary(records,tracks,filters,topicField='topics',methodField='collection'){
 const matrix=themeMethodMatrix(records,methodField,'theme',0,topicField);
 const combinations=matrix.rows.filter(row=>row.label!=='Ämnesprecisering saknas').flatMap(row=>row.cells.filter(cell=>cell.count&&cell.category!==MISSING).map(cell=>({...cell,topic:row.label,topicCount:row.count})));
 combinations.sort((a,b)=>b.count-a.count||a.topic.localeCompare(b.topic,'sv')||a.category.localeCompare(b.category,'sv'));
 const combination=combinations[0]||null;
 const reading=sharedAndDifferent(records,tracks,filters,topicField);
 const methods=sharedAndDifferent(records,tracks,filters,methodField);
 const examples=[];
 if(combination){
  const sameTopic=records.filter(record=>valuesFor(record,topicField).includes(combination.topic));
  const first=sameTopic.find(record=>valuesFor(record,methodField).includes(combination.category));
  if(first){
   examples.push(first);
   const documented=sameTopic.filter(record=>valuesFor(record,methodField).some(label=>label!==MISSING));
   const alternative=documented.find(record=>!valuesFor(record,methodField).includes(combination.category));
   const other=alternative||documented.find(record=>record.id!==first.id&&record.track_ids[0]!==first.track_ids[0])||documented.find(record=>record.id!==first.id);
   if(other)examples.push(other);
  }
 }
 return {combination,shared:reading.shared[0]||aggregateWorks(records,topicField).ranking[0]||null,different:methods.different?.label!==MISSING?methods.different:null,leadingMethod:aggregateWorks(records,methodField).ranking.find(row=>row.label!==MISSING)||null,examples};
}

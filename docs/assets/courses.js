const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const types = {kursplan:'Kursplan',kursbeskrivning:'Kursbeskrivning',handledning:'Anvisning',bedomningskriterier:'Bedömningskriterier',rutin:'Rutin'};
const statuses = {explicit:'Uttryckligt i källan',partial:'Delvis eller indirekt',not_stated:'Framgår inte här'};
const symbols = {explicit:'●',partial:'◐',not_stated:'—'};
const params = new URLSearchParams(location.search);
let data, documents, institutions, selected;
let kind = params.get('type') || 'all';
let search = params.get('search') || '';
let opened = params.get('doc') || '';
let dimension = params.get('dimension') || '';

function sourceLinks(sources) {
  return sources.map(source => {
    const doc = documents.find(doc => doc.id === source.document_id);
    return `<a href="?doc=${doc.id}#lasare" data-cp-doc="${doc.id}">${esc(doc.institution_sv)} · ${esc(doc.course_codes.join(' / ') || types[doc.document_type])} · ${esc(source.locator_sv)}</a>`;
  }).join('');
}

function evidenceBlock(doc, field) {
  const item = doc.dimensions[field];
  return `<section class="cp-evidence-item"><h3>${esc(data.dimensions[field])}</h3><p class="cp-small"><span class="cp-symbol ${item.status}">${symbols[item.status]}</span> ${statuses[item.status]}</p><p>${esc(item.summary_sv)}</p>${item.evidence.map(e => `<p class="cp-small"><strong>${esc(e.locator_sv)}</strong> · ${esc(e.paraphrase_sv)}</p>`).join('')}</section>`;
}

function filteredDocuments() {
  const query = search.toLocaleLowerCase('sv-SE');
  return documents.filter(doc => selected.has(doc.university) && (kind === 'all' || doc.document_type === kind) && [doc.title_sv, doc.institution_sv, doc.course_codes.join(' '), doc.version_sv].join(' ').toLocaleLowerCase('sv-SE').includes(query));
}

function syncUrl() {
  const url = new URL(location.href);
  url.search = '';
  if (selected.size !== institutions.size) url.searchParams.set('universities', [...selected].join(','));
  if (kind !== 'all') url.searchParams.set('type', kind);
  if (search) url.searchParams.set('search', search);
  if (opened) url.searchParams.set('doc', opened);
  if (dimension) url.searchParams.set('dimension', dimension);
  history.replaceState(null, '', url);
}

function renderReader(rows) {
  const doc = documents.find(doc => doc.id === opened);
  $('#lasare').hidden = !doc;
  if (!doc) return;
  $('#cp-reader-institution').textContent = doc.institution_sv;
  $('#cp-reader-title').textContent = doc.title_sv;
  $('#cp-reader-version').textContent = [doc.version_sv, doc.level_sv, doc.credits_sv].join(' · ');
  $('#cp-reader-scope').textContent = doc.scope_note_sv + (rows.some(row => row.id === doc.id) ? '' : ' Den öppna källan ligger utanför dokumentfiltren ovan.');
  $('#cp-evidence').innerHTML = dimension in data.dimensions ? evidenceBlock(doc, dimension) : `<p>${esc(doc.summary_sv)}</p><dl class="cp-document-facts"><div><dt>Poängens omfattning</dt><dd>${esc(doc.credits_scope_sv)}</dd></div><div><dt>Betygsskala</dt><dd>${esc(doc.scale_sv)}</dd></div><div><dt>Examination</dt><dd>${esc(doc.examination_sv)}</dd></div></dl>`;
  $('#cp-all-evidence').innerHTML = Object.keys(data.dimensions).map(field => evidenceBlock(doc, field)).join('');
  $('#cp-source-open').href = doc.source_path;
  $('#cp-source-open').textContent = doc.format === 'pdf' ? 'Öppna original-PDF i eget fönster' : 'Öppna Wordfilens textversion i eget fönster';
  const locator = doc.dimensions[dimension]?.evidence[0]?.locator_sv || '';
  const page = doc.format === 'pdf' ? locator.match(/PDF-sid(?:a|or)\s+(\d+)/i)?.[1] : null;
  const sourceUrl = doc.source_path + (page ? '#page=' + page : '');
  if ($('#cp-source').getAttribute('src') !== sourceUrl) $('#cp-source').src = sourceUrl;
  $('#cp-source').title = doc.title_sv + ' · levererat kursdokument';
  $('#cp-official').hidden = !doc.official_url;
  if (doc.official_url) $('#cp-official').href = doc.official_url;
}

function render() {
  const rows = filteredDocuments();
  document.querySelectorAll('[data-cp-university]').forEach(input => { input.checked = selected.has(input.dataset.cpUniversity); });
  const institutionCount = new Set(rows.map(doc => doc.university)).size;
  $('#cp-selection').textContent = `${rows.length} dokument · ${institutionCount} ${institutionCount===1?'lärosäte':'lärosäten'} · varje källa och version redovisas separat`;
  $('#cp-matrix').innerHTML = rows.length ? `<table class="cp-matrix"><thead><tr><th scope="col">Källa och version</th>${Object.values(data.dimensions).map(label => `<th scope="col">${esc(label)}</th>`).join('')}</tr></thead><tbody>${rows.map(doc => `<tr><th scope="row"><a href="?doc=${doc.id}#lasare" data-cp-doc="${doc.id}">${esc(doc.institution_sv)}<small>${esc(doc.course_codes.join(' / ') || doc.title_sv)}</small></a><small>${esc(doc.version_sv)}</small></th>${Object.keys(data.dimensions).map(field => { const item=doc.dimensions[field]; return `<td><a class="cp-cell ${item.status}" href="?doc=${doc.id}&dimension=${field}#lasare" data-cp-doc="${doc.id}" data-cp-dimension="${field}" aria-label="${esc(doc.title_sv)}. ${esc(data.dimensions[field])}. ${statuses[item.status]}"><span aria-hidden="true">${symbols[item.status]}</span></a></td>`; }).join('')}</tr>`).join('')}</tbody></table>` : '<p>Inga dokument matchar dina val. Välj ett lärosäte eller ändra sökningen.</p>';
  $('#cp-library').innerHTML = rows.map(doc => `<article class="cp-document"><p class="eyebrow">${esc(doc.institution_sv)}</p><h3>${esc(doc.title_sv)}</h3><p class="cp-small">${esc(types[doc.document_type])} · ${esc(doc.course_codes.join(' / '))} · ${esc(doc.credits_sv)}</p><p>${esc(doc.summary_sv)}</p><p class="cp-small">${esc(doc.version_sv)}</p><p class="cp-small">${esc(doc.scope_note_sv)}</p><a href="?doc=${doc.id}#lasare" data-cp-doc="${doc.id}">Läs dokumentet och källbeläggen</a></article>`).join('');
  renderReader(rows);
  syncUrl();
}

try {
  const response = await fetch('data/courses.json?v=20261210');
  if (!response.ok) throw Error('HTTP ' + response.status);
  data = await response.json();
  documents = data.documents;
  institutions = new Map(documents.map(doc => [doc.university, doc.institution_sv]));
  selected = params.has('universities') ? new Set(params.get('universities').split(',').filter(id => institutions.has(id))) : new Set(institutions.keys());
  if (!(kind in types)) kind = 'all';
  if (!(dimension in data.dimensions)) dimension = '';
  $('#cp-status').textContent = `${data.metadata.document_count} dokument · ${data.metadata.institution_count} lärosäten · läst ${data.metadata.checked_sv}`;
  $('#cp-method').textContent = data.metadata.coding_sv;
  $('#cp-universities').innerHTML = [...institutions].map(([id,label]) => `<label><input type="checkbox" data-cp-university="${id}" checked><span>${esc(label)}</span></label>`).join('');
  $('#cp-type').innerHTML += [...new Set(documents.map(doc => doc.document_type))].map(type => `<option value="${type}">${types[type]}</option>`).join('');
  $('#cp-type').value = kind;
  $('#cp-search').value = search;
  $('#cp-findings').innerHTML = data.findings.map(item => `<article><h3>${esc(item.title_sv)}</h3><p>${esc(item.text_sv)}</p><div class="cp-source-links">${sourceLinks(item.sources)}</div></article>`).join('');
  $('#cp-recommendations').innerHTML = data.recommendations.map(item => `<article><h3>${esc(item.title_sv)}</h3><p>${esc(item.text_sv)}</p><div class="cp-source-links">${sourceLinks(item.sources)}</div></article>`).join('');
  $('#cp-filters').addEventListener('submit', event => event.preventDefault());
  $('#cp-universities').addEventListener('change', event => {
    const input = event.target;
    if (!input.dataset.cpUniversity) return;
    if (input.checked) selected.add(input.dataset.cpUniversity); else selected.delete(input.dataset.cpUniversity);
    render();
  });
  $('#cp-all').addEventListener('click', () => { selected = new Set(institutions.keys()); render(); });
  $('#cp-none').addEventListener('click', () => { selected.clear(); render(); });
  $('#cp-type').addEventListener('change', () => { kind = $('#cp-type').value; render(); });
  $('#cp-search').addEventListener('input', () => { search = $('#cp-search').value; render(); });
  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-cp-doc]');
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    opened = link.dataset.cpDoc;
    dimension = link.dataset.cpDimension || '';
    renderReader(filteredDocuments());
    location.hash = 'lasare';
    syncUrl();
    $('#lasare').scrollIntoView({behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  });
  render();
} catch (error) {
  $('#cp-status').textContent = 'Kursdokumenten kunde inte laddas. Försök ladda om sidan.';
  console.error(error);
}

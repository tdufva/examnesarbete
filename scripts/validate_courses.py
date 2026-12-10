"""Validate evidence, source identity and the boundary around published course PDFs."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT / 'docs/data/courses.json').read_text())
manifest = json.loads((ROOT / 'data/course_source_manifest.json').read_text())
documents = {d['id']: d for d in data['documents']}
sources = {s['id']: s for s in manifest}
assert len(documents) == len(sources) == data['metadata']['document_count'] == 19
assert len({d['university'] for d in documents.values()}) == 6
assert documents.keys() == sources.keys()
assert len(data['dimensions']) == 9
assert sum(d['format'] == 'pdf' for d in documents.values()) == 12
assert sum(d['format'] == 'docx' for d in documents.values()) == 7

for identifier, document in documents.items():
    assert re.fullmatch('[0-9a-f]{64}', identifier)
    source = sources[identifier]
    path = ROOT / 'docs' / document['source_path']
    assert document['source_path'] == source['source_path']
    assert path.parent == ROOT / 'docs/kursdokument' and path.is_file()
    assert hashlib.sha256(path.read_bytes()).hexdigest() == source['published_sha256']
    if document['format'] == 'pdf':
        assert path.suffix == '.pdf' and source['published_sha256'] == identifier
    else:
        assert path.suffix == '.html'
        text = path.read_text()
        assert '<script' not in text and 'Textversion av den levererade Wordfilen' in text
    assert document['title_sv'] and document['scope_note_sv'] and document['version_sv']
    assert document['official_url'] is None or document['official_url'].startswith('https://')
    assert set(document['dimensions']) == set(data['dimensions'])
    for dimension in document['dimensions'].values():
        assert dimension['status'] in ['explicit', 'partial', 'not_stated']
        assert dimension['summary_sv']
        if dimension['status'] != 'not_stated':
            assert dimension['evidence'], document['title_sv']
        for evidence in dimension['evidence']:
            assert evidence['locator_sv'] and evidence['paraphrase_sv']
            if document['format'] == 'pdf':
                pages = [int(p) for p in re.findall(r'\d+', evidence['locator_sv'])]
                assert pages and all(1 <= p <= source['pdf_page_count'] for p in pages), evidence

for item in data['findings'] + data['recommendations']:
    assert item['title_sv'] and item['text_sv'] and item['sources']
    for source in item['sources']:
        assert source['document_id'] in documents and source['locator_sv']

allowed_pdfs = {ROOT / 'docs' / d['source_path'] for d in documents.values() if d['format'] == 'pdf'}
assert set((ROOT / 'docs').rglob('*.pdf')) == allowed_pdfs
for name in ['docs/data/courses.json', 'data/course_synthesis.json', 'data/course_source_manifest.json']:
    text = (ROOT / name).read_text()
    assert not any(word in text for word in ['/Users/', '/private/', 'private_path', 'mailto:'])
    assert not re.search(r'[\w.+-]+@[\w.-]+\.[a-z]{2,}', text)
print('Course comparison validated: 19 sources, 6 institutions, 171 dimensions; source hashes and PDF boundaries checked.')

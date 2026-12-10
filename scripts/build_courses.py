"""Build the supplied curriculum comparison and its readable source documents."""
import argparse
import html
import json
import shutil
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PRIVATE = ROOT / 'data/newsroom_private/curricula'
PUBLIC = ROOT / 'docs/kursdokument'
NAMESPACE = {'w': 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
DIMENSIONS = {
    'question': 'Fråga och kunskapsbidrag',
    'theory_method': 'Teori och metod',
    'empirical_material': 'Material och undersökning',
    'artistic_practice': 'Konstnärligt eller gestaltande arbete',
    'didactics': 'Didaktik och yrkesrelevans',
    'ethics': 'Etik och ansvar',
    'communication': 'Framställning och kommunikation',
    'process': 'Process och självständighet',
    'examination': 'Examination och bedömning',
}


def read(path):
    return json.loads(path.read_text())


def paragraph_text(element):
    pieces = []
    for node in element.iter():
        tag = node.tag.rsplit('}', 1)[-1]
        if tag == 't':
            pieces.append(node.text or '')
        elif tag in ['br', 'cr']:
            pieces.append('\n')
        elif tag == 'tab':
            pieces.append(' ')
    return ''.join(pieces)


def word_html(path, document):
    with zipfile.ZipFile(path) as archive:
        body = ET.fromstring(archive.read('word/document.xml')).find('w:body', NAMESPACE)
    blocks = []
    for element in body:
        if element.tag.endswith('}p'):
            text = paragraph_text(element).strip()
            if text:
                blocks.append('<p>' + html.escape(text).replace('\n', '<br>') + '</p>')
        elif element.tag.endswith('}tbl'):
            rows = []
            for row in element.findall('w:tr', NAMESPACE):
                cells = []
                for cell in row.findall('w:tc', NAMESPACE):
                    paragraphs = [html.escape(paragraph_text(p)) for p in cell.findall('w:p', NAMESPACE)]
                    cells.append('<td>' + '<br>'.join(paragraphs) + '</td>')
                rows.append('<tr>' + ''.join(cells) + '</tr>')
            blocks.append('<div class="cp-source-table"><table>' + ''.join(rows) + '</table></div>')
    title = html.escape(document['title_sv'])
    return ('<!doctype html><html lang="sv"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            '<title>' + title + '</title><link rel="stylesheet" href="../assets/courses.css?v=20261210">'
            '</head><body class="cp-source-body"><main><h1>' + title + '</h1>'
            '<p class="cp-source-notice">Textversion av den levererade Wordfilen. '
            'Text och tabeller följer dokumentordningen. Sidindelning och layout kan skilja sig från originalet.</p>'
            + ''.join(blocks) + '</main></body></html>\n')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--refresh-sources', action='store_true')
    args = parser.parse_args()
    documents = []
    for path in sorted((ROOT / 'data').glob('course_documents_*.json')):
        documents.extend(read(path))
    assert len(documents) == 19, 'All 19 supplied documents must be analysed before publication.'
    assert len({d['id'] for d in documents}) == len(documents)
    PUBLIC.mkdir(exist_ok=True)
    inventory = {d['id']: d for d in read(PRIVATE / 'inventory.json')} if args.refresh_sources else {}
    source_manifest = []
    for document in documents:
        extension = 'pdf' if document['format'] == 'pdf' else 'html'
        document['source_path'] = 'kursdokument/' + document['id'][:16] + '.' + extension
        target = ROOT / 'docs' / document['source_path']
        if args.refresh_sources:
            source = Path(inventory[document['id']]['private_path'])
            if extension == 'pdf':
                from pypdf import PdfReader
                shutil.copyfile(source, target)
            else:
                target.write_text(word_html(source, document))
        assert target.exists(), f'Missing readable source {target.name}'
        if args.refresh_sources:
            import hashlib
            source_manifest.append({'id':document['id'], 'source_path':document['source_path'], 'format':document['format'], 'pdf_page_count':len(PdfReader(target).pages) if extension=='pdf' else None, 'published_sha256':hashlib.sha256(target.read_bytes()).hexdigest()})
    if args.refresh_sources:
        (ROOT / 'data/course_source_manifest.json').write_text(json.dumps(source_manifest, ensure_ascii=False, indent=2) + '\n')
    documents.sort(key=lambda d: (d['institution_sv'], d['title_sv'], d['version_sv']))
    result = {
        'metadata': {
            'checked': '2026-12-10',
            'checked_sv': '10 december 2026',
            'document_count': len(documents),
            'institution_count': len({d['university'] for d in documents}),
            'scope_sv': 'De 19 levererade kursplanerna, kursbeskrivningarna och anvisningarna. Dokumenttyp och version följer varje läsning.',
            'coding_sv': 'AI-assisterade parafraser med källställen. Status avser formuleringarna i dokumentet. Ingen oberoende dubbelgranskning har gjorts.',
        },
        'dimensions': DIMENSIONS,
        **read(ROOT / 'data/course_synthesis.json'),
        'documents': documents,
    }
    (ROOT / 'docs/data/courses.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')
    print('Courses:', len(documents), 'documents;', result['metadata']['institution_count'], 'institutions')


if __name__ == '__main__':
    main()

"""Verify the Chromium install tree that Actions packages at the archive root."""
import json
import sys
from html.parser import HTMLParser
from pathlib import Path


class PageScripts(HTMLParser):
    def __init__(self):
        super().__init__()
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        src = dict(attrs).get('src')
        if tag == 'script' and src:
            self.scripts.append(src)


def check(root):
    manifest = json.loads((root / 'manifest.json').read_text())
    assert manifest['manifest_version'] == 3
    targets = {manifest['background']['service_worker'], manifest['options_ui']['page']}
    targets.update(manifest['icons'].values())
    for key, field in [('action', 'default_popup'), ('side_panel', 'default_path')]:
        if value := manifest.get(key, {}).get(field):
            targets.add(value)
    for group in manifest['content_scripts']:
        targets.update(group.get('js', []) + group.get('css', []))
    for group in manifest['web_accessible_resources']:
        targets.update(group['resources'])
    for target in sorted(targets):
        assert any(path.is_file() for path in root.glob(target.lstrip('/'))), target
    for page in root.glob('*.html'):
        parser = PageScripts()
        parser.feed(page.read_text())
        for src in parser.scripts:
            assert (root / src.lstrip('/')).is_file(), (page.name, src)
    assert len(list((root / 'jp-dict').glob('*.gz'))) == 12
    print(f"PASS Chromium MV3, {len(targets)} manifest resource references, HTML scripts and 12 offline dictionary files")


if __name__ == '__main__':
    check(Path(sys.argv[1]))

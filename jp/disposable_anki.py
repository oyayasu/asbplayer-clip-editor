"""Run desktop Anki and AnkiConnect on a new, disposable, unsynced profile."""
import os
import sys
import tempfile
import uuid
from pathlib import Path

os.environ['ANKI_SINGLE_INSTANCE_KEY']='asb-test-'+uuid.uuid4().hex
sys.path.insert(0,str(Path(sys.argv[1]).resolve()))
import anki.lang
import aqt
from aqt.profiles import ProfileManager
from aqt.qt import QTimer

anki.lang.set_lang('en')
base=Path(tempfile.mkdtemp(prefix='asb-study-'))
pm=ProfileManager(base)
pm.setupMeta()
pm.profiles()
pm.load(pm.profiles()[0])
pm.meta.update(firstRun=False,defaultLang='en')
pm.set_update_check(False)
pm.set_check_for_addon_updates(False)
pm.profile.update(autoSync=False,numBackups=0)
pm.save()
pm.db.close()
app=aqt._run(['anki','-b',str(base),'-p','User 1','-l','en'],exec=False)
from plugin import AnkiConnect
owner=AnkiConnect()
owner.runtime.register_hooks()
def ready():
    if not aqt.mw or not aqt.mw.col:
        QTimer.singleShot(100,ready)
        return
    owner.startWebServer()
    if os.getenv('JP_QT_PROBE'):
        from desktop_playback import watch
        watch(os.environ['JP_QT_PROBE'])
    print('Disposable Anki profile open',flush=True)
QTimer.singleShot(100,ready)
app.exec()

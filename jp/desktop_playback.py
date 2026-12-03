"""Drive the real Qt reviewer in disposable_anki only. Never grade or modify a card."""
import json
from pathlib import Path


def watch(directory):
    import aqt
    from aqt.qt import QTimer
    from aqt.sound import av_player

    directory = Path(directory)
    directory.mkdir(exist_ok=True)
    request, result = directory/'request.json', directory/'result.json'
    def finish(value):
        tmp = result.with_suffix('.tmp')
        tmp.write_text(json.dumps(value))
        tmp.replace(result)

    def probe():
        if not request.exists():
            QTimer.singleShot(150, probe)
            return
        try:
            params = json.loads(request.read_text())
            request.unlink()
            mw = aqt.mw
            card = mw.col.get_card(params['card'])
            mw.col.decks.select(card.did)
            mw.moveToState('review')
            reviewer = mw.reviewer
            card.start_timer()
            reviewer.card = card
            reviewer._showQuestion()
            av_player.stop_and_clear_queue()
            script = """(()=>{const v=document.querySelector('#qa video');
              if(!v || !v.src.endsWith('/'+encodeURIComponent(FILENAME)))return null;
              if(!v.dataset.probed){v.dataset.probed='1';v.play().catch(e=>v.dataset.error=String(e));}
              return {width:v.videoWidth,height:v.videoHeight,time:v.currentTime,
                audioBytes:v.webkitAudioDecodedByteCount||0,error:v.dataset.error||v.error?.message||''};
            })()""".replace('FILENAME',json.dumps(params['filename']))
            def inspect(attempt=0):
                def read(value):
                    if value and (value['error'] or value['time']>.15 and value['width']):
                        finish(value)
                    elif attempt>=40:
                        finish({'error':'Qt reviewer did not play the exported video','observed':value})
                    else:
                        QTimer.singleShot(150,lambda:inspect(attempt+1))
                reviewer.web.evalWithCallback(script,read)
            inspect()
        except Exception as exc:
            finish({'error':str(exc)})
    QTimer.singleShot(150,probe)

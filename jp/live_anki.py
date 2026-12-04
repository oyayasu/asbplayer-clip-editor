"""Optional installed-extension export checks for an explicitly named empty Anki profile."""
import json
import os
import re
from urllib.request import ProxyHandler, build_opener
from playwright.sync_api import expect


def verify_export(frame, open_editor, message, data, profile):
    client = build_opener(ProxyHandler({}))

    def anki(action, **params):
        request = json.dumps(dict(action=action, version=6, params=params)).encode()
        with client.open('http://127.0.0.1:8765', request, timeout=10) as response:
            result = json.load(response)
        assert result['error'] is None, (action, result)
        return result['result']

    assert profile and anki('getActiveProfile') == profile
    assert not anki('findNotes', query=''), 'Use a new, empty disposable profile.'
    model = 'asbplayer Japanese Study v2'

    def export(editor):
        expect(editor.get_by_role('button', name='Open in Anki')).to_be_hidden()
        button = editor.get_by_role('button', name='Export', exact=True)
        button.click()
        expect(button).to_be_hidden(timeout=15000)
        ids = anki('findNotes', query=f'note:"{model}"')
        return anki('notesInfo', notes=ids)

    def reimport():
        editor = open_editor()
        raw = editor.get_by_label('Japanese JSON', exact=True)
        if not raw.is_visible():
            editor.locator('summary').filter(has_text='Review or correct JSON').click()
        raw.fill(json.dumps(data, ensure_ascii=False))
        editor.get_by_role('button', name='Apply JSON', exact=True).click()
        return editor

    # The editor applies the existing MP3 preference before preview and export.
    audio_url=frame.frame_locator('iframe[title="Japanese card preview"]').locator('audio').get_attribute('src')
    expected_audio=audio_url.split(',',1)[1]
    [note] = export(frame)
    cards = sorted(anki('cardsInfo', cards=note['cards']), key=lambda c:c['ord'])
    assert [(c['ord'], c['deckName']) for c in cards] == [(0,'Japanese::Comprehension'),(1,'Japanese::Production')]
    assert all(c['note']==note['noteId'] for c in cards)
    assert data['sentence'] in cards[0]['question'] and data['translation'] not in cards[0]['question']
    assert data['production']['cue'] in cards[1]['question'] and data['sentence'] not in cards[1]['question']
    assert data['production']['answer']['ja'] not in cards[1]['question']
    fields=note['fields']
    audio=re.search(r'\[sound:([^\]]+)\]',fields['Audio']['value']).group(1)
    video=re.search(r'src="([^"]+)"',fields['Image']['value']).group(1)
    for name,expected in [(audio,expected_audio),(video,''.join(message['message']['image']['base64'].split()))]:
        assert anki('retrieveMediaFile',filename=name)==expected, name
        assert name not in cards[1]['question']
    assert anki('answerCards',answers=[dict(cardId=cards[0]['cardId'],ease=3)]) == [True]
    reviewed=sorted(anki('cardsInfo',cards=note['cards']),key=lambda c:c['ord'])
    assert [c['reps'] for c in reviewed] == [cards[0]['reps']+1,cards[1]['reps']]
    [retry] = export(reimport())
    assert retry['noteId']==note['noteId'] and set(retry['cards'])==set(note['cards'])
    message['message']['subtitleFileName']='second-source.srt'
    legacy_image=message['message']['image']
    still='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j1l0AAAAASUVORK5CYII='
    message['message']['image']={'extension':'png','base64':still}
    editor=reimport()
    picture=editor.frame_locator('iframe[title="Japanese card preview"]')
    expect(picture.locator('img')).to_have_count(1)
    expect(picture.locator('audio')).to_have_count(1)
    editor.get_by_label('Include production card').uncheck()
    notes=export(editor)
    assert len(notes)==2
    [single]=[n for n in notes if n['noteId']!=note['noteId']]
    img=re.search(r'src="([^"]+)"',single['fields']['Image']['value']).group(1)
    assert anki('retrieveMediaFile',filename=img)==still and '[sound:' in single['fields']['Audio']['value']
    [only]=anki('cardsInfo',cards=single['cards'])
    assert (only['ord'],only['deckName'])==(0,'Japanese::Comprehension')
    # Use the same installed extension and profile. Keep original card IDs and schedules for readback.
    original=dict(message['message'])
    try:
        line='The plane will take off soon.'
        message['message'].update(text=line,word='take off',subtitleFileName='english-confirm.srt',
            subtitle={**original['subtitle'],'text':line},surroundingSubtitles=[{**original['subtitle'],'text':line}])
        english=open_editor()
        english.get_by_label('Study language').select_option('English')
        english.get_by_role('button',name='Manual',exact=True).click()
        meaning='Sair do solo e começar a voar.'
        entry={'term':'take off','meanings':[{'definition':meaning,'partOfSpeech':'phrasal verb','ipa':'/teɪk ɔf/'}]}
        english.get_by_label('Paste AI JSON').fill(json.dumps({'version':2,'sentence':line,'entries':[entry]}))
        english.get_by_role('button',name='Import JSON',exact=True).click()
        from next_browser import english_automatic,public_automatic
        if os.getenv('JP_PUBLIC_AI')=='true':public_automatic(english)
        automatic_meaning='Deixar o chão e começar a voar.'
        english_automatic(english,{'version':2,'sentence':line,'entries':[
            {**entry,'meanings':[{**entry['meanings'][0],'definition':automatic_meaning}]}]})
        english.get_by_role('button',name='Manual',exact=True).click()
        button=english.get_by_role('button',name='Export',exact=True)
        button.click()
        expect(button).to_be_hidden(timeout=15000)
        [english_id]=anki('findNotes',query='note:"asbplayer Fluency Clean Unlimited v2"')
        [english_note]=anki('notesInfo',notes=[english_id])
        assert '[sound:' in english_note['fields']['Audio']['value'] and '<img' in english_note['fields']['Image']['value']
        assert any(automatic_meaning in field['value'] for field in english_note['fields'].values())
        assert {card['deckName'] for card in anki('cardsInfo',cards=english_note['cards'])}=={'English - Real Audio'}
        assert [(c['cardId'],c['reps'],c['due']) for c in anki('cardsInfo',cards=[c['cardId'] for c in reviewed])]==[
            (c['cardId'],c['reps'],c['due']) for c in reviewed]
    finally:
        message['message'].update(original,image=legacy_image)
    print('PASS consecutive Japanese and English desktop exports, definition readback and existing review state.',flush=True)
    print('PASS live AnkiConnect: distinct decks, independent review counts, exact media bytes, same IDs on retry and comprehension alone.',flush=True)

def verify_aligned(frame,captured):
    client=build_opener(ProxyHandler({}))
    def anki(action,**params):
        with client.open('http://127.0.0.1:8765',json.dumps(dict(action=action,version=6,params=params)).encode()) as response:
            result=json.load(response)
        assert not result['error'],result
        return result['result']
    # Inspect the note created for the caller's fresh capture.
    prior=anki('findNotes',query='note:"asbplayer Japanese Study v2"')
    export=frame.get_by_role('button',name='Export',exact=True)
    export.click()
    expect(export).to_be_hidden(timeout=15000)
    after=anki('findNotes',query='note:"asbplayer Japanese Study v2"')
    [new_id]=set(after)-set(prior)
    [note]=anki('notesInfo',notes=[new_id])
    assert note['fields']['Original']['value']==captured
    assert 'incômodo' in note['fields']['Translation']['value']
    assert sorted(c['deckName'] for c in anki('cardsInfo',cards=note['cards']))==['Japanese::Comprehension','Japanese::Production']
    print('PASS aligned Automatic response exported to actual Anki with original full-width space.',flush=True)

def verify_scene(frame,expected_video,check_playback=True,english=False):
    client=build_opener(ProxyHandler({}))
    def anki(action,**params):
        with client.open('http://127.0.0.1:8765',json.dumps(dict(action=action,version=6,params=params)).encode()) as response:
            result=json.load(response)
        assert not result['error'],result
        return result['result']
    query='note:"asbplayer Fluency Clean Unlimited v2"' if english else 'note:"asbplayer Japanese Study v2"'
    prior=anki('findNotes',query=query)
    media_before=set(anki('getMediaFilesNames',pattern='*'))
    button=frame.get_by_role('button',name='Export',exact=True)
    button.click()
    expect(button).to_be_hidden(timeout=20000)
    [new_id]=set(anki('findNotes',query=query))-set(prior)
    [note]=anki('notesInfo',notes=[new_id])
    html=note['fields']['Image']['value']
    assert '<video controls' in html and 'autoplay' not in html and 'muted' not in html,html
    filename=re.search(r'src="([^"]+)"',html).group(1)
    assert anki('retrieveMediaFile',filename=filename)==expected_video
    assert note['fields']['Audio']['value']=='',note['fields']['Audio']
    assert not any('[sound:' in field['value'] for field in note['fields'].values())
    assert set(anki('getMediaFilesNames',pattern='*'))-media_before=={filename}
    if english:
        assert all(filename in c['question']+c['answer'] for c in anki('cardsInfo',cards=note['cards']))
        return
    comprehension,production=sorted(anki('cardsInfo',cards=note['cards']),key=lambda c:c['ord'])
    assert filename in comprehension['question'] and filename not in production['question']
    assert filename in production['answer']

    import os
    if check_playback and os.getenv('JP_QT_PROBE'):
        import time
        from pathlib import Path
        directory=Path(os.environ['JP_QT_PROBE'])
        request=directory/'request.tmp'
        request.write_text(json.dumps({'card':comprehension['cardId'],'filename':filename}))
        request.replace(directory/'request.json')
        result=directory/'result.json'
        for _ in range(100):
            if result.exists():break
            time.sleep(.2)
        observed=json.loads(result.read_text())
        assert not observed.get('error') and observed['width']>0 and observed['time']>.15,observed
        print('PASS desktop Anki Qt reviewer decoded and played the exported scene:',observed,flush=True)

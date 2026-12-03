"""Optional installed-extension export checks for an explicitly named empty Anki profile."""
import json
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
            editor.locator('summary').filter(has_text='Import or edit Japanese JSON').click()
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
    editor=reimport()
    editor.get_by_label('Include production card').uncheck()
    notes=export(editor)
    assert len(notes)==2
    [single]=[n for n in notes if n['noteId']!=note['noteId']]
    [only]=anki('cardsInfo',cards=single['cards'])
    assert (only['ord'],only['deckName'])==(0,'Japanese::Comprehension')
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

def verify_scene(frame,expected_video):
    client=build_opener(ProxyHandler({}))
    def anki(action,**params):
        with client.open('http://127.0.0.1:8765',json.dumps(dict(action=action,version=6,params=params)).encode()) as response:
            result=json.load(response)
        assert not result['error'],result
        return result['result']
    query='note:"asbplayer Japanese Study v2"'
    prior=anki('findNotes',query=query)
    button=frame.get_by_role('button',name='Export',exact=True)
    button.click()
    expect(button).to_be_hidden(timeout=20000)
    [new_id]=set(anki('findNotes',query=query))-set(prior)
    [note]=anki('notesInfo',notes=[new_id])
    html=note['fields']['Image']['value']
    assert '<video controls' in html and 'autoplay' not in html and 'muted' not in html,html
    filename=re.search(r'src="([^"]+)"',html).group(1)
    assert anki('retrieveMediaFile',filename=filename)==expected_video
    assert '[sound:' in note['fields']['Audio']['value']
    comprehension,production=sorted(anki('cardsInfo',cards=note['cards']),key=lambda c:c['ord'])
    assert filename in comprehension['question'] and filename not in production['question']
    assert filename in production['answer']

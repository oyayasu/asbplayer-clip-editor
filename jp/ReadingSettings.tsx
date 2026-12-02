import React,{useEffect,useState} from 'react';
import {Button,Stack,TextField,Typography} from '@mui/material';
import {Choice} from '@project/common/components/japanese/Controls';
import {preferences,type Preferences} from '@project/common/components/japanese/Readings';

export default function ReadingSettings(){
    const [pref,setPref]=useState<Preferences>(),[error,setError]=useState('');
    useEffect(()=>{
        const update=(change:Record<string,{newValue?:unknown}>)=>{
            if(change.japaneseStudy)setPref(preferences(change.japaneseStudy.newValue as Preferences));
        };
        browser.storage.local.onChanged.addListener(update);
        browser.storage.local.get('japaneseStudy').then(r=>setPref(preferences(r.japaneseStudy as Preferences))).catch(e=>setError(String(e)));
        return ()=>browser.storage.local.onChanged.removeListener(update);
    },[]);
    async function save(patch:Partial<Preferences>){
        try{
            const {japaneseStudy}=await browser.storage.local.get('japaneseStudy');
            const value=preferences({...japaneseStudy as Preferences,...patch});
            await browser.storage.local.set({japaneseStudy:value}); setPref(value); setError('');
        }catch(e){setError(String(e));}
    }
    return <Stack component="section" spacing={1} sx={{my:2}}>
        <Typography variant="subtitle1">Japanese furigana</Typography>
        {pref&&<Stack direction="row" useFlexGap flexWrap="wrap" gap={1}>
            <Choice label="Reading display" value={pref.mode} options={[[ 'off','Off'],['kanji','Kanji only'],['full','Full word']]} onChange={v=>save({mode:v as Preferences['mode']})}/>
            <TextField size="small" type="number" label="Reading size (%)" defaultValue={pref.size}
                slotProps={{htmlInput:{min:25,max:100}}} onBlur={e=>{const size=preferences({size:Number(e.target.value)}).size;e.target.value=String(size);void save({size});}}/>
            <TextField size="small" type="color" label="Reading color" value={pref.color||'#888888'} onChange={e=>save({color:e.target.value})}/>
            <Button onClick={()=>save({color:''})}>Use text color</Button>
        </Stack>}
        {error&&<Typography role="alert">{error}</Typography>}
    </Stack>;
}

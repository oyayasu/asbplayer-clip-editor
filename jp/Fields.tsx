import React from 'react';
import {Box,Button,Checkbox,FormControlLabel,Stack,TextField,Typography} from '@mui/material';
import {blank,type Shape} from './Contract';
import {Choice} from './Controls';
type Props={name:string;shape:Shape;value:any;change:(value:any)=>void};
export function Fields({name,shape,value,change}:Props){
    const title=name.replace(/([a-z])([A-Z])/g,'$1 $2');
    switch(shape.kind){
        case 'text':return <TextField label={title} size="small" multiline fullWidth value={value??''} onChange={e=>change(e.target.value)}/>;
        case 'choice':return <Choice label={title} value={value} options={shape.options.map(v=>[v,v])} onChange={change}/>;
        case 'flag':return <FormControlLabel label={title} control={<Checkbox checked={value} onChange={e=>change(e.target.checked)}/>}/>;
        case 'object':return <Stack spacing={1.5} sx={{my:1.5}}><Typography variant="subtitle2">{title}</Typography>{Object.entries(shape.fields).map(([k,s])=><Fields key={k} name={k} shape={s} value={value[k]} change={v=>change({...value,[k]:v})}/>)}</Stack>;
        case 'nullable':return value?<Fields name={name} shape={shape.item} value={value} change={change}/>:<Button onClick={()=>change(blank(shape.item))}>Create {title}</Button>;
        case 'list':return <Box component="details" sx={{py:.75}}><summary>{title} ({value.length})</summary>{value.map((v:any,i:number)=><Box key={i} sx={{borderLeft:1,borderColor:'divider',pl:1}}>
            <Fields name={name+' '+(i+1)} shape={shape.item} value={v} change={next=>change(value.map((old:any,j:number)=>i===j?next:old))}/>
            <Button size="small" onClick={()=>change(value.filter((_:any,j:number)=>i!==j))}>Remove {title} {i+1}</Button>
        </Box>)}<Button size="small" onClick={()=>change([...value,blank(shape.item)])}>Add {title}</Button></Box>;
    }
}

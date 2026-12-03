import React from 'react';
import {Box,Button,Checkbox,FormControlLabel,Stack,TextField,Typography} from '@mui/material';
import {blank,type Shape} from './Contract';
import {han} from './Readings';
import {Choice} from './Controls';
export const FieldReading=React.createContext<((text:string,reading?:string)=>string)|undefined>(undefined);
type Props={name:string;shape:Shape;value:any;reading?:string;change:(value:any)=>void};
function TextValue({title,value,reading,change}:{title:string;value:string;reading?:string;change:(v:string)=>void}){
    const format=React.useContext(FieldReading);
    const [editing,setEditing]=React.useState(false);
    const japanese=title!=='reading' && format && han.test(value);
    if(japanese && !editing)return <Button aria-label={'Edit '+title} sx={{display:'grid',justifyItems:'start',textTransform:'none',color:'text.primary'}}
        onClick={()=>setEditing(true)}><Typography variant="caption">{title}</Typography>
        <span dangerouslySetInnerHTML={{__html:format(value,reading)}}/></Button>;
    return <TextField label={title} size="small" multiline fullWidth value={value} autoFocus={editing}
        onFocus={()=>setEditing(true)} onBlur={()=>setEditing(false)} onChange={e=>change(e.target.value)}/>;
}
export function Fields({name,shape,value,reading,change}:Props){
    const title=name.replace(/([a-z])([A-Z])/g,'$1 $2');
    switch(shape.kind){
        case 'text':return <TextValue title={title} value={value??''} reading={reading} change={change}/>;
        case 'choice':return <Choice label={title} value={value} options={shape.options.map(v=>[v,v])} onChange={change}/>;
        case 'flag':return <FormControlLabel label={title} control={<Checkbox checked={value} onChange={e=>change(e.target.checked)}/>}/>;
        case 'object':return <Stack spacing={1.5} sx={{my:1.5}}><Typography variant="subtitle2">{title}</Typography>{Object.entries(shape.fields).map(([k,s])=><Fields key={k} name={k} shape={s} value={value[k]} reading={k==='ja'||k==='term'?value.reading:undefined}
            change={v=>change({...value,...((k==='ja'||k==='term')&&v!==value[k]&&'reading' in value?{reading:''}:{}),[k]:v})}/>)}</Stack>;
        case 'nullable':return value?<Fields name={name} shape={shape.item} value={value} change={change}/>:<Button onClick={()=>change(blank(shape.item))}>Create {title}</Button>;
        case 'list':return <Box component="details" sx={{py:.75}}><summary>{title} ({value.length})</summary>{value.map((v:any,i:number)=><Box key={i} sx={{borderLeft:1,borderColor:'divider',pl:1}}>
            <Fields name={name+' '+(i+1)} shape={shape.item} value={v} change={next=>change(value.map((old:any,j:number)=>i===j?next:old))}/>
            <Button size="small" onClick={()=>change(value.filter((_:any,j:number)=>i!==j))}>Remove {title} {i+1}</Button>
        </Box>)}<Button size="small" onClick={()=>change([...value,blank(shape.item)])}>Add {title}</Button></Box>;
    }
}

import React,{useId} from 'react';
import {TextField} from '@mui/material';

export function Choice({label,value,options,onChange,disabled=false}:{
    label:string;value:string;options:readonly (readonly [string,string])[];
    onChange:(value:string)=>void;disabled?:boolean;
}){
    const id=useId();
    return <TextField select id={id} label={label} size="small" disabled={disabled} value={value}
        sx={{minWidth:140,'& select':{colorScheme:theme=>theme.palette.mode},
            '& option':{backgroundColor:'background.paper',color:'text.primary'}}}
        slotProps={{select:{native:true}}} onChange={event=>onChange(event.target.value)}>
        {options.map(([key,title])=><option key={key} value={key}>{title}</option>)}
    </TextField>;
}

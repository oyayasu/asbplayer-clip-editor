import React from 'react';
import {blank,type Shape} from './Contract';
type Props={name:string;shape:Shape;value:any;change:(value:any)=>void};
export function Fields({name,shape,value,change}:Props){
    const title=name.replace(/([a-z])([A-Z])/g,'$1 $2');
    switch(shape.kind){
        case 'text':return <label className="jp-label">{title}<textarea rows={1} value={value??''} onChange={e=>change(e.target.value)}/></label>;
        case 'choice':return <label>{title} <select value={value} onChange={e=>change(e.target.value)}>{shape.options.map(v=><option key={v}>{v}</option>)}</select></label>;
        case 'flag': return <label><input type="checkbox" checked={value} onChange={e=>change(e.target.checked)}/> {title}</label>;
        case 'object':return <fieldset><legend>{title}</legend>{Object.entries(shape.fields).map(([k,s])=><Fields key={k} name={k} shape={s} value={value[k]} change={v=>change({...value,[k]:v})}/>)}</fieldset>;
        case 'nullable':return value?<Fields name={name} shape={shape.item} value={value} change={change}/>:<button type="button" onClick={()=>change(blank(shape.item))}>Create {title}</button>;
        case 'list':return <details><summary>{title} ({value.length})</summary>{value.map((v:any,i:number)=><div key={i}>
            <Fields name={name+' '+(i+1)} shape={shape.item} value={v} change={next=>change(value.map((old:any,j:number)=>i===j?next:old))}/>
            <button type="button" onClick={()=>change(value.filter((_:any,j:number)=>i!==j))}>Remove {title} {i+1}</button>
        </div>)}<button type="button" onClick={()=>change([...value,blank(shape.item)])}>Add {title}</button></details>;
    }
}

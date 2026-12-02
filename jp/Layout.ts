// Offsets point into the exact subtitle (UTF-16, like slice). Only layout beside
// Japanese characters may change. Do not fold punctuation, kana, kanji or Latin words.
const gap = /[ \t\r\n\u3000]/u;
const japanese = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}々ー]/u;

export function layoutMap(source:string, capture:string, field:string):number[] {
    let left=0, right=0;
    const offsets=[0];
    function mismatch(reason:string):never {
        throw Error(field+' differs at capture offset '+right+' ('+reason+'). Compare the captured sentence with the JSON, correct it or retry Fill.');
    }
    let previous='';
    while(left<source.length || right<capture.length){
        const l=left,r=right;
        while(left<source.length && gap.test(source[left]))left++;
        while(right<capture.length && gap.test(capture[right]))right++;
        const a=source.slice(l,left), b=capture.slice(r,right);
        if(a!==b && !japanese.test(previous+String.fromCodePoint(capture.codePointAt(right)??0)))mismatch('spacing outside Japanese');
        for(let i=l;i<=left;i++)offsets[i]=r+Math.min(i-l,b.length);
        offsets[left]=right;
        if(left===source.length && right===capture.length)break;
        if(left===source.length || source.codePointAt(left)!==capture.codePointAt(right))mismatch('different character or punctuation');
        previous=String.fromCodePoint(source.codePointAt(left)!);
        const width=previous.length;
        for(let i=0;i<width;i++)offsets[++left]=++right;
    }
    offsets[0]=0;
    return offsets;
}

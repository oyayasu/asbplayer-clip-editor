// Structural decoration is accepted only between tokens. Keep offsets in the original paste.
function structuralWhitespace(source: string) {
    let quoted = false, escaped = false, result = '';
    const offsets: number[] = [];
    const decoration = /\\(?=\r?\n)|&#(?:x20|32);|&nbsp;/iy;
    for (let i = 0; i < source.length; i++) {
        offsets.push(i);
        const c = source[i];
        if (!quoted && (c === '&' || c === '\\')) {
            decoration.lastIndex = i;
            if (decoration.test(source)) {
                result += ' ';
                i = decoration.lastIndex - 1;
                continue;
            }
        }
        result += c;
        if (escaped) escaped = false;
        else if (quoted && c === '\\') escaped = true;
        else if (c === '"') quoted = !quoted;
    }
    offsets.push(source.length);
    return {text:result,offsets};
}

export function responseObject(raw: string) {
    if (raw.length > 160000) throw Error('JSON: exceeds 160000 characters');
    const trimmed = raw.trim();
    const fenced = /^[^{}`\[\]]*```(?:json)?[^\S\r\n]*\r?\n([\s\S]*?)\r?\n```[^{}`\[\]]*$/i.exec(trimmed);
    // Permit plain prose around one object. Arrays, multiple objects and quoted examples stay invalid.
    const wrapped = /^[^{}[\]`"]*(\{[\s\S]*\})[^{}[\]`"]*$/.exec(trimmed);
    const source = (fenced?.[1] ?? wrapped?.[1] ?? trimmed).trim();
    const normalized = structuralWhitespace(source);
    try {
        const data = JSON.parse(normalized.text);
        if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('expected one object');
        return data;
    } catch (error) {
        const message = (error as Error).message;
        const position = /position (\d+)/i.exec(message);
        const offset = position ? Number(position[1]) : /end of JSON/i.test(message) ? normalized.text.length : undefined;
        let location = '';
        if (offset !== undefined) {
            const prefix = raw.slice(0, raw.indexOf(source) + normalized.offsets[offset]);
            const lines = prefix.split(/\r\n|\n|\r/);
            location = ' at line '+lines.length+', column '+(lines[lines.length-1].length+1);
        }
        throw Error('JSON'+location+': '+message+'. Paste one complete response.');
    }
}

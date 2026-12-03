// Strip presentation artifacts only between JSON tokens. Strings and their escapes are opaque.
function structuralWhitespace(source: string) {
    let quoted = false, escaped = false, result = '';
    const decoration = /\\(?=\r?\n)|&#(?:x20|32);|&nbsp;/iy;
    for (let i = 0; i < source.length; i++) {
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
    return result;
}

export function responseObject(raw: string) {
    if (raw.length > 160000) throw Error('JSON: exceeds 160000 characters');
    let source = raw.trim();
    if (!source.startsWith('{')) {
        const fenced = /^[^{}`]*```(?:json)?[^\S\r\n]*\r?\n([\s\S]*?)\r?\n```[^{}`]*$/i.exec(source);
        if (fenced) source = fenced[1].trim();
    }
    try {
        const data = JSON.parse(structuralWhitespace(source));
        if (!data || Array.isArray(data) || typeof data !== 'object') throw Error('expected one object');
        return data;
    } catch (error) {
        throw Error('JSON: ' + (error as Error).message + '. Paste one complete response.');
    }
}

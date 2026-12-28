// Only compact, square JPEG images are accepted. No remote URLs or active image formats.
export const AVATAR_MAX_BYTES = 48 * 1024;
export function decodeAvatar(value: unknown): Uint8Array | null {
    if (value === null) return null;
    if (typeof value !== 'string' || value.length > 65559 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) throw new Error('INVALID_AVATAR');
    const encoded = value.slice('data:image/jpeg;base64,'.length);
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.length < 20 || bytes.length > AVATAR_MAX_BYTES || bytes.toString('base64') !== encoded ||
        bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[bytes.length-2] !== 0xff || bytes[bytes.length-1] !== 0xd9) throw new Error('INVALID_AVATAR');
    let offset = 2, dimensions = false;
    // Validate JPEG segment boundaries and SOF dimensions before the first scan.
    while (offset < bytes.length - 2) {
        if (bytes[offset++] !== 0xff) break;
        while (bytes[offset] === 0xff) offset++;
        const marker = bytes[offset++];
        if (offset + 2 > bytes.length) break;
        const length = bytes.readUInt16BE(offset);
        if (length < 2 || offset + length > bytes.length - 2) break;
        if (marker === 0xc0 || marker === 0xc2) {
            if (length < 8 || bytes[offset+2] !== 8 || bytes.readUInt16BE(offset+3) !== 256 || bytes.readUInt16BE(offset+5) !== 256) break;
            dimensions = true;
        }
        if (marker === 0xda && dimensions && length >= 6 && offset + length < bytes.length - 2) return new Uint8Array(bytes);
        offset += length;
    }
    throw new Error('INVALID_AVATAR');
}
export function avatarDataUrl(bytes: Uint8Array | null | undefined): string | null {
    return bytes && bytes.byteLength <= AVATAR_MAX_BYTES ? 'data:image/jpeg;base64,' + Buffer.from(bytes).toString('base64') : null;
}

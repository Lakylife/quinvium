// What a site's icon is, from its first bytes. The browser keeps only small pictures of the kinds below. Any website
// can send any icon, so reading one takes time in proportion to its size and never more: an icon made to stall the
// check (an SVG with thousands of nested comment marks) must not stop the main process, which runs every window.
'use strict';

const isSpace = (c) => /\s/.test(c);   // one character at a time

/**
 * An SVG document: the <svg> root after an optional XML declaration and comments. Read once from the start, without
 * a pattern that could backtrack.
 */
function isSvg(text) {
  let i = 0;
  const skip = () => { while (i < text.length && isSpace(text[i])) i += 1; };
  skip();
  if (text.startsWith('<?xml', i)) {
    const end = text.indexOf('>', i);
    if (end < 0) return false;
    i = end + 1;
    skip();
  }
  while (text.startsWith('<!--', i)) {
    const end = text.indexOf('-->', i + 4);
    if (end < 0) return false;
    i = end + 3;
    skip();
  }
  return /^<svg[\s>]/i.test(text.slice(i, i + 5));
}

/** The kind of an icon ('png', 'x-icon', 'gif', 'jpeg', 'webp' or 'svg+xml') from its bytes, or null for anything else. */
function sniff(buf, type) {
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'png';
  if (buf[0] === 0 && buf[1] === 0 && buf[2] === 1 && buf[3] === 0) return 'x-icon';
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return 'gif';
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (type === 'image/svg+xml' && isSvg(buf.toString('utf8', 0, 2000))) return 'svg+xml';
  return null;
}

module.exports = { sniff, isSvg };

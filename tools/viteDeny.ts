/**
 * What the dev server never serves: Vite's own list, which a `server.fs.deny` replaces and does not extend, and the
 * gitignored private folder (the private list, private pieces, photos); the plugins read that one in Node.
 */
export const DENIED_FILES = ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/private/**'];

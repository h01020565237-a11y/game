import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
// GitHub transport caps individual requests; join exact byte slices without modifying the GLB.
const d=path.join(path.dirname(fileURLToPath(import.meta.url)),'public/models');
const target=path.join(d,'sanghun.glb');
if(!fs.existsSync(target)){const parts=['aa','ab'].map(x=>fs.readFileSync(target+'.part-'+x));fs.writeFileSync(target,Buffer.concat(parts));}

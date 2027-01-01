import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

export const guardianPath='/privacy/guardian';
export const guardianNotice=readFileSync(new URL('../docs/deployment/guardian-privacy.md',import.meta.url),'utf8')
  .replaceAll('\r\n','\n').trim();
if(!guardianNotice)throw Error('Missing guardian notice');
export const guardianVersion='guardian-'+createHash('sha256').update(guardianNotice).digest('hex').slice(0,24);

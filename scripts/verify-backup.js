import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
export async function verifyBackup(file) {
 if(!file)throw Error('Supply --backup=<local SQL backup receipt.json>.');
 const receipt=JSON.parse(await fs.readFile(file,'utf8')),bytes=await fs.readFile(receipt.path);
 const age=Date.now()-Date.parse(receipt.createdAt);
 if(!Number.isFinite(age)||age<0||age>24*3600*1000||bytes.length!==receipt.bytes||createHash('sha256').update(bytes).digest('hex')!==receipt.sha256)throw Error('Backup checksum/size/age invalid. Create a fresh backup.');
 return receipt;
}

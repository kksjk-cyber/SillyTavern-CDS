import {execFileSync} from 'node:child_process';
import {mkdtempSync,readdirSync,copyFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const cwd=mkdtempSync(join(tmpdir(),'cds-test-'));
const run=(...args)=>execFileSync(process.execPath,args,{cwd,encoding:'utf8',stdio:['ignore','pipe','inherit']});
try{
 const files=readdirSync('.').filter(f=>/\.(?:js|mjs)$/.test(f)||f==='package.json');
 for(const f of [...files,'style.css','manifest.json'])copyFileSync(f,join(cwd,f));
 for(const f of files)if(f!=='package.json')run('--check',f);
 for(const name of ['make-demo.mjs','make-encounter.mjs','make-preview.mjs'])run(name);
 let total=0;
 for(const file of files.filter(f=>/(^|-)test\.mjs$/.test(f))){
  const result=run(file);
  const count=(result.match(/^PASS /gm)||[]).length;
  if(!count)throw Error('没有找到测试结果 '+file);
  console.log(file,count);
  process.stdout.write(result);total+=count;
 }
 console.log('合计通过',total);
}finally{rmSync(cwd,{recursive:true,force:true})}

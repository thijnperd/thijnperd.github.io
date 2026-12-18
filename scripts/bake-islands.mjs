import {chromium} from 'playwright-core';
import {createServer} from 'vite';
import {mkdir,writeFile} from 'node:fs/promises';
// Geometry changes invalidate the atlas of that island alone.
const ids = process.argv.length > 2 ? process.argv.slice(2).map(Number) : [0,1,2,3,4];
if (ids.some(id => !Number.isInteger(id) || id < 0 || id > 4)) {
  throw new Error('Expected island indices from 0 to 4');
}
const server=await createServer({server:{host:'127.0.0.1',port:5199,open:false},plugins:[{
  name:'empty-baking-room',configureServer(s){s.middlewares.use('/baker',(_,res)=>{res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Baker</title>')})}
}]});
await server.listen();
let browser;
try{
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage();
  page.on('console',m=>console.log(m.text().slice(0,250)));
  await page.goto(server.resolvedUrls.local[0]+'baker');
  await mkdir('public/lighting',{recursive:true});
  await mkdir('node_modules/.bake',{recursive:true});
  for(const i of new Set(ids)){
    const result=await page.evaluate(async i=>(await import('/scripts/light-pass.js')).render(i),i);
    for(const [name,url] of Object.entries(result)){
      await writeFile((name==='island'?'public/lighting/':'node_modules/.bake/')+name+'-'+i+'.png',Buffer.from(url.split(',')[1],'base64'));
    }
    console.log('Finished',i);
  }
}finally{await browser?.close();await server.close()}

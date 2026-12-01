/* SPDX-License-Identifier: GPL-3.0-only
 * Optional browser regression checks. Requires Playwright and a Chromium browser.
 * Usage: node verify_interface.cjs [--browser /path/to/chrome] [--output /tmp/ui-qa]
 */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const arg=name=>{const i=process.argv.indexOf(name);return i<0?undefined:process.argv[i+1];};
const output=arg('--output')||fs.mkdtempSync(path.join(os.tmpdir(),'prospect-ui-'));
fs.mkdirSync(output,{recursive:true});
const constraints=JSON.parse(fs.readFileSync(path.join(__dirname,'constraints.json'),'utf8'));
const keys=['N','Cab','Car','Ant','Cbrown','Cw','Cprot','Ccbc'];
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:arg('--browser')});
 try{
 const context=await browser.newContext({viewport:{width:1440,height:1100},acceptDownloads:true,offline:true});
 const page=await context.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.goto(pathToFileURL(path.join(__dirname,'index.html')).href);
 const settle=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
 const good=async()=>{await settle();assert.equal(await page.locator('#error').isVisible(),false,await page.locator('#error').textContent());};
 const paths=()=>page.locator('#plot g[clip-path] path').evaluateAll(nodes=>nodes.map(n=>({d:n.getAttribute('d'),color:n.getAttribute('stroke'),dash:n.getAttribute('stroke-dasharray')})));
 const edit=async(id,value)=>{await page.fill('#'+id,String(value));await settle();};
 const download=async(id,name)=>{const wait=page.waitForEvent('download');await page.click('#'+id);const file=await wait;const dest=path.join(output,name);await file.saveAs(dest);return fs.readFileSync(dest,'utf8');};
 await good();assert.equal(await page.locator('input[type=number][id^=input-]').count(),8);assert.equal((await paths()).length,1);
 assert.deepEqual(await page.locator('.trait-symbol').allTextContents(),keys);
 assert.equal(await page.locator('#preset option').count(),6);
 // Every imported bound must reach the controls without decimal rounding or clipping.
 for(const [crop,data] of Object.entries(constraints.crops)){
   await page.selectOption('#preset',crop);await good();assert.equal((await paths()).length,2);
   assert.equal(await page.locator('input[type=number][id^=input-]').count(),16);
   for(const key of keys){const b=data[key==='N'?'Nstruct':key];
     assert.equal(Number(await page.inputValue('#input-'+key+'-minimum')),b.lower);
     assert.equal(Number(await page.inputValue('#input-'+key+'-maximum')),b.upper);
   }
   await page.screenshot({path:path.join(output,crop+'-interval.png'),fullPage:true});
   await page.check('#mode-absolute');await good();assert.equal((await paths()).length,1);
   for(const key of keys){const b=data[key==='N'?'Nstruct':key];assert.ok(Math.abs(Number(await page.inputValue('#input-'+key))-(b.lower+b.upper)/2)<1e-12);}
   await page.check('#mode-interval');await good();
 }
 await page.selectOption('#preset','wheat');await good();
 await page.screenshot({path:path.join(output,'wheat-interval.png'),fullPage:true});
 const original=await paths();await page.click('#save');await good();
 assert.equal((await paths()).length,4);assert.match(await page.locator('#compare-status').innerText(),/2 \/ 8/);
 const savedBefore=(await paths()).slice(0,2);assert.deepEqual(savedBefore.map(p=>p.d),original.map(p=>p.d));
 await page.check('#mode-absolute');await edit('input-Cab',60);await good();
 assert.equal((await paths()).length,3);assert.deepEqual((await paths()).slice(0,2),savedBefore);
 const absoluteBefore=(await paths()).at(-1).d;
 // Sliders update a single editable curve without changing saved snapshots.
 await page.locator('#range-Cab').evaluate(el=>{el.value='70';el.dispatchEvent(new Event('input',{bubbles:true}));});await good();
 assert.equal(Number(await page.inputValue('#input-Cab')),70);assert.notEqual((await paths()).at(-1).d,absoluteBefore);assert.deepEqual((await paths()).slice(0,2),savedBefore);
 await page.screenshot({path:path.join(output,'wheat-comparison.png'),fullPage:true});
 const csv=await download('export-csv','comparison.csv');
 const rows=csv.replace(/^\uFEFF/,'').trim().split(/\r?\n/).map(line=>line.slice(1,-1).split('","').map(s=>s.replaceAll('""','"')));
 const header=rows.shift(),col=name=>header.indexOf(name);assert.equal(rows.length,3*2101);
 assert.deepEqual([...new Set(rows.map(r=>r[col('endpoint')]))],['absolute','minimum','maximum']);
 for(const row of rows){assert.equal(row[col('crop')],'wheat');assert.equal(row[col('constraints_version')],constraints.version);assert.equal(row[col('constraints_sha256')].length,64);assert.ok(Math.abs(['reflectance_fraction','transmittance_fraction','absorptance_fraction'].reduce((n,k)=>n+Number(row[col(k)]),0)-1)<1e-14);}
 assert.equal(Number(rows[2101][col('Cprot_g/cm2')]),constraints.crops.wheat.Cprot.lower);
 assert.equal(Number(rows[4202][col('Cprot_g/cm2')]),constraints.crops.wheat.Cprot.upper);
 const svg=await download('export-svg','comparison.svg');
 const svgResult=await page.evaluate(text=>{const doc=new DOMParser().parseFromString(text,'image/svg+xml');return {errors:doc.querySelectorAll('parsererror').length,metadata:JSON.parse(doc.querySelector('metadata').textContent),curves:doc.querySelectorAll('g[clip-path] path').length};},svg);
 assert.equal(svgResult.errors,0);assert.equal(svgResult.curves,3);assert.equal(svgResult.metadata.scenarios.length,3);assert.equal(svgResult.metadata.scenarios[0].parameters.Cab,70);
 // Reload the saved pair, edit it and verify its original snapshot is immutable.
 await page.selectOption('#preset','saved-1');await good();assert.equal(await page.locator('#mode-interval').isChecked(),true);
 await edit('input-Cab-minimum',20);await good();assert.deepEqual((await paths()).slice(0,2),savedBefore);
 await page.click('[aria-label="Edit Wheat · Interval 1"]');await good();assert.equal(Number(await page.inputValue('#input-Cab-minimum')),constraints.crops.wheat.Cab.lower);
 // Crop pigment presets no longer allow zero; custom sensitivity mode still does.
 await edit('input-Cab-minimum',0);assert.equal(await page.locator('#error').isVisible(),true);assert.equal(await page.locator('#save').isDisabled(),true);
 await edit('input-Cab-minimum',constraints.crops.wheat.Cab.lower);await good();
 await edit('input-Cab-minimum',40);await edit('input-Cab-maximum',30);
 assert.match(await page.locator('#error').innerText(),/minimum must be/);assert.equal(await page.locator('#save').isDisabled(),true);assert.equal(await page.locator('#export-csv').isDisabled(),true);assert.equal(await page.locator('#export-svg').isDisabled(),true);
 await edit('input-Cab-maximum',50);await good();
 await edit('input-N-minimum','');assert.equal(await page.locator('#error').isVisible(),true);await edit('input-N-minimum',1);await good();
 await edit('input-Cprot-maximum',0.009);assert.equal(await page.locator('#error').isVisible(),true);await page.click('#reset');await good();
 // Mode changes preserve each editor's values; saved pairs survive crop changes.
 await edit('input-Cab-minimum',21);await page.check('#mode-absolute');await edit('input-Cab',61);await page.check('#mode-interval');await good();assert.equal(Number(await page.inputValue('#input-Cab-minimum')),21);await page.check('#mode-absolute');await good();assert.equal(Number(await page.inputValue('#input-Cab')),61);
 for(const crop of ['maize','citrus','grapevine','soybean','custom']){await page.selectOption('#preset',crop);await good();assert.deepEqual((await paths()).slice(0,2),savedBefore);}
 await page.check('#show-t');await page.check('#show-a');await good();assert.equal((await paths()).length,9);
 await page.selectOption('#region','swir');await page.selectOption('#scale','fraction');await good();assert.match(await page.locator('#plot').textContent(),/Optical fraction \(0–1\)/);
 await page.click('#reset-plot');await good();assert.equal(await page.inputValue('#preset'),'custom');assert.equal(await page.inputValue('#region'),'full');assert.equal(await page.inputValue('#scale'),'fraction');assert.equal((await paths()).length,3);
 await page.uncheck('#show-t');await page.uncheck('#show-a');
 // Seven saved single curves leave no room for an interval: save is atomic.
 for(let i=0;i<7;i++)await page.click('#save');
 await page.selectOption('#preset','soybean');await good();assert.equal(await page.locator('#save').isDisabled(),true);assert.match(await page.locator('#compare-status').innerText(),/7 \/ 8/);
 await page.click('[aria-label="Remove Custom · Absolute 1"]');await good();assert.equal(await page.locator('#save').isDisabled(),false);await page.click('#save');await good();assert.match(await page.locator('#compare-status').innerText(),/8 \/ 8/);assert.equal(await page.locator('#save').isDisabled(),true);
 await page.click('#reset-plot');await page.selectOption('#preset','citrus');await good();assert.equal(await page.locator('#range-Car-minimum').isDisabled(),true);assert.equal(await page.locator('#range-Car-maximum').isDisabled(),true);
 for(const [width,height] of [[900,1000],[390,844]]){
   await page.setViewportSize({width,height});await good();
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,'No page-wide horizontal overflow');
   await page.screenshot({path:path.join(output,`citrus-${width}.png`),fullPage:true});
 }
 assert.deepEqual(errors,[]);assert.ok(requests.every(url=>url.startsWith('file:')),'No network dependency');
 const report={passed:true,browser:browser.version(),crops:Object.keys(constraints.crops),offline_file:true,checks:['exact bounds and midpoints','interval/absolute mode switching','saved pair immutability and reload','slider updates','CSV and SVG downloads','invalid input blocking','eight-spectrum capacity','fixed crop parameters','desktop/tablet/mobile layouts'],exported_rows:rows.length,page_errors:errors,output};
 fs.writeFileSync(path.join(output,'ui-results.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});

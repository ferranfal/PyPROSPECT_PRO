/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
(() => {
 const $=id=>document.getElementById(id), defs=ProspectModel.definitions;
 const meta=JSON.parse($('metadata').textContent);
 const model=ProspectModel.create(JSON.parse($('optical-data').textContent));
 const ranges={full:[400,2500],vis:[400,700],nir:[700,1300],swir:[1300,2500]};
 const outputs=[['reflectance','r','#087e66','Reflectance'],['transmittance','t','#3c6eb7','Transmittance'],['absorptance','a','#b86a21','Absorptance']];
 const colors=['#436bc0','#cc6634','#9560b4','#bc4475','#547b27','#9c7734','#26878f','#606775'];
 const lineStyles={reflectance:'',transmittance:'10 5',absorptance:'2 5'};
 let p={...ProspectModel.defaults}, spectrum, saved=[], nextId=1, valid=true, pending=0, timer;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const fmt=(n,d=2)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
 const toast=message=>{clearTimeout(timer);$('toast').textContent=message;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3200);};
 function error(message='') {
   valid=!message; $('error').textContent=message; $('error').hidden=!message;
   ['save','export-csv','export-svg'].forEach(id=>$(id).disabled=!!message || (id==='save'&&saved.length>=8));
   $('plot').style.opacity=message?'.35':'1';
 }
 let lastGroup='';
 defs.forEach(def=>{
   if(def.group!==lastGroup) { const group=document.createElement('div');group.className='group-label';group.textContent=def.group;$('controls').append(group);lastGroup=def.group; }
   const row=document.createElement('div');row.className='control';
   row.innerHTML=`<div class="control-head"><label for="input-${def.key}">${def.name}<span class="symbol">${def.key}</span></label><div class="numeric"><input id="input-${def.key}" type="number" min="${def.min}" max="${def.max}" step="any" aria-describedby="hint-${def.key} unit-${def.key}" value="${p[def.key]}"><span class="unit" id="unit-${def.key}">${def.unit}</span></div></div><input type="range" id="range-${def.key}" min="${def.min}" max="${def.max}" step="${def.step}" value="${p[def.key]}" aria-label="${def.name} (${def.unit})"><p class="hint" id="hint-${def.key}">${def.hint}</p>`;
   $('controls').append(row);
   $('input-'+def.key).addEventListener('input',()=>schedule());
   $('range-'+def.key).addEventListener('input',event=>{$('input-'+def.key).value=Number(event.target.value).toFixed(def.digits);schedule();});
 });
 function schedule(){cancelAnimationFrame(pending);pending=requestAnimationFrame(calculate);}
 function calculate() {
   try {
     const candidate=Object.fromEntries(defs.map(d=>[d.key,$('input-'+d.key).valueAsNumber]));
     const computed=model.run(candidate); p=candidate; spectrum=computed;
     defs.forEach(d=>$('range-'+d.key).value=p[d.key]);error();
     render();
   }catch(e){error(e.message+' The faded plot retains the last valid calculation.');}
 }
 function setInputs(parameters){defs.forEach(d=>{$('input-'+d.key).value=parameters[d.key];$('range-'+d.key).value=parameters[d.key];});calculate();}
 function selected(){return outputs.filter(o=>$('show-'+o[1]).checked);}
 function render(){drawPlot();readout();legend();}
 function drawPlot(){
   const [low,high]=ranges[$('region').value], percent=$('scale').value==='percent';
   const L=72,R=976,T=46,B=360, x=wl=>L+(wl-low)/(high-low)*(R-L), y=v=>B-v*(B-T);
   let svg='<title>Simulated PROSPECT-PRO spectra</title><desc>Curves calculated from eight leaf parameters. Horizontal axis: wavelength in nm. Vertical axis: optical fraction or percentage.</desc><defs><clipPath id="plot-clip"><rect x="72" y="46" width="904" height="314"/></clipPath></defs><rect width="1000" height="435" fill="white"/>';
   const regions=[[400,700,'Visible','#f1f7f0'],[700,1300,'NIR','#f2f6fa'],[1300,2500,'SWIR','#f8f5f0']];
   regions.forEach(([a,b,label,color])=>{
     a=Math.max(a,low);b=Math.min(b,high);if(a>=b)return;
     svg+=`<rect x="${x(a)}" y="${T}" width="${x(b)-x(a)}" height="${B-T}" fill="${color}"/><text x="${(x(a)+x(b))/2}" y="31" text-anchor="middle" font-size="14" fill="#64766c" letter-spacing="1.5">${label}</text>`;
   });
   for(let i=0;i<=5;i++) {const v=i/5;svg+=`<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="#dce5df" stroke-width="1"/><text x="${L-14}" y="${y(v)+5}" text-anchor="end" font-size="14" fill="#52685f">${percent?Math.round(v*100):fmt(v,1)}</text>`;}
   const tickStep=$('region').value==='full'?300:$('region').value==='vis'?50:$('region').value==='nir'?100:200;
   const ticks=[low]; for(let wl=low+tickStep;wl<high;wl+=tickStep)ticks.push(wl);if(high-ticks.at(-1)>tickStep*.6)ticks.push(high);
   ticks.forEach(wl=>{svg+=`<line x1="${x(wl)}" x2="${x(wl)}" y1="${B}" y2="${B+5}" stroke="#95a99d"/><text x="${x(wl)}" y="${B+26}" text-anchor="middle" font-size="14" fill="#52685f">${wl}</text>`;});
   svg+=`<text x="22" y="200" transform="rotate(-90 22 200)" text-anchor="middle" font-size="14" fill="#52685f">${percent?'Optical fraction (%)':'Optical fraction (0–1)'}</text><text x="524" y="418" text-anchor="middle" font-size="14" fill="#52685f">Wavelength (nm)</text>`;
   function path(s,key){let d='';for(let i=low-400;i<=high-400;i++){d+=(i===low-400?'M':'L')+x(i+400).toFixed(2)+','+y(s[key][i]).toFixed(3);}return d;}
   svg+='<g clip-path="url(#plot-clip)">';
   saved.forEach(scenario=>selected().forEach(([key])=>{svg+=`<path d="${path(scenario.spectrum,key)}" fill="none" stroke="${scenario.color}" stroke-width="2" stroke-opacity=".9" stroke-dasharray="${lineStyles[key]}"/>`;}));
   selected().forEach(([key])=>{svg+=`<path d="${path(spectrum,key)}" fill="none" stroke="#087e66" stroke-width="2.8" stroke-dasharray="${lineStyles[key]}" stroke-linejoin="round"/>`;});
   svg+='<line id="cursor" x1="0" x2="0" y1="46" y2="360" stroke="#4c6357" stroke-dasharray="3 5" stroke-width="1"/></g>';
   $('plot').innerHTML=svg;
 }
 function readout(){
   const wl=Number($('wavelength').value), index=wl-400, percent=$('scale').value==='percent';
   outputs.forEach(([key,short])=>{
     $('read-'+short).textContent=percent?fmt(spectrum[key][index]*100,2)+' %':fmt(spectrum[key][index],4);
     $('delta-'+short).textContent=saved.length?`Δ ${fmt((spectrum[key][index]-saved[0].spectrum[key][index])*(percent?100:1),percent?2:4)} ${percent?'pp':'fraction'} vs. ${saved[0].name}`:'';
   });
   const [low,high]=ranges[$('region').value],pos=72+(wl-low)/(high-low)*904;
   const cursor=$('cursor');if(cursor){cursor.setAttribute('x1',pos);cursor.setAttribute('x2',pos);cursor.style.display=wl<low||wl>high?'none':'';}
 }
 function setWavelength(value){const wl=Math.max(400,Math.min(2500,Math.round(value)));if(!Number.isFinite(wl))return;$('wavelength').value=wl;$('wavelength-range').value=wl;readout();}
 $('wavelength').addEventListener('change',e=>{if(!Number.isFinite(e.target.valueAsNumber))e.target.value=$('wavelength-range').value;setWavelength(Number(e.target.value));});
 $('wavelength-range').addEventListener('input',e=>setWavelength(Number(e.target.value)));
 $('plot').addEventListener('click',e=>{const rect=$('plot').getBoundingClientRect(),px=(e.clientX-rect.left)/rect.width*1000;if(px<72||px>976)return;const [low,high]=ranges[$('region').value];setWavelength(low+(px-72)/904*(high-low));});
 ['show-r','show-t','show-a'].forEach(id=>$(id).addEventListener('change',()=>{if(!selected().length){$(id).checked=true;toast('Keep at least one output visible.');}render();}));
 ['region','scale'].forEach(id=>$(id).addEventListener('change',render));
 function legend(){
   $('curve-legend').replaceChildren();
   [{name:'Current',color:'#087e66',parameters:p},...saved].forEach((s,i)=>{
     const chip=document.createElement('div');chip.className='curve-chip'+(i===0?' live':'');chip.style.setProperty('--curve-color',s.color);
     chip.title=defs.map(d=>d.name+': '+s.parameters[d.key]+' '+d.unit).join(' · ');
     const swatch=document.createElement('span');swatch.className='chip-line';
     const label=document.createElement('span');label.textContent=s.name;
     chip.append(swatch,label);
     if(i===0){const note=document.createElement('small');note.textContent='editing';chip.append(note);}
     else {const remove=document.createElement('button');remove.textContent='×';remove.title='Remove '+s.name;remove.setAttribute('aria-label','Remove '+s.name);remove.onclick=()=>{saved.splice(i-1,1);render();};chip.append(remove);}
     $('curve-legend').append(chip);
   });
   $('save').disabled=saved.length>=8||!valid;
   $('compare-status').textContent=saved.length>=8?'Eight spectra saved. Remove one or reset the plot to continue.':saved.length?`${saved.length} ${saved.length===1?'spectrum saved':'spectra saved'}. Change the traits: the green spectrum remains editable.`:'Save this spectrum, then adjust the traits to create the next one.';
 }
 $('save').onclick=()=>{
   if(!valid||saved.length>=8)return;
   const color=colors.find(c=>!saved.some(s=>s.color===c));
   const name='Spectrum '+nextId++;
   saved.push({name,color,parameters:{...p},spectrum});render();
   toast(name+' saved. Change a trait to draw the next spectrum.');
 };
 $('reset').onclick=()=>{setInputs(ProspectModel.defaults);toast('Default traits restored. Saved spectra are retained.');};
 $('reset-plot').onclick=()=>{saved=[];nextId=1;$('region').value='full';setInputs(ProspectModel.defaults);toast('Plot reset. You can start a new comparison.');};
 function download(content,mime,name){const blob=new Blob([content],{type:mime}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
 function date(){return new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);}
 const csvCell=v=>'"'+String(v).replace(/"/g,'""')+'"';
 $('export-csv').onclick=()=>{
   if(!valid)return;
   const header=['scenario','wavelength_nm','reflectance_fraction','transmittance_fraction','absorptance_fraction',...defs.map(d=>d.key+'_'+meta.units[d.key]),'alpha_deg','model','coefficient_sha256'];
   const lines=[header.map(csvCell).join(',')];
   [{name:'Current leaf',parameters:p,spectrum},...saved].forEach(s=>s.spectrum.wavelength_nm.forEach((wl,i)=>lines.push([s.name,wl,...outputs.map(([key])=>s.spectrum[key][i]),...defs.map(d=>s.parameters[d.key]),40,'PROSPECT-PRO',meta.coefficient_sha256].map(csvCell).join(','))));
   download('\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8','prospect-pro_'+date()+'.csv');toast('CSV exported: all wavelengths and all three outputs, as fractions.');
 };
 $('export-svg').onclick=()=>{
   if(!valid)return;
   const items=[{name:'Current leaf',parameters:p},...saved],base=$('plot').innerHTML;
   const extra=110+items.length*82,height=435+extra;
   let labels=`<line x1="72" x2="976" y1="441" y2="441" stroke="#dbe5e1"/><text x="72" y="468" fill="#172f2e" font-size="17" font-weight="bold">PROSPECT-PRO · Simulated spectra</text>`;
   let lx=72;selected().forEach(([key,,,name])=>{labels+=`<line x1="${lx}" x2="${lx+22}" y1="491" y2="491" stroke="#506a60" stroke-width="2" stroke-dasharray="${lineStyles[key]}"/><text x="${lx+30}" y="496" font-size="14" fill="#172f2e">${name}</text>`;lx+=240;});
   items.forEach((s,i)=>{const yy=525+i*82;labels+=`<line x1="72" x2="102" y1="${yy-5}" y2="${yy-5}" stroke="${s.color||'#087e66'}" stroke-width="3"/><text x="112" y="${yy}" font-size="14" fill="#172f2e">${esc(s.name)}</text>`;[defs.slice(0,4),defs.slice(4)].forEach((group,line)=>{labels+=`<text x="72" y="${yy+21+line*20}" font-size="13" fill="#536a69">${esc(group.map(d=>d.key+'='+s.parameters[d.key]+' '+d.unit).join(' · '))}</text>`;});});
   labels+=`<text x="72" y="${height-14}" font-size="12" fill="#536a69">α = 40° · 1 nm step · Leaf simulation · ${esc(meta.created)} · Coefficients: ${meta.coefficient_sha256.slice(0,16)}…</text>`;
   const exported=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${height}" viewBox="0 0 1000 ${height}" font-family="Arial,sans-serif"><metadata>${esc(JSON.stringify({provenance:meta,scenarios:items.map(s=>({name:s.name,parameters:s.parameters}))}))}</metadata><rect width="1000" height="${height}" fill="white"/>${base}${labels}</svg>`;
   download(exported,'image/svg+xml;charset=utf-8','prospect-pro_plot_'+date()+'.svg');
 };
 $('provenance').textContent=`Interface ${meta.interface_version} · ${meta.created}\nCoefficients SHA-256: ${meta.coefficient_sha256}\nPython SHA-256: ${meta.python_reference_sha256}`;
 $('provenance').style.whiteSpace='pre-line';
 calculate();
})();

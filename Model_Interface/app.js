/* SPDX-License-Identifier: GPL-3.0-only */
'use strict';
(() => {
 const $=id=>document.getElementById(id), defs=ProspectModel.definitions;
 const meta=JSON.parse($('metadata').textContent);
 const constraints=JSON.parse($('crop-constraints').textContent);
 const crops=constraints.crops;
 const cropLabels={maize:'Maize',wheat:'Wheat',citrus:'Citrus',grapevine:'Grapevine',soybean:'Soybean'};
 const cropName=key=>cropLabels[key]||key.charAt(0).toUpperCase()+key.slice(1);
 const constraintKey=key=>key==='N'?'Nstruct':key;
 // Only the browser exploration domain expands to include the imported priors.
 // The model equations, coefficient table and Python API remain unchanged.
 for(const def of defs) for(const crop of Object.values(crops)) {
   const bound=crop[constraintKey(def.key)];
   if(!bound || !Number.isFinite(bound.lower) || !Number.isFinite(bound.upper) || bound.lower>bound.upper || bound.lower<(def.key==='N'?1:0))
     throw new Error('Invalid crop constraint: '+def.key);
   def.min=Math.min(def.min,bound.lower);def.max=Math.max(def.max,bound.upper);
 }
 const opticalData=JSON.parse($('optical-data').textContent),model=ProspectModel.create(opticalData);
 const coefficientUnits=['cm²/µg','cm²/µg','cm²/µg','a.u.⁻¹','cm⁻¹','cm²/g','cm²/g'];
 const coefficientColors=['#478c24','#ca5d00','#ab367b','#75513c','#2077b4','#793ec4','#515b68'];
 const coefficients=defs.slice(1).map((d,i)=>{
   const column=['SAC_CHL','SAC_CAR','SAC_ANT','SAC_BROWN','SAC_EWT','SAC_PROT','SAC_CBC'][i],index=meta.coefficient_columns.indexOf(column);
   const values=opticalData.map(row=>row[index]);
   return {key:d.key,column,name:d.key==='Cw'?'Water':d.name,unit:coefficientUnits[i],color:coefficientColors[i],values,peak:Math.max(...values)};
 });
 const ranges={full:[400,2500],vis:[400,700],nir:[700,1300],swir:[1300,2500]};
 const outputs=[['reflectance','r','#087e66','Reflectance'],['transmittance','t','#3c6eb7','Transmittance'],['absorptance','a','#b86a21','Absorptance']];
 const colors=['#436bc0','#cc6634','#9560b4','#bc4475','#547b27','#9c7734','#26878f','#606775'];
 const liveColors=['#087e66','#a46114'];
 const lineStyles={reflectance:'',transmittance:'10 5',absorptance:'2 5'};
 const clone=value=>JSON.parse(JSON.stringify(value));
 const labelOf=d=>d.crop==='custom'?'Custom':cropName(d.crop);
 function limits(def,crop=draft.crop){const b=crops[crop]?.[constraintKey(def.key)];return b?[b.lower,b.upper]:[def.min,def.max];}
 function newDraft(crop,mode=crop==='custom'?'absolute':'interval') {
   const minimum={},maximum={},absolute={};
   defs.forEach(d=>{const [lo,hi]=limits(d,crop);minimum[d.key]=lo;maximum[d.key]=hi;absolute[d.key]=crop==='custom'?ProspectModel.defaults[d.key]:Number(((lo+hi)/2).toPrecision(12));});
   return {crop,mode,values:{absolute,minimum,maximum}};
 }
 let draft=newDraft('custom'),live=[],saved=[],nextId=1,valid=true,pending=0,timer;
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
 const fmt=(n,d=2)=>n.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
 const toast=message=>{clearTimeout(timer);$('toast').textContent=message;$('toast').hidden=false;timer=setTimeout(()=>$('toast').hidden=true,3200);};
 const endpoints=()=>draft.mode==='interval'?['minimum','maximum']:['absolute'];
 const savedCount=()=>saved.reduce((n,s)=>n+s.curves.length,0);
 const allCurves=()=>[...live,...saved.flatMap(s=>s.curves)];
 const inputId=(key,endpoint)=>'input-'+key+(endpoint==='absolute'?'':'-'+endpoint);
 const rangeId=(key,endpoint)=>'range-'+key+(endpoint==='absolute'?'':'-'+endpoint);
 const endpointName=endpoint=>({absolute:'Value',minimum:'Minimum',maximum:'Maximum'}[endpoint]);
 function error(message='') {
   valid=!message;$('error').textContent=message;$('error').hidden=!message;
   ['save','export-csv','export-svg'].forEach(id=>$(id).disabled=!!message || (id==='save'&&savedCount()+endpoints().length>8));
   $('plot').style.opacity=message?'.35':'1';
 }
 function populatePresets(selectedValue=$('preset').value||draft.crop) {
   const select=$('preset');select.replaceChildren();
   const option=(parent,value,label)=>{const el=document.createElement('option');el.value=value;el.textContent=label;parent.append(el);};
   option(select,'custom','Custom spectrum');
   const cropGroup=document.createElement('optgroup');cropGroup.label='Crop presets';
   Object.keys(crops).forEach(key=>option(cropGroup,key,cropName(key)));select.append(cropGroup);
   if(saved.length){const group=document.createElement('optgroup');group.label='Saved scenarios';saved.forEach(s=>option(group,'saved-'+s.id,s.name));select.append(group);}
   select.value=selectedValue;
   if(!select.value)select.value=draft.crop;
 }
 function renderControls() {
   $('controls').replaceChildren();let lastGroup='';
   $('mode-absolute').checked=draft.mode==='absolute';$('mode-interval').checked=draft.mode==='interval';
   $('mode-note').textContent=draft.mode==='interval'?'Two curves: all minimum inputs and all maximum inputs. These are scenarios, not a spectral envelope.':'One editable spectrum. Crop starting values are the midpoints of their priors.';
   defs.forEach(def=>{
     if(def.group!==lastGroup){const group=document.createElement('div');group.className='group-label';group.textContent=def.group;$('controls').append(group);lastGroup=def.group;}
     const [lo,hi]=limits(def),row=document.createElement('div');row.className='control';
     const fields=endpoints().map(endpoint=>{
       const id=inputId(def.key,endpoint),range=rangeId(def.key,endpoint),name=endpointName(endpoint),value=draft.values[endpoint][def.key];
       return `<div class="trait-field"><label for="${id}">${name}</label><input id="${id}" type="number" min="${lo}" max="${hi}" step="any" aria-label="${def.key} ${name.toLowerCase()}" aria-describedby="name-${def.key} hint-${def.key} unit-${def.key}" value="${value}"><input type="range" id="${range}" min="${lo}" max="${hi}" step="any" value="${value}" aria-label="${def.key} ${name.toLowerCase()} slider" ${lo===hi?'disabled':''}></div>`;
     }).join('');
     row.innerHTML=`<div class="control-heading"><div><div class="trait-symbol">${def.key}</div><span class="trait-name" id="name-${def.key}">${def.key==='Cw'?'Water · equivalent water thickness':def.name}</span></div><span class="unit" id="unit-${def.key}">${def.unit}</span></div><div class="trait-fields ${draft.mode}">${fields}</div><p class="hint" id="hint-${def.key}">${def.hint}</p>`;
     $('controls').append(row);
     endpoints().forEach(endpoint=>{
       $(inputId(def.key,endpoint)).addEventListener('input',schedule);
       $(rangeId(def.key,endpoint)).addEventListener('input',event=>{$(inputId(def.key,endpoint)).value=Number(Number(event.target.value).toPrecision(10));schedule();});
     });
   });
   const crop=crops[draft.crop];
   $('preset-info').textContent=crop?`${crop.profile_scope} Profile ${constraints.version}. See the evidence below.`:'Custom spectrum · no assigned species. Set your own values within the exploration ranges. Zero pigments are allowed for sensitivity experiments; they do not represent a typical green leaf.';
   $('crop-evidence').hidden=!crop;
   $('crop-evidence-content').replaceChildren();
   if(crop){
     const note=document.createElement('p');note.textContent='N maps to Nstruct in the JSON. Protein and CBC bounds are derived. Joint LMA/nitrogen restrictions are not enforced when combining marginal bounds. The two corner spectra do not define every possible leaf in the interval.';
     const list=document.createElement('ul');
     defs.forEach(d=>{const b=crop[constraintKey(d.key)],item=document.createElement('li');item.textContent=`${d.key}: ${b.lower}–${b.upper} ${d.unit}. ${b.evidence_type.replaceAll('_',' ')}. ${b.evidence} `;
       (b.references||[]).forEach((url,i)=>{if(!/^https?:\/\//.test(url))return;const link=document.createElement('a');link.href=url;link.target='_blank';link.rel='noopener';link.textContent=`[${i+1}] `;item.append(link);});list.append(item);});
     $('crop-evidence-content').append(note,list);
   }
 }
 function schedule(){cancelAnimationFrame(pending);pending=requestAnimationFrame(calculate);}
 function calculate() {
   cancelAnimationFrame(pending);
   try {
     const candidates=endpoints().map(endpoint=>({endpoint,parameters:Object.fromEntries(defs.map(d=>[d.key,$(inputId(d.key,endpoint)).valueAsNumber]))}));
     defs.forEach(d=>endpoints().forEach(e=>$(inputId(d.key,e)).removeAttribute('aria-invalid')));
     for(const c of candidates) for(const d of defs){
       const v=c.parameters[d.key],[lo,hi]=limits(d);
       if(!Number.isFinite(v)||v<lo||v>hi){$(inputId(d.key,c.endpoint)).setAttribute('aria-invalid','true');throw new Error(`${d.key} ${endpointName(c.endpoint).toLowerCase()}: enter a value between ${lo} and ${hi} ${d.unit}.`);}
     }
     if(draft.mode==='interval')for(const d of defs)if(candidates[0].parameters[d.key]>candidates[1].parameters[d.key]){
       $(inputId(d.key,'minimum')).setAttribute('aria-invalid','true');$(inputId(d.key,'maximum')).setAttribute('aria-invalid','true');throw new Error(`${d.key}: minimum must be less than or equal to maximum.`);
     }
     const computed=candidates.map((c,i)=>({...c,crop:draft.crop,mode:draft.mode,name:labelOf(draft)+(draft.mode==='interval'?(i===0?' · Min inputs':' · Max inputs'):' · Current'),color:liveColors[i],spectrum:model.run(c.parameters)}));
     candidates.forEach(c=>{draft.values[c.endpoint]={...c.parameters};defs.forEach(d=>$(rangeId(d.key,c.endpoint)).value=c.parameters[d.key]);});
     live=computed;error();render();
   }catch(e){error(e.message+' The faded plot retains the last valid calculation.');}
 }
 function applyDraft(value,selectedValue=value.crop){draft=clone(value);populatePresets(selectedValue);renderControls();calculate();}
 $('preset').addEventListener('change',event=>{
   const value=event.target.value;
   if(value.startsWith('saved-')){const scenario=saved.find(s=>'saved-'+s.id===value);if(scenario)applyDraft(scenario.draft,value);}
   else applyDraft(newDraft(value));
 });
 ['absolute','interval'].forEach(mode=>$('mode-'+mode).addEventListener('change',()=>{
   if(!$('mode-'+mode).checked)return;
   draft.mode=mode;populatePresets(draft.crop);renderControls();calculate();
 }));
 function selected(){return outputs.filter(o=>$('show-'+o[1]).checked);}
 const selectedCoefficients=()=>coefficients.filter(c=>$('coefficient-'+c.key).checked);
 const coefficientNumber=value=>value===0?'0':Number(value.toPrecision(6)).toString();
 const plotBounds=()=>({L:72,R:selectedCoefficients().length?886:976,T:46,B:360});
 const normalizedCoefficients=()=>$('coefficient-scale').value==='normalized';
 function coefficientControls(){
   const chosen=selectedCoefficients();
   $('coefficients-all').checked=chosen.length===coefficients.length;
   $('coefficients-all').indeterminate=chosen.length>0&&chosen.length<coefficients.length;
   $('coefficient-count').textContent=chosen.length?chosen.length+' selected':'';
   $('coefficient-note').textContent=normalizedCoefficients()?'Right axis: K / its maximum over 400–2500 nm. Hover shows the original K and its unit.':'Right axis: original K. Units differ; compare magnitudes only for coefficients with the same unit.';
   if(!chosen.length&&!selected().length)$('show-r').checked=true;
   render();
 }
 coefficients.forEach(c=>{
   const label=document.createElement('label');
   label.innerHTML=`<input type="checkbox" id="coefficient-${c.key}"><span class="coefficient-swatch" style="background:${c.color}"></span><span>${esc(c.name)}<small>${esc(c.unit)}</small></span>`;
   label.querySelector('input').addEventListener('change',coefficientControls);
   $('coefficient-options').append(label);
 });
 $('coefficients-all').addEventListener('change',e=>{coefficients.forEach(c=>$('coefficient-'+c.key).checked=e.target.checked);coefficientControls();});
 $('coefficient-scale').addEventListener('change',coefficientControls);
 function render(){drawPlot();readout();legend();}
 function drawPlot(){
   $('plot-tooltip').hidden=true;
   const [low,high]=ranges[$('region').value], percent=$('scale').value==='percent';
   const {L,R,T,B}=plotBounds(), x=wl=>L+(wl-low)/(high-low)*(R-L), y=v=>B-v*(B-T);
   const chosen=selectedCoefficients(),normalized=normalizedCoefficients(),coefficientMax=normalized?1:Math.max(...chosen.map(c=>c.peak),1e-12);
   let svg=`<title>PROSPECT-PRO spectra and absorption coefficients</title><desc>Horizontal axis: wavelength in nm. Left axis: optical fraction or percentage. Selected absorption coefficients use the separate right axis.</desc><defs><clipPath id="plot-clip"><rect x="${L}" y="${T}" width="${R-L}" height="${B-T}"/></clipPath></defs><rect width="1000" height="435" fill="white"/>`;
   const regions=[[400,700,'Visible','#f1f7f0'],[700,1300,'NIR','#f2f6fa'],[1300,2500,'SWIR','#f8f5f0']];
   regions.forEach(([a,b,label,color])=>{
     a=Math.max(a,low);b=Math.min(b,high);if(a>=b)return;
     svg+=`<rect x="${x(a)}" y="${T}" width="${x(b)-x(a)}" height="${B-T}" fill="${color}"/><text x="${(x(a)+x(b))/2}" y="31" text-anchor="middle" font-size="14" fill="#64766c" letter-spacing="1.5">${label}</text>`;
   });
   for(let i=0;i<=5;i++) {const v=i/5;svg+=`<line x1="${L}" x2="${R}" y1="${y(v)}" y2="${y(v)}" stroke="#dce5df" stroke-width="1"/><text x="${L-14}" y="${y(v)+5}" text-anchor="end" font-size="14" fill="#52685f">${percent?Math.round(v*100):fmt(v,1)}</text>`;}
   if(chosen.length){
     for(let i=0;i<=5;i++){const v=i/5;svg+=`<text x="${R+12}" y="${y(v)+5}" font-size="13" fill="#52685f">${normalized?fmt(v,1):Number((v*coefficientMax).toPrecision(3))}</text>`;}
     svg+=`<text x="982" y="203" transform="rotate(-90 982 203)" text-anchor="middle" font-size="14" fill="#52685f">${normalized?'Absorption K / peak (0–1)':'Absorption K (units in legend)'}</text>`;
   }
   const tickStep=$('region').value==='full'?300:$('region').value==='vis'?50:$('region').value==='nir'?100:200;
   const ticks=[low]; for(let wl=low+tickStep;wl<high;wl+=tickStep)ticks.push(wl);if(high-ticks.at(-1)>tickStep*.6)ticks.push(high);
   ticks.forEach(wl=>{svg+=`<line x1="${x(wl)}" x2="${x(wl)}" y1="${B}" y2="${B+5}" stroke="#95a99d"/><text x="${x(wl)}" y="${B+26}" text-anchor="middle" font-size="14" fill="#52685f">${wl}</text>`;});
   svg+=`<text x="22" y="200" transform="rotate(-90 22 200)" text-anchor="middle" font-size="14" fill="#52685f">${percent?'Optical fraction (%)':'Optical fraction (0–1)'}</text><text x="524" y="418" text-anchor="middle" font-size="14" fill="#52685f">Wavelength (nm)</text>`;
   function path(values,divisor=1){let d='';for(let i=low-400;i<=high-400;i++){d+=(i===low-400?'M':'L')+x(i+400).toFixed(2)+','+y(values[i]/divisor).toFixed(3);}return d;}
   svg+='<g clip-path="url(#plot-clip)">';
   saved.flatMap(s=>s.curves).forEach(scenario=>selected().forEach(([key])=>{svg+=`<path d="${path(scenario.spectrum[key])}" fill="none" stroke="${scenario.color}" stroke-width="2" stroke-opacity=".9" stroke-dasharray="${lineStyles[key]}"/>`;}));
   live.forEach(scenario=>selected().forEach(([key])=>{svg+=`<path d="${path(scenario.spectrum[key])}" fill="none" stroke="${scenario.color}" stroke-width="2.8" stroke-dasharray="${lineStyles[key]}" stroke-linejoin="round"/>`;}));
   chosen.forEach(c=>{svg+=`<path data-coefficient="${c.key}" d="${path(c.values,normalized?c.peak:coefficientMax)}" fill="none" stroke="${c.color}" stroke-width="2" stroke-linejoin="round"/>`;});
   svg+='<line id="cursor" x1="0" x2="0" y1="46" y2="360" stroke="#4c6357" stroke-dasharray="3 5" stroke-width="1"/></g>';
   $('plot').innerHTML=svg;
 }
 function readout(){
   if(!live.length)return;
   const wl=Number($('wavelength').value),index=wl-400,percent=$('scale').value==='percent';
   const value=s=>key=>percent?fmt(s.spectrum[key][index]*100,2)+' %':fmt(s.spectrum[key][index],4);
   outputs.forEach(([key,short])=>{
     const target=$('read-'+short);target.parentElement.classList.toggle('interval',live.length===2);
     if(live.length===2)target.innerHTML=live.map((s,i)=>`<span class="endpoint-value" style="color:${s.color}"><small>${i===0?'Min inputs':'Max inputs'}</small> ${value(s)(key)}</span>`).join('');
     else target.textContent=value(live[0])(key);
     const first=saved[0]?.curves[0];
     $('delta-'+short).textContent=live.length===1&&first?`Δ ${fmt((live[0].spectrum[key][index]-first.spectrum[key][index])*(percent?100:1),percent?2:4)} ${percent?'pp':'fraction'} vs. ${first.name}`:'';
   });
   const [low,high]=ranges[$('region').value],{L,R}=plotBounds(),pos=L+(wl-low)/(high-low)*(R-L);
   const cursor=$('cursor');if(cursor){cursor.setAttribute('x1',pos);cursor.setAttribute('x2',pos);cursor.style.display=wl<low||wl>high?'none':'';}
   const row=(color,name,val)=>`<div class="inspect-row"><span class="coefficient-swatch" style="background:${color}"></span><span>${esc(name)}</span><strong>${esc(val)}</strong></div>`;
   let rows='';
   allCurves().forEach(s=>selected().forEach(([key,,,name])=>{rows+=row(s.color,s.name+' · '+name,value(s)(key));}));
   selectedCoefficients().forEach(c=>{rows+=row(c.color,'K · '+c.name,coefficientNumber(c.values[index])+' '+c.unit+(normalizedCoefficients()?' · '+coefficientNumber(c.values[index]/c.peak)+' of peak':''));});
   $('inspection').innerHTML=`<summary>Values at ${wl} nm · all visible curves</summary><div class="inspection-values">${rows||'Select a curve to inspect its values.'}</div>`;
   $('plot-tooltip').innerHTML=`<b>${wl} nm${valid?'':' · Last valid simulation'}</b>${rows}`;
 }
 function setWavelength(value){const wl=Math.max(400,Math.min(2500,Math.round(value)));if(!Number.isFinite(wl))return;$('wavelength').value=wl;$('wavelength-range').value=wl;readout();}
 $('wavelength').addEventListener('change',e=>{if(!Number.isFinite(e.target.valueAsNumber))e.target.value=$('wavelength-range').value;setWavelength(Number(e.target.value));});
 $('wavelength-range').addEventListener('input',e=>setWavelength(Number(e.target.value)));
 function inspectPointer(e){
   const svg=$('plot'),point=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse()),{L,R,T,B}=plotBounds(),tooltip=$('plot-tooltip');
   if(point.x<L-.01||point.x>R+.01||point.y<T||point.y>B){tooltip.hidden=true;return;}
   const [low,high]=ranges[$('region').value];setWavelength(low+(point.x-L)/(R-L)*(high-low));
   tooltip.hidden=false;
   const box=tooltip.getBoundingClientRect(),left=e.clientX+18+box.width>window.innerWidth?e.clientX-box.width-18:e.clientX+18;
   tooltip.style.left=Math.max(8,Math.min(left,window.innerWidth-box.width-8))+'px';
   tooltip.style.top=Math.max(8,Math.min(e.clientY+18,window.innerHeight-box.height-8))+'px';
 }
 $('plot').addEventListener('pointermove',inspectPointer);
 $('plot').addEventListener('click',inspectPointer);
 $('plot').addEventListener('pointerleave',()=>$('plot-tooltip').hidden=true);
 window.addEventListener('scroll',()=>$('plot-tooltip').hidden=true,true);
 ['show-r','show-t','show-a'].forEach(id=>$(id).addEventListener('change',()=>{if(!selected().length&&!selectedCoefficients().length){$(id).checked=true;toast('Keep at least one output or absorption coefficient visible.');}render();}));
 ['region','scale'].forEach(id=>$(id).addEventListener('change',render));
 function legend(){
   $('curve-legend').replaceChildren();
   const swatch=color=>{const el=document.createElement('span');el.className='chip-line';el.style.background=color;return el;};
   live.forEach(s=>{const chip=document.createElement('div');chip.className='curve-chip live';chip.title=defs.map(d=>d.key+'='+s.parameters[d.key]+' '+d.unit).join(' · ');const label=document.createElement('span');label.textContent=s.name;const note=document.createElement('small');note.textContent='editing';chip.append(swatch(s.color),label,note);$('curve-legend').append(chip);});
   saved.forEach(s=>{
     const chip=document.createElement('div');chip.className='curve-chip';
     const label=document.createElement('span');label.textContent=s.name;chip.append(label);
     s.curves.forEach(c=>{chip.append(swatch(c.color));if(s.curves.length===2){const endpoint=document.createElement('span');endpoint.className='endpoint-label';endpoint.textContent=c.endpoint==='minimum'?'min':'max';chip.append(endpoint);}});
     const edit=document.createElement('button');edit.className='edit-scenario';edit.textContent='Edit';edit.setAttribute('aria-label','Edit '+s.name);edit.onclick=()=>applyDraft(s.draft,'saved-'+s.id);
     const remove=document.createElement('button');remove.textContent='×';remove.title='Remove '+s.name;remove.setAttribute('aria-label','Remove '+s.name);remove.onclick=()=>{saved=saved.filter(item=>item.id!==s.id);populatePresets();render();};chip.append(edit,remove);$('curve-legend').append(chip);
   });
   selectedCoefficients().forEach(c=>{
     const chip=document.createElement('div');chip.className='curve-chip';
     const label=document.createElement('span');label.textContent='K · '+c.name;
     const unit=document.createElement('small');unit.textContent=c.unit;
     const remove=document.createElement('button');remove.textContent='×';remove.setAttribute('aria-label','Hide coefficient '+c.name);remove.onclick=()=>{$('coefficient-'+c.key).checked=false;coefficientControls();};
     chip.append(swatch(c.color),label,unit,remove);$('curve-legend').append(chip);
   });
   const count=savedCount(),needed=endpoints().length;
   $('save').textContent=needed===2?'Save spectra':'Save spectrum';
   $('save').disabled=count+needed>8||!valid;
   $('compare-status').textContent=count+needed>8?`${count} / 8 spectra saved. Remove a saved scenario to save ${needed===2?'both interval curves':'another spectrum'}.`:`${count} / 8 spectra saved. ${needed===2?'Save both curves together, then switch to an absolute value or another crop.':'Save this curve, then choose another crop or change the values.'}`;
 }
 $('save').onclick=()=>{
   calculate();if(!valid||savedCount()+live.length>8)return;
   const id=nextId++,name=labelOf(draft)+' · '+(draft.mode==='interval'?'Interval':'Absolute')+' '+id;
   const used=saved.flatMap(s=>s.curves.map(c=>c.color));
   const curves=live.map(c=>{const color=colors.find(value=>!used.includes(value));used.push(color);return {...c,name:name+(c.endpoint==='absolute'?'':c.endpoint==='minimum'?' · Min inputs':' · Max inputs'),color,parameters:{...c.parameters}};});
   saved.push({id,name,draft:clone(draft),curves});populatePresets();render();
   toast(name+' saved. Its curves remain fixed while you edit.');
 };
 $('reset').onclick=()=>{applyDraft(newDraft(draft.crop,draft.mode));toast('Preset traits restored. Saved spectra are retained.');};
 $('reset-plot').onclick=()=>{saved=[];nextId=1;$('region').value='full';coefficients.forEach(c=>$('coefficient-'+c.key).checked=false);coefficientControls();applyDraft(newDraft('custom'));toast('Plot reset. You can start a new comparison.');};
 function download(content,mime,name){const blob=new Blob([content],{type:mime}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}
 function date(){return new Date().toISOString().replace(/[:.]/g,'-').slice(0,19);}
 const csvCell=v=>'"'+String(v).replace(/"/g,'""')+'"';
 $('export-csv').onclick=()=>{
   calculate();if(!valid)return;
   const chosen=selectedCoefficients();
   const header=['scenario','wavelength_nm','reflectance_fraction','transmittance_fraction','absorptance_fraction',...defs.map(d=>d.key+'_'+meta.units[d.key]),'alpha_deg','model','coefficient_sha256','crop','mode','endpoint','constraints_version','constraints_sha256',...chosen.map(c=>'K_'+c.key+'_'+c.unit)];
   const lines=[header.map(csvCell).join(',')];
   allCurves().forEach(s=>s.spectrum.wavelength_nm.forEach((wl,i)=>lines.push([s.name,wl,...outputs.map(([key])=>s.spectrum[key][i]),...defs.map(d=>s.parameters[d.key]),40,'PROSPECT-PRO',meta.coefficient_sha256,s.crop,s.mode,s.endpoint,meta.constraints_version,meta.constraints_sha256,...chosen.map(c=>c.values[i])].map(csvCell).join(','))));
   download('\ufeff'+lines.join('\r\n'),'text/csv;charset=utf-8','prospect-pro_'+date()+'.csv');toast('CSV exported: all wavelengths and all three outputs, as fractions.');
 };
 $('export-svg').onclick=()=>{
   calculate();if(!valid)return;
   const items=selected().length?allCurves():[],chosen=selectedCoefficients(),base=$('plot').innerHTML;
   const extra=110+items.length*82+(chosen.length?36+chosen.length*25:0),height=435+extra;
   let labels=`<line x1="72" x2="976" y1="441" y2="441" stroke="#dbe5e1"/><text x="72" y="468" fill="#172f2e" font-size="17" font-weight="bold">PROSPECT-PRO · Simulated spectra</text>`;
   let lx=72;selected().forEach(([key,,,name])=>{labels+=`<line x1="${lx}" x2="${lx+22}" y1="491" y2="491" stroke="#506a60" stroke-width="2" stroke-dasharray="${lineStyles[key]}"/><text x="${lx+30}" y="496" font-size="14" fill="#172f2e">${name}</text>`;lx+=240;});
   items.forEach((s,i)=>{const yy=525+i*82;labels+=`<line x1="72" x2="102" y1="${yy-5}" y2="${yy-5}" stroke="${s.color||'#087e66'}" stroke-width="3"/><text x="112" y="${yy}" font-size="14" fill="#172f2e">${esc(s.name)}</text>`;[defs.slice(0,4),defs.slice(4)].forEach((group,line)=>{labels+=`<text x="72" y="${yy+21+line*20}" font-size="13" fill="#536a69">${esc(group.map(d=>d.key+'='+s.parameters[d.key]+' '+d.unit).join(' · '))}</text>`;});});
   if(chosen.length){
     const top=525+items.length*82;
     labels+=`<text x="72" y="${top}" font-size="13" fill="#536a69">${esc($('coefficient-note').textContent)}</text>`;
     chosen.forEach((c,i)=>{const yy=top+26+i*25;labels+=`<line x1="72" x2="102" y1="${yy-4}" y2="${yy-4}" stroke="${c.color}" stroke-width="2"/><text x="112" y="${yy}" font-size="13" fill="#172f2e">${esc('K · '+c.name+' · '+c.unit+' · peak = '+coefficientNumber(c.peak))}</text>`;});
   }
   labels+=`<text x="72" y="${height-14}" font-size="12" fill="#536a69">α = 40° · 1 nm step · Leaf simulation · ${esc(meta.created)} · Coefficients: ${meta.coefficient_sha256.slice(0,16)}…</text>`;
   const exported=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="${height}" viewBox="0 0 1000 ${height}" font-family="Arial,sans-serif"><metadata>${esc(JSON.stringify({provenance:meta,scenarios:items.map(s=>({name:s.name,crop:s.crop,mode:s.mode,endpoint:s.endpoint,parameters:s.parameters})),absorption_coefficients:chosen.map(c=>({key:c.key,column:c.column,unit:c.unit,peak:c.peak})),coefficient_scale:$('coefficient-scale').value}))}</metadata><rect width="1000" height="${height}" fill="white"/>${base}${labels}</svg>`;
   download(exported,'image/svg+xml;charset=utf-8','prospect-pro_plot_'+date()+'.svg');
 };
 $('provenance').textContent=`Interface ${meta.interface_version} · ${meta.created}\nCoefficients SHA-256: ${meta.coefficient_sha256}\nPython SHA-256: ${meta.python_reference_sha256}\nCrop constraints: ${meta.constraints_version}\nConstraints SHA-256: ${meta.constraints_sha256}`;
 $('provenance').style.whiteSpace='pre-line';
 applyDraft(draft);
})();

"""Compare the JavaScript model with the existing Python Prospect implementation.

Usage: python verify.py [--model-root PATH] [--node PATH]
Requires numpy, scipy, pandas and Node.js for development checks only.
"""
import argparse
from datetime import datetime, timezone
import hashlib
import importlib.util
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys
import numpy as np
from scipy.special import exp1

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
default = HERE.parent
parser.add_argument('--model-root', type=Path, default=default)
parser.add_argument('--node', default=shutil.which('node'))
args = parser.parse_args()
if not args.node:
    parser.error('Node.js is required to verify; pass --node /path/to/node')
spec = importlib.util.spec_from_file_location('reference_prospect', args.model_root/'prospect.py')
reference = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reference)
html = (HERE/'index.html').read_text()
rows = json.loads(re.search(r'id="optical-data">(.*?)</script>', html, re.S).group(1))
metadata = json.loads(re.search(r'id="metadata">(.*?)</script>', html, re.S).group(1))
assert metadata['coefficient_sha256'] == hashlib.sha256((args.model_root/'dataSpec_PRO.txt').read_bytes()).hexdigest()
assert metadata['python_reference_sha256'] == hashlib.sha256((args.model_root/'prospect.py').read_bytes()).hexdigest()
assert metadata['javascript_sha256'] == hashlib.sha256((HERE/'model.js').read_bytes()).hexdigest()
assert (HERE/'model.js').read_text() in html
assert (HERE/'app.js').read_text() in html
constraints = json.loads((HERE/'constraints.json').read_text())
assert json.loads(re.search(r'id="crop-constraints">(.*?)</script>', html, re.S).group(1)) == constraints
assert metadata['constraints_sha256'] == hashlib.sha256((HERE/'constraints.json').read_bytes()).hexdigest()
assert metadata['constraints_version'] == constraints['version']
# Source-reviewed crop presets exclude pigment-free corners. Preserve historical
# reproducibility and ensure revised LMA bounds propagate to derived contents.
archive = constraints['review']['supersedes']
assert hashlib.sha256((HERE/archive['archive']).read_bytes()).hexdigest() == archive['sha256']
previous = json.loads((HERE/archive['archive']).read_text())
assert constraints['simulation'] == previous['simulation']
for name, crop in constraints['crops'].items():
    assert crop['nitrogen_pct'] == previous['crops'][name]['nitrogen_pct']
    for key in ['Cab', 'Car']:
        assert 0 < crop[key]['lower'] <= crop[key]['upper'], (name, key)
    nlo, nhi = [crop['nitrogen_pct'][k] for k in ['lower', 'upper']]
    llo, lhi = [crop['LMA'][k] for k in ['lower', 'upper']]
    f = constraints['simulation']['protein_n_factor']['value']
    expected_bounds = {'Cprot': (f*nlo/100*llo, f*nhi/100*lhi),
                       'Ccbc': ((1-f*nhi/100)*llo, (1-f*nlo/100)*lhi)}
    for key, values in expected_bounds.items():
        assert np.allclose([crop[key][k] for k in ['lower','upper']], values, rtol=1e-12, atol=1e-15), (name, key)
base = dict(N=1.5,Cab=40,Car=8,Ant=0,Cbrown=0,Cw=0.01,Cprot=0.001,Ccbc=0.009)
keys = list(base)
bounds = [(1,3),(0,100),(0,30),(0,40),(0,1),(0,.06),(0,.005),(0,.03)]
cases = [base, dict(zip(keys,[b[1] for b in bounds]))]
for n in [1,1.000001,1.5,2,3]:
    cases.append(dict(N=n,Cab=0,Car=0,Ant=0,Cbrown=0,Cw=0,Cprot=0,Ccbc=0))
for i, key in enumerate(keys):
    for value in bounds[i]:
        cases.append({**base,key:value})
for key in keys[1:]:
    for value in [1e-12, bounds[keys.index(key)][1]]:
        cases.append({**dict.fromkeys(keys,0),'N':1.5,key:value})
rng=np.random.default_rng(20261130)
for _ in range(100):
    cases.append({k:float(rng.uniform(a,b)) for k,(a,b) in zip(keys,bounds)})
# The UI renders the two marginal corners and a midpoint per crop, including
# imported protein priors above the original custom browser limit.
crop_cases = []
for crop in constraints['crops'].values():
    for position in ['lower', 'upper', 'midpoint']:
        parameters = {}
        for key in keys:
            bound = crop['Nstruct' if key == 'N' else key]
            parameters[key] = (bound['lower'] + bound['upper']) / 2 if position == 'midpoint' else bound[position]
        crop_cases.append(parameters)
cases.extend(crop_cases)
xs = np.logspace(-14,3,500).tolist()
script = '''
const fs=require('fs'), M=require('./model.js');
const data=JSON.parse(fs.readFileSync(0,'utf8'));
for(const def of M.definitions) for(const crop of Object.values(data.constraints.crops)) {
  const bound=crop[def.key==='N'?'Nstruct':def.key];
  def.min=Math.min(def.min,bound.lower);def.max=Math.max(def.max,bound.upper);
}
const model=M.create(data.rows);
const spectra=data.cases.map(p=>model.run(p));
let rejected=0;
for(const d of M.definitions) for(const value of [NaN,Infinity,-Infinity,d.min-1,d.max+1]) {
  try {model.run({...M.defaults,[d.key]:value});} catch(e) {rejected++;}
}
console.log(JSON.stringify({spectra,e1:data.xs.map(M.e1),rejected}));
'''
completed = subprocess.run([args.node,'-e',script],input=json.dumps({'rows':rows,'cases':cases,'xs':xs,'constraints':constraints}),text=True,capture_output=True,cwd=HERE,check=True)
js=json.loads(completed.stdout)
max_error = dict.fromkeys(['reflectance','transmittance','absorptance'],0.0)
worst_case = {}
minimum=1.0
maximum=0.0
for index,(parameters,actual) in enumerate(zip(cases,js['spectra'])):
    expected=reference.Prospect(**parameters).forward()
    assert actual['wavelength_nm']==expected.wavelength_nm.tolist()
    for key in max_error:
        vector=np.array(actual[key])
        assert np.isfinite(vector).all()
        err=float(np.max(np.abs(vector-expected[key].to_numpy())))
        if err>max_error[key]:
            max_error[key]=err
            worst_case[key]=index
        assert err<1e-9,(index,key,err)
        minimum=min(minimum,float(vector.min()))
        maximum=max(maximum,float(vector.max()))
    assert np.max(np.abs(np.array(actual['reflectance'])+actual['transmittance']+actual['absorptance']-1))<1e-14
assert minimum>=-1e-10 and maximum<=1+1e-10
assert js['rejected']==40
e1_relative=float(np.max(np.abs(np.array(js['e1'])-exp1(xs))/np.maximum(exp1(xs),1e-300)))
assert e1_relative<1e-12
report={'passed':True,'date':datetime.now(timezone.utc).date().isoformat(),'reference':'../prospect.py','cases':len(cases),'crop_cases':len(crop_cases),'bands_per_case':2101,'spectral_values_compared':len(cases)*2101*3,'seed':20261130,'max_absolute_error':max_error,'worst_case_index':worst_case,'tolerance_absolute':1e-9,'output_min':minimum,'output_max':maximum,'e1_values_compared':len(xs),'e1_max_relative_error':e1_relative,'invalid_inputs_rejected':js['rejected'],'provenance':metadata,'scope':'Numerical equivalence to local Python implementation; not experimental validation of real leaves.'}
(HERE/'validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k!='provenance'},indent=2))

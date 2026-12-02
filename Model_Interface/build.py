"""Build a portable HTML from the existing model's unchanged coefficients.

Usage: python build.py [--model-root /path/to/PyPROSPECT_PRO]
Default: the parent directory, independent of the working directory.
The browser needs only index.html. No Python or network is needed to open it.
"""
import argparse
import csv
import hashlib
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
default = HERE.parent
parser.add_argument('--model-root', type=Path, default=default)
args = parser.parse_args()
root = args.model_root.resolve()
fields = ['lambda','nrefrac','SAC_CHL','SAC_CAR','SAC_ANT','SAC_BROWN','SAC_EWT','SAC_PROT','SAC_CBC']
with (root/'dataSpec_PRO.txt').open() as stream:
    rows = [[float(r[f]) for f in fields] for r in csv.DictReader(stream, delimiter='\t')]
assert len(rows) == 2101 and [r[0] for r in rows] == list(range(400,2501))
sha = lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
constraints_path = HERE/'constraints.json'
constraints = json.loads(constraints_path.read_text())
meta = {
    'interface_version':'1.3.0', 'model':'PROSPECT-PRO', 'created':'2026-12-02',
    'coefficient_file':'../dataSpec_PRO.txt', 'coefficient_sha256':sha(root/'dataSpec_PRO.txt'),
    'python_reference':'../prospect.py', 'python_reference_sha256':sha(root/'prospect.py'),
    'javascript_sha256':sha(HERE/'model.js'), 'license':'GPL-3.0-only',
    'wavelength_nm':{'start':400,'end':2500,'step':1,'count':2101}, 'alpha_degrees':40,
    'units':{'N':'1','Cab':'ug/cm2','Car':'ug/cm2','Ant':'ug/cm2','Cbrown':'arbitrary','Cw':'cm','Cprot':'g/cm2','Ccbc':'g/cm2'},
    'constraints_file':'constraints.json', 'constraints_version':constraints['version'],
    'constraints_sha256':sha(constraints_path),
    'optical_output_unit':'fraction', 'output_kind':'simulated',
    'references':['https://doi.org/10.1016/j.rse.2020.112173','https://doi.org/10.21105/joss.06027','https://jbferet.gitlab.io/prospect/articles/prospect.html'],
    'coefficient_columns':fields,
}
html = (HERE/'interface.template.html').read_text()
for marker, data in {'__CROP_CONSTRAINTS__':json.dumps(constraints,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'), '__MODEL_SOURCE__':(HERE/'model.js').read_text(), '__APP_SOURCE__':(HERE/'app.js').read_text(), '__OPTICAL_DATA__':json.dumps(rows,separators=(',',':')), '__PROVENANCE__':json.dumps(meta,ensure_ascii=False,separators=(',',':')), '__LICENSE_TEXT__':(root/'LICENSE').read_text()}.items():
    assert html.count(marker)==1, marker
    html=html.replace(marker,data)
(HERE/'index.html').write_text(html)
(HERE/'provenance.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
(HERE/'LICENSE').write_bytes((root/'LICENSE').read_bytes())
print(f'index.html: {len(html.encode()):,} bytes; {len(rows)} wavelengths; coefficient SHA-256 {meta["coefficient_sha256"]}')

/* SPDX-License-Identifier: GPL-3.0-only
 * PROSPECT-PRO: JavaScript port of ../prospect.py (Féret & de Boissieu).
 * Same optical constants, Fresnel interfaces, internal transmission and Stokes stack.
 * E1 uses its convergent power series (x <= 1) and a continued fraction (x > 1).
 * No fitted spectral curves, interpolation or third-party runtime dependencies.
 */
'use strict';
const ProspectModel = (() => {
  const defaults = {N:1.5, Cab:40, Car:8, Ant:0, Cbrown:0, Cw:0.01, Cprot:0.001, Ccbc:0.009};
  const definitions = [
    {key:'N', name:'Leaf structure', unit:'dimensionless', min:1, max:3, step:0.01, digits:2, group:'Structure', hint:'Effective number of layers. N is not chemical nitrogen.'},
    {key:'Cab', name:'Chlorophyll a + b', unit:'µg/cm²', min:0, max:100, step:0.5, digits:1, group:'Pigments', hint:'Chlorophyll content per unit leaf area.'},
    {key:'Car', name:'Carotenoids', unit:'µg/cm²', min:0, max:30, step:0.1, digits:1, group:'Pigments', hint:'Carotenoid content per unit leaf area.'},
    {key:'Ant', name:'Anthocyanins', unit:'µg/cm²', min:0, max:40, step:0.1, digits:1, group:'Pigments', hint:'Anthocyanin content per unit leaf area.'},
    {key:'Cbrown', name:'Brown pigments', unit:'arbitrary units', min:0, max:1, step:0.01, digits:2, group:'Pigments', hint:'Brown pigment absorption parameter; not a mass.'},
    {key:'Cw', name:'Equivalent water thickness', unit:'cm', min:0, max:0.06, step:0.0001, digits:4, group:'Water and dry matter', hint:'EWT: water volume per unit leaf area, expressed as a thickness.'},
    {key:'Cprot', name:'Proteins', unit:'g/cm²', min:0, max:0.005, step:0.00005, digits:5, group:'Water and dry matter', hint:'Protein mass per unit leaf area; not equivalent to total nitrogen.'},
    {key:'Ccbc', name:'Other carbon-based constituents', unit:'g/cm²', min:0, max:0.03, step:0.0001, digits:4, group:'Water and dry matter', hint:'CBC: non-protein carbon-based constituents, combined in one parameter.'}
  ];
  function e1(x) {
    if(x===0) return Infinity;
    if(x<0 || !Number.isFinite(x)) throw new Error('E1 requires a positive, finite x.');
    if(x<=1) {
      let term=-x, sum=term;
      for(let k=2;k<200;k++) { term*=-x/k; const delta=term/k; sum+=delta; if(Math.abs(delta)<1e-17) break; }
      return -0.5772156649015328606-Math.log(x)-sum;
    }
    let b=x+1, c=1e300, d=1/b, h=d;
    for(let i=1;i<300;i++) {
      const a=-i*i; b+=2; d=a*d+b; if(Math.abs(d)<1e-300) d=1e-300;
      c=b+a/c; if(Math.abs(c)<1e-300) c=1e-300; d=1/d;
      const delta=c*d; h*=delta; if(Math.abs(delta-1)<2e-15) break;
    }
    return h*Math.exp(-x);
  }
  function tav(n,angle) {
    const alpha=angle*Math.PI/180, s=Math.sin(alpha), c=Math.cos(alpha);
    const n2=n*n, np=n2+1, nm=n2-1, A=(n+1)**2/2, K=-(nm**2)/4;
    const B=np/2-s*s+c*Math.sqrt(n2-s*s);
    const Fs=v=>K*K/(6*v**3)+K/v-v/2;
    const qA=2*np*A-nm*nm, qB=2*np*B-nm*nm;
    const Tp=-2*n2*(B-A)/(np*np)-2*n2*np*Math.log(B/A)/(nm*nm)+n2*(1/B-1/A)/2
      +16*n2*n2*(n2*n2+1)*Math.log(qB/qA)/(np**3*nm*nm)+16*n2**3*(1/qB-1/qA)/(np**3);
    return (Fs(B)-Fs(A)+Tp)/(2*s*s);
  }
  function create(rows) {
    if(rows.length!==2101 || rows.some((r,i)=>r[0]!==400+i || r.length!==9 || r.some(v=>!Number.isFinite(v)))) throw new Error('Incomplete optical coefficient table.');
    const interfaces=rows.map(row=>[tav(row[1],40),tav(row[1],90)]);
    function run(p) {
      for(const def of definitions) if(!Number.isFinite(p[def.key]) || p[def.key]<def.min || p[def.key]>def.max)
        throw new Error(`${def.name}: enter a value between ${def.min} and ${def.max} ${def.unit}.`);
      const result={wavelength_nm:[], reflectance:[], transmittance:[], absorptance:[]};
      rows.forEach((row,i)=>{
        const [wl,n,...sac]=row;
        let k=0; for(let j=0;j<7;j++) k+=p[definitions[j+1].key]*sac[j]; k/=p.N;
        const tau=k===0?1:(1-k)*Math.exp(-k)+k*k*e1(k);
        const [ta,t12]=interfaces[i], t21=t12/(n*n), r21=1-t21;
        const denom=1-r21*r21*tau*tau;
        const Ta=ta*tau*t21/denom, Ra=1-ta+r21*tau*Ta;
        const t=t12*tau*t21/denom, r=1-t12+r21*tau*t;
        const D=Math.sqrt(Math.max((1+r+t)*(1+r-t)*(1-r+t)*(1-r-t),0));
        const a=(1+r*r-t*t+D)/(2*r), ib=2*t/(1-r*r+t*t+D), power=ib**(p.N-1);
        let Rs,Ts;
        if(r+t>=1-1e-14) {Ts=t/(t+(p.N-1)*r);Rs=1-Ts;}
        else {Rs=a*(1-power*power)/(a*a-power*power);Ts=power*(a*a-1)/(a*a-power*power);}
        const denominator=1-Rs*r, R=Ra+Ta*Rs*t/denominator, T=Ta*Ts/denominator, A=1-R-T;
        if(![R,T,A].every(v=>Number.isFinite(v) && v>=-1e-10 && v<=1+1e-10)) throw new Error('Numerical result outside the physical range.');
        result.wavelength_nm.push(wl); result.reflectance.push(R); result.transmittance.push(T); result.absorptance.push(A);
      });
      return result;
    }
    return {run};
  }
  return {create,defaults,definitions,e1,tav};
})();
if(typeof module!=='undefined') module.exports=ProspectModel;

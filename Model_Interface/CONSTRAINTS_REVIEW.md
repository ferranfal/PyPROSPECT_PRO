# Crop prior review — 2 December 2026

`constraints.json`, version **2026-12-02.v2**, supplies source-scoped exploration profiles. It corrects zero chlorophyll/carotenoid presets and removes several unsupported extensions. It is **not a validated joint distribution for research LUT generation**. Sources, units and evidence types are recorded per trait in the JSON and displayed in the explorer.

## Origin and historical use

The explorer initially copied version `2026-12-01.v1` unchanged. The zero pigment limits already existed in that file. Maize/soybean used published broad simulation domains; wheat/grapevine also included analyst extensions or generic fallbacks. Rendering all minima simultaneously made those choices particularly visible.

A read-only audit of the five existing doctoral LUT parameter files and their run records confirmed 10,000 rows per crop and the same original constraints SHA-256:

`c290e027e10a6c50072540c20b0a7b08b444f645b5489cc0c32de6f8edc57e65`

There were no exactly zero Cab/Car draws in those uniformly sampled LUTs. Cab below 5 µg/cm² occurred in 577 maize, 577 wheat, 619 grapevine and 577 soybean rows; citrus had none. These counts describe the old samples, not a diagnosis of prediction error. The explorer's all-minimum corner is also different from a random LUT draw.

The [original JSON](constraints_history/2026-12-01.v1.json) is archived byte-for-byte. Existing simulations, fitted models, predictions, analyses and slides were not regenerated or edited. Historical synthetic results still refer to that original configuration. Changing this file affects future runs; it does not retroactively repair earlier results. Empirical analyses must be assessed separately from analyses trained on the synthetic LUTs.

## Revised optical profiles

Cab and Car are in µg/cm²; Cw is equivalent water thickness in cm; LMA is total dry mass per area in g/cm². Equal endpoints denote a fixed prior.

| Crop | Nstruct | Cab | Car | Ant | Cbrown | Cw | LMA |
|---|---|---|---|---|---|---|---|
| Maize | 1.2–2.6 | 19.5–83 | 4–16 | 0–2 | 0 | 0.001–0.05 | 0.001–0.02 |
| Wheat | 1–2 | 13.8–83.8 | 3.6–13.6 | 1 | 0 | 0.005–0.02 | 0.0015–0.003 |
| Citrus | 1–2 | 30–85 | 10 | 0 | 0 | 0.01–0.03 | 0.01–0.02 |
| Grapevine | 1.6–1.8 | 22.07–73.23 | 4–14 | 0–2 | 0 | 0.00886–0.02774 | 0.003509–0.01183 |
| Soybean | 1.61–2.96 | 8.49–114.501 | 1.391–18.098 | 0–2 | 0 | 0.001–0.05 | 0.001–0.02 |

### Maize

[Berger et al. (2018), Table 1](https://doi.org/10.3390/rs10122063) reports maize LCC 19.5–83 (n=169), whereas Table 2 uses 0–85 for simulation. The observed range now supplies Cab. The same paper's Nstruct, Ant, Cw and LMA priors are retained; water/dry-matter ranges remain broad exploration settings. [Yan et al. (2023), Table 2](https://doi.org/10.3390/s23229121) supplies the positive Car prior 4–16. This profile assembles separate studies, without assuming joint observations or importing their canopy parameters.

### Wheat

[Ren et al. (2021), Table 1, p. 4](https://doi.org/10.1016/j.jag.2021.102384) supplies the exact sensitivity settings above, including Ant=1 and Cm=0.0015–0.003. The former Cab=0–85, Car=0–20, Nstruct=1–2.5 and LMA=0.001–0.01 extensions are removed. These published settings concern wheat yellow-rust work; they are not measured limits for every wheat experiment. Cm is transferred as total LMA and partitioned into protein and CBC using the existing formula.

### Citrus

[The Murcott study (2025), Table 1](https://doi.org/10.1016/j.jafr.2025.102431) supplies the unchanged optical values. Car=10 is a fixed prior, not evidence that carotenoids have no variability. Its Cw and Cm column labels say µg/cm², inconsistent with the model's conventions. The retained interpretation uses cm and g/cm² respectively; **author confirmation is still needed**. Ant=0 remains an explicit assumption. This profile must not be presented as a validated envelope for all Citrus taxa.

### Grapevine

[Farajpoor et al. (2025), Table 1](https://doi.org/10.1016/j.plaphe.2025.100142) supplies measured Cab, EWT and LMA extrema. EWT 8.86–27.74 mg/cm² becomes 0.00886–0.02774 cm at water density 1 g/cm³; LMA 35.09–118.3 g/m² becomes 0.003509–0.01183 g/cm². Model-imputed pigments are not treated as chemical measurements. [Zarco-Tejada et al. (2013), Table 2](https://doi.org/10.1016/j.agrformet.2012.12.013) supplies Nstruct=1.6–1.8 and Car=4–14 as simulation priors from a different vineyard study. Ant=0–2 remains a generic, unvalidated fallback.

### Soybean

[Oliveira et al. (2025), Table 2](https://doi.org/10.3390/rs17203409) reports extracted pigments in a controlled water-deficit experiment: Cab 84.90–1145.01 and Car 13.91–180.98 mg/m². Multiplying by 0.1 gives the units above. Its 264 analyses comprise three technical replicates for each of 88 plants, not 264 independent plants. These are source-specific marginal extrema, without a recovered joint distribution. [Boren et al. (2019), Table 2](https://doi.org/10.3390/rs11101236) supplies soybean Nstruct=1.61–2.96 from inversions, not anatomical measurements. Broad water/LMA and Ant priors remain from Berger. Dhanapal's carotenoid BLUP means were not adopted as individual-leaf extrema.

## Derived traits and remaining limitations

All nitrogen screening values and source overrides are unchanged. This optical review does not certify those screens. The existing generic protein/N factor `f=4.43` is also retained. With `n` expressed as percent dry-mass nitrogen:

```text
Cprot = f * n / 100 * LMA
Ccbc  = LMA - Cprot
```

Cprot/Ccbc bounds are recomputed from the retained nitrogen bounds and revised LMA. Their marginal extrema are:

```text
Cprot_min = f * n_min / 100 * LMA_min
Cprot_max = f * n_max / 100 * LMA_max
Ccbc_min  = (1 - f * n_max / 100) * LMA_min
Ccbc_max  = (1 - f * n_min / 100) * LMA_max
```

Consequently, all-minimum/all-maximum protein and CBC inputs need not sum to an allowed LMA. The explorer deliberately displays the entered marginal corner values without silently adjusting them; these corners are not validated leaf samples or a spectral envelope. Selecting positive pigments fixes the pigment-free crop presets but does not validate every trait combination.

Zero remains allowed for anthocyanin/brown-pigment assumptions and in the custom sensitivity domain. A mathematical zero-absorption test is different from a representative green crop leaf. No positive lower bound was invented for every constituent.

Before generating replacement research LUTs, resolve the source/phenology scope, water/dry-matter uncertainty, joint trait distributions and optical measurement geometry. The historical independent-uniform sampling settings remain in the JSON for compatibility; the pipeline does not enforce the new review-status metadata. No replacement LUTs or models were produced in this revision.

## Maintenance

Keep this JSON identical in PyPROSPECT PRO and the doctoral project. Change the version when changing priors, preserve the previous file and record its hash. Rebuild the standalone HTML and run the numerical and browser checks. Mathematical equivalence between Python and JavaScript is separate from experimental or biological validation.

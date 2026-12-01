# PROSPECT-PRO · Spectral explorer

[Open the public explorer](https://ferranfal.github.io/PyPROSPECT_PRO/), or open **index.html** in a current desktop browser. You can copy that single HTML file to another computer: it includes the code, styles, coefficients, and license. No Python, installation, server, or Internet connection is required for calculations.

## Use

1. In **Leaf traits**, choose **Custom spectrum**, a crop (Maize, Wheat, Citrus, Grapevine, Soybean), or a previously saved scenario. Trait headings use the PROSPECT parameter keys; their meanings appear below.
2. A crop opens in **Interval** mode: each trait has editable **Minimum** and **Maximum** fields and sliders, initialized from `constraints.json`. The two curves use all minimum inputs and all maximum inputs respectively. Fixed priors have equal bounds.
3. Switch to **Absolute value** for one editable curve. Crop starting values are interval midpoints. Switching modes retains your current values in each editor; choosing a crop again reloads its priors. **Custom spectrum** starts with the original illustrative values and also supports intervals.
4. **Save spectra** saves the two interval curves together; **Save spectrum** saves the single current curve. Saved curves remain fixed when you edit values, switch modes or select another crop. For example, save a wheat interval, then select **Absolute value** and adjust its traits to compare against the saved pair.
5. Save up to eight spectra (an interval occupies two slots). Use **Edit** or the **Saved scenarios** section of the selector to restore a saved scenario as an editable copy. Its saved curves stay unchanged. The × removes that saved scenario, including both curves of an interval.
6. **Reset traits** reloads the current crop/custom preset in the current mode and retains saved comparisons. **Reset plot** clears all saved scenarios, restores the custom single-value example, and returns to 400–2500 nm.
7. Select R/T/A outputs: color identifies the spectrum and line style identifies the output (R solid, T dashed, A dotted). Click the plot or enter a wavelength to inspect each live curve. Single-value differences are relative to the first remaining saved curve, identified by name.
8. Download the spectra as CSV or the vector plot as SVG. Invalid, missing, out-of-prior or reversed bounds fade the last valid plot and block saving/exporting until corrected.

Saved spectra are lost when you close or reload the page; export them first if needed. The custom defaults are an illustrative example with no assigned species, not a measured leaf. Crop ranges are simulation priors, operational envelopes, generic fallbacks or derived constraints as recorded in the JSON; they are not established physiological limits or measured distributions. The two interval curves are **corner scenarios, not a spectral envelope**. They need not bracket every possible spectrum within the parameter intervals.

## Crop constraints

`constraints.json` is an unchanged copy of the doctoral project's `A2_leaf_optical/constraints.json`, version `2026-12-01.v1`. It is the only doctoral source file imported. Its original evidence descriptions, references, units, nitrogen review settings and simulation settings remain intact for traceability. The explorer reads only the eight PROSPECT marginal priors; `Nstruct` maps to the structural parameter `N`. It does not run nitrogen screening, convert nitrogen into protein, sample a LUT, train a model, or enforce the JSON's joint LMA/nitrogen restrictions. Combining all protein/CBC minima or maxima can violate those joint assumptions.

Crop controls use the exact JSON bounds, without clipping or rounding the imported values. The custom browser domain covers both the original exploration domain and the imported priors; in this version, the protein maximum therefore expands from 0.005 to 0.006645 g/cm². The Python API, `model.js`, model equations and optical coefficients are unchanged. **Crop priors and sources** in the trait panel exposes the evidence for the selected crop.

The builder embeds the complete JSON in `index.html` and records its version and SHA-256 in `provenance.json`. Updating the JSON and rebuilding is enough to update the presets; neither a network request nor access to the doctoral project is needed at runtime.

The following table describes the custom exploration domain; each crop uses its narrower imported priors.

| Input | Model unit | Interface range |
|---|---|---|
| N, structure | Dimensionless | 1–3 |
| Cab, chlorophyll a+b | µg/cm² | 0–100 |
| Car, carotenoids | µg/cm² | 0–30 |
| Ant, anthocyanins | µg/cm² | 0–40 |
| Cbrown, brown pigments | Arbitrary units | 0–1 |
| Cw, equivalent water thickness | cm | 0–0.06 |
| Cprot, proteins | g/cm² | 0–0.006645 |
| Ccbc, non-protein carbon-based constituents | g/cm² | 0–0.03 |

N is not chemical nitrogen and is not converted into protein. Dry matter is Cprot + Ccbc, without a second dry-matter absorption term. 1 g/cm² = 10,000 g/m²; 1 cm of equivalent water thickness = 10 mm.

The model calculates leaf optics with hemispherical output and effective input-angle limit α = 40°, as in `../prospect.py`. It does not represent an ASD clip, a canopy, or a species-specific measured spectrum. Changing Cw does not reproduce all effects of drying. A 1 nm step is not an instrument's optical resolution. Absorptance is the absorbed fraction (1 − R − T), not logarithmic absorbance.

## Exports

- **CSV:** one row per scenario and wavelength, with all three outputs as fractions, the eight parameters with units in the headers, α, the model name, the coefficient SHA-256, crop key, mode, endpoint, and constraints version/SHA-256. Both live interval curves and every saved curve are exported. Includes all 2101 wavelengths even if only one region or output is visible. Rows are not independent observations.
- **SVG:** the selected view, axes, output legend, spectrum colors, parameters, and metadata.

## Calculation and verification

`model.js` ports `../prospect.py`: combined absorption, E₁, Fresnel interfaces, the single layer, and the Stokes stack, including the zero-absorption limit. Coefficients come from `../dataSpec_PRO.txt`. `SAC_LMA` is not used by the PRO calculation; `SAC_PROT` and `SAC_CBC` are used instead.

`validation.json` records numerical comparison with Python: 152 cases, 2101 wavelengths, and three outputs (958,056 values), including zeros, extremes, tiny contents, non-integer layers, and 100 random cases with a fixed seed, plus the minimum, maximum and midpoint scenario of each of the five crops. The tolerance is 10⁻⁹. Verification also compares 500 E₁ values with SciPy and checks rejection of non-finite or out-of-range browser inputs. This establishes equivalence to the Python implementation, not experimental validation against measured leaves.

From the repository root:

```sh
python Model_Interface/build.py
python Model_Interface/verify.py
```

These development tasks require Python; verification additionally requires NumPy, SciPy, pandas, and Node.js. `build.py` uses only the standard library. None is needed to open the HTML. Paths resolve relative to the project, or to an explicit `--model-root /path/to/PyPROSPECT_PRO`. Use `verify.py --node /path/to/node` to select an executable.

Optional browser regression checks require the `playwright` Node package and an installed Chromium browser:

```sh
node Model_Interface/verify_interface.cjs --browser /path/to/chrome --output /tmp/prospect-ui-checks
```

The checks open the standalone file with networking disabled and exercise crop bounds, mode changes, saved snapshots, invalid inputs, native CSV/SVG downloads and responsive layouts. The output folder receives screenshots, exports and a JSON report. These optional browser tests are separate from the existing GitHub Actions numerical checks.

Maintenance files: `interface.template.html`, `app.js`, `model.js`, `build.py`, `verify.py`, `verify_interface.cjs`, `constraints.json`, `provenance.json`, `validation.json`, and `UI_CHECKS.txt`. Hashes identify the precise Python source, JavaScript model, and coefficient table, independently of Git state.

## References and license

- Féret, Berger, de Boissieu, and Malenovský (2021), PROSPECT-PRO: https://doi.org/10.1016/j.rse.2020.112173
- Féret and de Boissieu (2024), prospect package: https://doi.org/10.21105/joss.06027
- Official documentation: https://jbferet.gitlab.io/prospect/articles/prospect.html
- [Mathematical guide](../math.md).

GPL-3.0-only, following the implementation adapted from Jean-Baptiste Féret and Florian de Boissieu. The complete LICENSE is preserved and embedded in the HTML. Interface 1.2.0, December 2, 2026.

# PROSPECT-PRO · Spectral explorer

[Open the public explorer](https://ferranfal.github.io/PyPROSPECT_PRO/), or open **index.html** in a current desktop browser. You can copy that single HTML file to another computer: it includes the code, styles, coefficients, and license. No Python, installation, server, or Internet connection is required for calculations.

## Use

1. In **Leaf traits**, choose **Custom spectrum**, a crop (Maize, Wheat, Citrus, Grapevine, Soybean), or a previously saved scenario. Trait headings use the PROSPECT parameter keys; their meanings appear below.
2. A crop opens in **Interval** mode: each trait has editable **Minimum** and **Maximum** fields and sliders, initialized from `constraints.json`. The two curves use all minimum inputs and all maximum inputs respectively. Fixed priors have equal bounds.
3. Switch to **Absolute value** for one editable curve. Crop starting values are interval midpoints. Switching modes retains your current values in each editor; choosing a crop again reloads its priors. **Custom spectrum** starts with the original illustrative values and also supports intervals.
4. **Save spectra** saves the two interval curves together; **Save spectrum** saves the single current curve. Saved curves remain fixed when you edit values, switch modes or select another crop. For example, save a wheat interval, then select **Absolute value** and adjust its traits to compare against the saved pair.
5. Save up to eight spectra (an interval occupies two slots). Use **Edit** or the **Saved scenarios** section of the selector to restore a saved scenario as an editable copy. Its saved curves stay unchanged. The × removes that saved scenario, including both curves of an interval.
6. **Reset traits** reloads the current crop/custom preset in the current mode and retains saved comparisons. **Reset plot** clears saved scenarios and coefficient overlays, restores the custom single-value example, and returns to 400–2500 nm.
7. Select R/T/A outputs: color identifies the spectrum and line style identifies the output (R solid, T dashed, A dotted). Hover or tap the plot to read every visible live/saved curve and absorption coefficient at that wavelength. You can also enter a wavelength or use its slider; **Values at … nm** provides the same full readout below the plot. Single-value differences are relative to the first remaining saved curve, identified by name.
8. Download the spectra as CSV or the vector plot as SVG. Invalid, missing, out-of-prior or reversed bounds fade the last valid plot and block saving/exporting until corrected.

Open **Absorption coefficients** below the **Leaf traits** heading to select chlorophyll a+b, carotenoids, anthocyanins, brown pigments, water, proteins or CBC. **All** selects/deselects the seven constituents; uncheck an individual item or use its legend × to hide it. These are continuous curves from the existing optical table and do not change with leaf parameters. You can hide all R/T/A outputs while coefficients are visible.

Coefficients use the **right axis**, independently of the R/T/A percent/fraction selector. The default **Normalized to each peak** plots K divided by its own maximum over the full 400–2500 nm range, including when a spectral region is selected. This compares spectral shapes; it does not compare absolute absorption strengths. **Original coefficients** plots the original K values on a shared right axis. Units differ (cm²/µg for pigments, cm⁻¹ for water, cm²/g for protein/CBC, inverse arbitrary units for brown pigments), so only coefficients with the same unit have directly comparable magnitudes. Hover always reports the original K and its unit. K is a constituent absorption coefficient, not reflectance, leaf absorptance or logarithmic absorbance. The unused `SAC_LMA` column is not an extra PRO constituent.

Saved spectra are lost when you close or reload the page; export them first if needed. The custom defaults are an illustrative example with no assigned species, not a measured leaf. Crop ranges are simulation priors, operational envelopes, generic fallbacks or derived constraints as recorded in the JSON; they are not established physiological limits or measured distributions. The two interval curves are **corner scenarios, not a spectral envelope**. They need not bracket every possible spectrum within the parameter intervals.

## Crop constraints

`constraints.json` is synchronized with the doctoral project's `A2_leaf_optical/constraints.json`, version `2026-12-02.v2`. It is the only doctoral configuration imported. The [source review](CONSTRAINTS_REVIEW.md) documents corrected pigment bounds, removed analyst extensions and remaining uncertainty. The [original version](constraints_history/2026-12-01.v1.json) is archived unchanged for historical reproducibility. Existing doctoral simulations and analyses have not been regenerated.

The explorer reads the eight PROSPECT marginal priors; `Nstruct` maps to `N`. It does not screen nitrogen, sample a LUT, train a model or enforce joint LMA/nitrogen restrictions. Combining all protein/CBC minima or maxima can violate those joint assumptions. Positive crop pigment bounds do not certify every parameter combination as a real leaf.

Controls use the exact JSON bounds without rounding or clipping. **Crop priors and sources** displays evidence types, units and references. Each profile has a visible scope note. The custom exploration domain covers the imported priors, including soybean Cab up to 114.501 µg/cm² and Cprot up to 0.006645 g/cm². Zeros remain available in custom sensitivity experiments. The Python API, `model.js`, model equations and optical coefficients are unchanged.

The builder embeds the complete JSON in `index.html` and records its version and SHA-256 in `provenance.json`. Updating the JSON and rebuilding is enough to update the presets; neither a network request nor access to the doctoral project is needed at runtime.

The following table describes the custom exploration domain; each crop uses its narrower imported priors.

| Input | Model unit | Interface range |
|---|---|---|
| N, structure | Dimensionless | 1–3 |
| Cab, chlorophyll a+b | µg/cm² | 0–114.501 |
| Car, carotenoids | µg/cm² | 0–30 |
| Ant, anthocyanins | µg/cm² | 0–40 |
| Cbrown, brown pigments | Arbitrary units | 0–1 |
| Cw, equivalent water thickness | cm | 0–0.06 |
| Cprot, proteins | g/cm² | 0–0.006645 |
| Ccbc, non-protein carbon-based constituents | g/cm² | 0–0.03 |

N is not chemical nitrogen and is not converted into protein. Dry matter is Cprot + Ccbc, without a second dry-matter absorption term. 1 g/cm² = 10,000 g/m²; 1 cm of equivalent water thickness = 10 mm.

The model calculates leaf optics with hemispherical output and effective input-angle limit α = 40°, as in `../prospect.py`. It does not represent an ASD clip, a canopy, or a species-specific measured spectrum. Changing Cw does not reproduce all effects of drying. A 1 nm step is not an instrument's optical resolution. Absorptance is the absorbed fraction (1 − R − T), not logarithmic absorbance.

## Exports

- **CSV:** one row per scenario and wavelength, with all three outputs as fractions, the eight parameters with units in the headers, α, the model name, the coefficient SHA-256, crop key, mode, endpoint, and constraints version/SHA-256. Both live interval curves and every saved curve are exported. Selected coefficients are appended as `K_<parameter>_<unit>` columns in their original units, repeated unchanged for each scenario. Includes all 2101 wavelengths even if only one region or output is visible. Rows are not independent observations.
- **SVG:** the selected view, both axes when coefficients are visible, output/coefficient legends, spectrum colors, parameters, and metadata. Coefficient metadata includes source column, original unit, full-range peak, and display scale.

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

The checks open the standalone file with networking disabled and exercise crop bounds, mode changes, saved snapshots, invalid inputs, native CSV/SVG downloads, coefficient selection/scales, hover values and responsive layouts. Exported coefficients are checked against the embedded table at every wavelength. Cursor checks include spectral-region endpoints and a horizontally scrolled mobile plot. The output folder receives screenshots, exports and a JSON report. These optional browser tests are separate from the existing GitHub Actions numerical checks.

Maintenance files: `interface.template.html`, `app.js`, `model.js`, `build.py`, `verify.py`, `verify_interface.cjs`, `constraints.json`, `provenance.json`, `validation.json`, and `UI_CHECKS.txt`. Hashes identify the precise Python source, JavaScript model, and coefficient table, independently of Git state.

## References and license

- Féret, Berger, de Boissieu, and Malenovský (2021), PROSPECT-PRO: https://doi.org/10.1016/j.rse.2020.112173
- Féret and de Boissieu (2024), prospect package: https://doi.org/10.21105/joss.06027
- Official documentation: https://jbferet.gitlab.io/prospect/articles/prospect.html
- [Mathematical guide](../math.md).

GPL-3.0-only, following the implementation adapted from Jean-Baptiste Féret and Florian de Boissieu. The complete LICENSE is preserved and embedded in the HTML. Interface 1.3.0, December 2, 2026.

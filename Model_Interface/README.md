# PROSPECT-PRO · Spectral explorer

[Open the public explorer](https://ferranfal.github.io/PyPROSPECT_PRO/), or open **index.html** in a current desktop browser. You can copy that single HTML file to another computer: it includes the code, styles, coefficients, and license. No Python, installation, server, or Internet connection is required for calculations.

## Use

1. Adjust a trait with its slider or enter a value in the number field.
2. Select **Save spectrum** to keep the current curve with its own color. The green curve remains editable.
3. Change protein, chlorophyll, or another trait. The new spectrum appears alongside the saved curves. Repeat **Save spectrum** to compare more scenarios.
4. Save up to eight spectra. The × on a legend entry removes that spectrum; hovering over an entry shows its parameters and units.
5. **Reset plot** clears all saved spectra, restores the default traits, and returns to 400–2500 nm. **Defaults**, in the trait panel, restores only the parameters and retains comparisons.
6. Select R/T/A outputs: color identifies the spectrum and line style identifies the output (R solid, T dashed, A dotted).
7. Click the plot or enter a wavelength to inspect R/T/A for the current spectrum. Differences are relative to the first remaining saved spectrum, identified by name.
8. Download the spectra as CSV or the vector plot as SVG.

Saved spectra are lost when you close or reload the page; export them first if needed. The default values are an illustrative example with no assigned species, not a measured leaf. Control limits are exploration choices, not a universally valid biological domain.

| Input | Model unit | Interface range |
|---|---|---|
| N, structure | Dimensionless | 1–3 |
| Cab, chlorophyll a+b | µg/cm² | 0–100 |
| Car, carotenoids | µg/cm² | 0–30 |
| Ant, anthocyanins | µg/cm² | 0–40 |
| Cbrown, brown pigments | Arbitrary units | 0–1 |
| Cw, equivalent water thickness | cm | 0–0.06 |
| Cprot, proteins | g/cm² | 0–0.005 |
| Ccbc, non-protein carbon-based constituents | g/cm² | 0–0.03 |

N is not chemical nitrogen and is not converted into protein. Dry matter is Cprot + Ccbc, without a second dry-matter absorption term. 1 g/cm² = 10,000 g/m²; 1 cm of equivalent water thickness = 10 mm.

The model calculates leaf optics with hemispherical output and effective input-angle limit α = 40°, as in `../prospect.py`. It does not represent an ASD clip, a canopy, or a species-specific measured spectrum. Changing Cw does not reproduce all effects of drying. A 1 nm step is not an instrument's optical resolution. Absorptance is the absorbed fraction (1 − R − T), not logarithmic absorbance.

## Exports

- **CSV:** one row per scenario and wavelength, with all three outputs as fractions, the eight parameters with units in the headers, α, the model name, and the coefficient SHA-256. Includes all 2101 wavelengths even if only one region or output is visible. Rows are not independent observations.
- **SVG:** the selected view, axes, output legend, spectrum colors, parameters, and metadata.

## Calculation and verification

`model.js` ports `../prospect.py`: combined absorption, E₁, Fresnel interfaces, the single layer, and the Stokes stack, including the zero-absorption limit. Coefficients come from `../dataSpec_PRO.txt`. `SAC_LMA` is not used by the PRO calculation; `SAC_PROT` and `SAC_CBC` are used instead.

`validation.json` records numerical comparison with Python: 137 cases, 2101 wavelengths, and three outputs (863,511 values), including zeros, extremes, tiny contents, non-integer layers, and 100 random cases with a fixed seed. The tolerance is 10⁻⁹. Verification also compares 500 E₁ values with SciPy and checks rejection of non-finite or out-of-range browser inputs. This establishes equivalence to the Python implementation, not experimental validation against measured leaves.

From the repository root:

```sh
python Model_Interface/build.py
python Model_Interface/verify.py
```

These development tasks require Python; verification additionally requires NumPy, SciPy, pandas, and Node.js. `build.py` uses only the standard library. None is needed to open the HTML. Paths resolve relative to the project, or to an explicit `--model-root /path/to/PyPROSPECT_PRO`. Use `verify.py --node /path/to/node` to select an executable.

Maintenance files: `interface.template.html`, `app.js`, `model.js`, `build.py`, `verify.py`, `provenance.json`, `validation.json`, and `UI_CHECKS.txt`. Hashes identify the precise Python source, JavaScript model, and coefficient table, independently of Git state.

## References and license

- Féret, Berger, de Boissieu, and Malenovský (2021), PROSPECT-PRO: https://doi.org/10.1016/j.rse.2020.112173
- Féret and de Boissieu (2024), prospect package: https://doi.org/10.21105/joss.06027
- Official documentation: https://jbferet.gitlab.io/prospect/articles/prospect.html
- [Mathematical guide](../math.md).

GPL-3.0-only, following the implementation adapted from Jean-Baptiste Féret and Florian de Boissieu. The complete LICENSE is preserved and embedded in the HTML. Interface 1.1.0, December 1, 2026.

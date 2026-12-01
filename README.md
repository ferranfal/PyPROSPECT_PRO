# PyPROSPECT PRO

**Explore how leaf traits shape reflectance, transmittance, and absorptance.**

[Open the interactive spectral explorer](https://ferranfal.github.io/PyPROSPECT_PRO/) · [Mathematical guide](math.md) · [Interface guide](Model_Interface/README.md)

PyPROSPECT PRO contains a Python implementation of PROSPECT-PRO and an independent JavaScript port for interactive exploration. The browser dashboard runs entirely on your device: no account, Python installation, server-side calculation, or external JavaScript library is required.

## Interactive explorer

Open the [public website](https://ferranfal.github.io/PyPROSPECT_PRO/), or download [Model_Interface/index.html](https://github.com/ferranfal/PyPROSPECT_PRO/raw/refs/heads/main/Model_Interface/index.html) and open it in a current desktop browser. The HTML embeds the model, optical coefficients, styles, and GPL license, so the downloaded file also works offline. Reference and source-code links require Internet access.

- Adjust eight leaf parameters and see the spectrum update immediately; choose custom inputs or maize, wheat, citrus, grapevine and soybean priors.
- Switch between one absolute-value curve and two interval corner curves; save and reload scenarios for comparison.
- Save up to eight spectra and compare them with the current editable spectrum.
- Switch between reflectance, transmittance, and absorptance; inspect visible, NIR, or SWIR regions.
- Read values at a selected wavelength and export all spectra to CSV or the plot to SVG.

Saved spectra last for the current page session. Export a CSV before closing the page if you need to keep them.

## Python quick start

From the repository folder, use Python 3.11 or later:

```sh
python -m pip install -r requirements.txt
python example.py
```

```python
from prospect import Prospect

spectrum = Prospect(N=1.5, Cab=40, Cprot=0.001).forward()
print(spectrum)
```

A single-leaf result has 2101 rows, one per wavelength from 400 to 2500 nm, and columns `wavelength_nm`, `reflectance`, `transmittance`, and `absorptance`. These rows are spectral bands of one simulated leaf, not independent leaf samples.

### Lookup tables

```python
model = Prospect(
    N=(1, 3),
    Cab=(0, 80),
    n_samples=10_000,
    distribution="uniform",
    seed=42,
    reflectance=True,
    transmittance=False,
    absorbance=False,
)
lut = model.forward()
lut.to_csv("lut.csv", index=False)
```

Each parameter accepts a fixed value or a `(minimum, maximum)` pair. Parameters are sampled independently; the same seed reproduces the same samples. These illustrative ranges do not define a biologically valid distribution for any particular species.

`distribution` accepts `"uniform"`, `"normal"`, or `"loguniform"`. The normal is centered at the midpoint, has standard deviation equal to range width / 6, and is truncated to the range. Log-uniform sampling requires positive bounds for varying parameters. Supply finite values, ordered ranges, `N >= 1`, and nonnegative contents; the Python API expects the caller to choose valid inputs. The browser additionally enforces its documented control ranges.

With `n_samples`, `forward()` returns one row per simulated leaf. The first eight columns are `N`, `Cab`, `Car`, `Ant`, `Cbrown`, `Cw`, `Cprot`, and `Ccbc`, followed by spectral columns such as `reflectance_400` through `reflectance_2500`. Other selected outputs use `transmittance_` and `absorptance_` prefixes. For compatibility, the keyword `absorbance=True` selects **absorptance**, the fraction `1 - R - T`, not logarithmic absorbance.

The example above returns 10,000 rows and 2109 columns. Calculations use float64; LUT spectral columns use float32, processed in batches of 256 leaves by default. `model.forward(output_dir="my_lut")` writes spectral arrays, `parameters.csv`, and `wavelength_nm.npy` into a new folder and returns the complete DataFrame backed by those arrays. One million leaves require about 8.4 GB per spectral output, plus parameters and overhead. See [example_lut.py](example_lut.py).

## Parameters and interpretation

| Parameter | Meaning | Unit | Browser range |
|---|---|---|---|
| `N` | Effective leaf structure | Dimensionless | 1–3 |
| `Cab` | Chlorophyll a+b | µg/cm² | 0–100 |
| `Car` | Carotenoids | µg/cm² | 0–30 |
| `Ant` | Anthocyanins | µg/cm² | 0–40 |
| `Cbrown` | Brown pigment absorption parameter | Arbitrary units | 0–1 |
| `Cw` | Equivalent water thickness | cm | 0–0.06 |
| `Cprot` | Proteins | g/cm² | 0–0.006645 |
| `Ccbc` | Other carbon-based constituents | g/cm² | 0–0.03 |

`N` describes structure, not chemical nitrogen. Protein content is not inferred from nitrogen. Total dry matter is `Cprot + Ccbc`; it is not added as a second absorption term. Outputs are simulated leaf-scale hemispherical fractions with effective input-angle limit α = 40°. They do not represent a canopy or an ASD leaf-clip observation. Changing water alone does not reproduce every effect of leaf drying. A 1 nm sampling step is not an instrument's optical resolution.

The [mathematical guide](math.md) explains the equations, units, and a worked example with conceptual illustrations. Coefficients in [dataSpec_PRO.txt](dataSpec_PRO.txt) retain their original values and SHA-256 checksum `cb2da8cef652ef90e666aef302689936d4ddf817c7908484a3fd06e1467fd3a5`.

## Development and verification

```sh
python -m pip install -r requirements.txt
python Model_Interface/build.py
python Model_Interface/verify.py
```

The build uses only Python's standard library. Verification also needs NumPy, SciPy, pandas, and Node.js (20 or later); use `--node /path/to/node` if it is not on your PATH. Both scripts resolve the model relative to their location and accept `--model-root PATH` for an explicit alternative. No doctoral repository, private data, or local storage configuration is needed.

Verification compares the JavaScript and Python implementations across 152 cases, 2101 wavelengths, and three outputs (958,056 values), including 15 crop corner/midpoint cases, checks energy conservation and invalid browser inputs, and compares 500 exponential-integral values with SciPy. See [validation.json](Model_Interface/validation.json) for the numerical results and [UI_CHECKS.txt](Model_Interface/UI_CHECKS.txt) for browser checks and their limits. Agreement between implementations is not experimental validation against measured leaves.

Edit `interface.template.html`, `app.js`, and `model.js`, then rebuild; do not edit the generated `index.html` directly. The GitHub Actions workflow rebuilds and checks the explorer before publishing it on GitHub Pages. Pull requests run the same numerical checks without deploying. See [DEPLOYMENT.md](DEPLOYMENT.md) for setup and local preview.

## References and license

- Féret, Berger, de Boissieu, and Malenovský (2021), PROSPECT-PRO: [doi:10.1016/j.rse.2020.112173](https://doi.org/10.1016/j.rse.2020.112173).
- Féret and de Boissieu (2024), the `prospect` package: [doi:10.21105/joss.06027](https://doi.org/10.21105/joss.06027).
- [Official prospect documentation](https://jbferet.gitlab.io/prospect/articles/prospect.html).

The implementation is adapted from work by Jean-Baptiste Féret and Florian de Boissieu. Further source versions, references, and contributor credits are recorded in [math.md](math.md). Distributed under [GPL-3.0-only](LICENSE); the complete license is also embedded in the standalone HTML. This repository is an independent implementation and educational interface, not an official PROSPECT release.

# PyPROSPECT PRO

**A Python implementation of PROSPECT-PRO, a radiative transfer model at leaf scale.**

[Mathematical guide](math.md) · [Python examples](example.py) · [Interactive explorer](https://ferranfal.github.io/PyPROSPECT_PRO/)

## What is PROSPECT?

PROSPECT models how a leaf reflects, transmits and absorbs light from its structure and composition. It represents the leaf as a stack of effective optical layers. Light is scattered at interfaces and absorbed within those layers; the wavelength-dependent absorption depends on the amounts of pigments, water and dry constituents. The structural parameter `N` controls the effective layer stack. This physical model was introduced by [Jacquemoud and Baret (1990)](https://doi.org/10.1016/0034-4257(90)90100-Z).

PROSPECT-PRO separates total dry matter into proteins (`Cprot`) and other carbon-based constituents (`Ccbc`), alongside chlorophylls, carotenoids, anthocyanins and water. See [Féret et al. (2021)](https://doi.org/10.1016/j.rse.2020.112173) and the [official model documentation](https://jbferet.gitlab.io/prospect/articles/prospect.html).

This repository implements the **forward model**: supply leaf traits and obtain simulated reflectance, transmittance and absorptance over **400–2500 nm**, sampled every 1 nm. These fractions describe the outgoing and absorbed light, with `R + T + A = 1`. They can support sensitivity studies, controlled comparisons and synthetic lookup tables for research. Retrieving traits from measured spectra requires an additional inversion or estimation method; this package does not automatically infer leaf chemistry from observations.

The Python model is the core of the project. An independent JavaScript implementation provides an optional interactive explorer using the same optical coefficients. For the equations and a worked example, read the [mathematical guide](math.md).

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
    N=(1.2, 2),
    Cab=(20, 60),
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
| `Cab` | Chlorophyll a+b | µg/cm² | 0–114.501 |
| `Car` | Carotenoids | µg/cm² | 0–30 |
| `Ant` | Anthocyanins | µg/cm² | 0–40 |
| `Cbrown` | Brown pigment absorption parameter | Arbitrary units | 0–1 |
| `Cw` | Equivalent water thickness | cm | 0–0.06 |
| `Cprot` | Proteins | g/cm² | 0–0.006645 |
| `Ccbc` | Other carbon-based constituents | g/cm² | 0–0.03 |

`N` describes structure, not chemical nitrogen. Protein content is not inferred from nitrogen. Total dry matter is `Cprot + Ccbc`; it is not added as a second absorption term. Outputs are simulated leaf-scale hemispherical fractions with effective input-angle limit α = 40°. They do not represent a canopy or an ASD leaf-clip observation. Changing water alone does not reproduce every effect of leaf drying. A 1 nm sampling step is not an instrument's optical resolution.

The [mathematical guide](math.md) explains the equations, units, and a worked example with conceptual illustrations. Coefficients in [dataSpec_PRO.txt](dataSpec_PRO.txt) retain their original values and SHA-256 checksum `cb2da8cef652ef90e666aef302689936d4ddf817c7908484a3fd06e1467fd3a5`.

## Interactive explorer

Open the [public explorer](https://ferranfal.github.io/PyPROSPECT_PRO/), or download [Model_Interface/index.html](https://github.com/ferranfal/PyPROSPECT_PRO/raw/refs/heads/main/Model_Interface/index.html) and open it in a desktop browser. The standalone HTML embeds the model, coefficients, styles and license and calculates offline.

- Adjust the eight inputs using custom values or literature profiles for maize, wheat, citrus, grapevine and soybean.
- Compare a single absolute-value spectrum or two interval corner scenarios; save up to eight spectra for the current session.
- Inspect reflectance, transmittance and absorptance, and export spectra to CSV or the plot to SVG.

The [interface guide](Model_Interface/README.md) explains controls and exports. The [constraints review](Model_Interface/CONSTRAINTS_REVIEW.md) documents the source, scope and remaining uncertainties of the crop profiles. Published simulation settings, measured extrema and model estimates are distinguished explicitly. Two corner curves do not form a spectral envelope, and independently combining marginal bounds does not establish a biologically valid training population. The archived original JSON preserves the settings of historical simulations; the revised profiles do not regenerate or validate those results.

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

- Jacquemoud and Baret (1990), PROSPECT: [doi:10.1016/0034-4257(90)90100-Z](https://doi.org/10.1016/0034-4257(90)90100-Z).
- Féret, Berger, de Boissieu, and Malenovský (2021), PROSPECT-PRO: [doi:10.1016/j.rse.2020.112173](https://doi.org/10.1016/j.rse.2020.112173).
- Féret and de Boissieu (2024), the `prospect` package: [doi:10.21105/joss.06027](https://doi.org/10.21105/joss.06027).
- [Official prospect documentation](https://jbferet.gitlab.io/prospect/articles/prospect.html).

The implementation is adapted from work by Jean-Baptiste Féret and Florian de Boissieu. Further source versions, references, and contributor credits are recorded in [math.md](math.md). Distributed under [GPL-3.0-only](LICENSE); the complete license is also embedded in the standalone HTML. This repository is an independent implementation and educational interface, not an official PROSPECT release.

# Run: python3 example_lut.py
# Required libraries: numpy, scipy and pandas.

from prospect import Prospect

# A number keeps a parameter fixed; a pair gives its (minimum, maximum).
# These ranges illustrate the API; choose ranges appropriate to your leaves.
model = Prospect(
    N=(1, 3),
    Cab=(0, 80),
    Car=(0, 20),
    Ant=(0, 5),
    Cbrown=0,
    Cw=(0.005, 0.03),
    Cprot=(0.0005, 0.003),
    Ccbc=(0.003, 0.02),
    n_samples=10_000,
    distribution="uniform",   # Also "normal" or "loguniform".
    seed=42,                  # Same seed and inputs give the same samples.
    reflectance=True,
    transmittance=False,
    absorbance=False,         # True returns absorptance = 1 - R - T.
)

lut = model.forward()
print(lut.head())          # Traits first, then reflectance_400 ... reflectance_2500.
print(lut.shape)           # (10000, 2109): 8 traits + 2101 spectral bands.

# To save the complete DataFrame:
# lut.to_csv("lut.csv", index=False)

# For a million leaves, set n_samples=1_000_000 above and replace forward with:
# lut = model.forward(output_dir="lut_million")
# This also returns the complete DataFrame; spectral arrays are backed by disk.

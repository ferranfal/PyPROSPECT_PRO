# Run from this folder: python3 example.py
# Required libraries: numpy, scipy and pandas.

from prospect import Prospect

# Describe a leaf using contents per unit leaf area.
leaf = Prospect(
    N=1.5,          # Effective number of layers.
    Cab=40,         # Chlorophylls a+b, µg/cm².
    Car=10,         # Carotenoids, µg/cm².
    Ant=0.5,        # Anthocyanins, µg/cm².
    Cbrown=0,       # Brown pigments, arbitrary units.
    Cw=0.015,       # Equivalent water thickness, cm.
    Cprot=0.001,    # Proteins, g/cm².
    Ccbc=0.009,     # Other carbon-based constituents, g/cm².
)

table = leaf.forward()
print(table)

# To save the table, uncomment this line:
# table.to_csv("spectrum.csv", index=False)

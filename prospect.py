# PROSPECT-PRO. Adapted from Jean-Baptiste Féret and Florian de Boissieu's code.
# References, units and mathematical derivation: math.md.
# GPL-3.0-only license; the original license text is preserved in LICENSE.

from pathlib import Path

import numpy as np                 # Calculate whole blocks of leaves at once.
import pandas as pd                # Read the coefficients and build the output table.
from scipy.special import exp1, ndtr, ndtri


class Prospect:
    """One leaf, or n_samples leaves using fixed values and (minimum, maximum) ranges."""

    def __init__(self, N=1.5, Cab=40, Car=8, Ant=0, Cbrown=0,
                 Cw=0.01, Cprot=0.001, Ccbc=0.009, *, n_samples=None,
                 distribution="uniform", seed=None, reflectance=True,
                 transmittance=True, absorbance=True):
        self.is_lut = n_samples is not None
        self.n_samples = 1 if n_samples is None else n_samples
        flags = {"reflectance": reflectance, "transmittance": transmittance,
                 "absorptance": absorbance}
        self.outputs = [name for name, enabled in flags.items() if enabled]

        # N: layers; pigments: µg/cm²; Cw: cm; Cprot and Ccbc: g/cm².
        inputs = dict(N=N, Cab=Cab, Car=Car, Ant=Ant, Cbrown=Cbrown,
                      Cw=Cw, Cprot=Cprot, Ccbc=Ccbc)
        self.parameters = self.sample(inputs, distribution, seed)

        # Read relative to this module, so it also works from another folder.
        self.data = pd.read_csv(Path(__file__).with_name("dataSpec_PRO.txt"), sep="\t")
        self.wavelength_nm = self.data["lambda"].to_numpy()
        self.n = self.data["nrefrac"].to_numpy()
        self.coefficients = self.data[["SAC_CHL", "SAC_CAR", "SAC_ANT",
                                       "SAC_BROWN", "SAC_EWT", "SAC_PROT",
                                       "SAC_CBC"]].to_numpy().T
        # Interfaces depend on wavelength, but are identical for every leaf.
        self.t_alpha = self.interface(40)
        self.t12 = self.interface(90)

    def sample(self, inputs, distribution, seed):
        """0. Draw one value per parameter and leaf, keeping fixed values fixed."""
        rng = np.random.default_rng(seed)
        columns = {}
        for name, value in inputs.items():
            low, high = (value, value) if np.isscalar(value) else value
            if low == high:
                values = np.full(self.n_samples, low)
            elif distribution == "uniform":
                values = rng.uniform(low, high, self.n_samples)
            elif distribution == "normal":
                # Inverse CDF: a normal inside ±3 sigma, without clipping tails.
                probabilities = rng.uniform(ndtr(-3), ndtr(3), self.n_samples)
                values = low + (high - low) * (0.5 + ndtri(probabilities) / 6)
            else:
                # loguniform: positive bounds, equally likely on a logarithmic scale.
                values = np.exp(rng.uniform(np.log(low), np.log(high), self.n_samples))
            columns[name] = values
        return pd.DataFrame(columns)

    def absorption(self, parameters=None):
        """1. Sum absorption and calculate the internal transmittance of one layer."""
        if parameters is None:
            parameters = self.parameters.to_numpy()
            if not self.is_lut:
                parameters = parameters[0]
        # Matrix product: multiply each content by its coefficient and sum.
        # Last axis: N, Cab, Car, Ant, Cbrown, Cw, Cprot, Ccbc.
        k = (parameters[..., 1:] @ self.coefficients) / parameters[..., 0, None]

        # Beer–Lambert integrated over internal directions:
        # tau = (1-k) * exp(-k) + k² * E1(k).
        exponential = np.exp(-k)         # Transmission along the normal path.
        # At k=0, tau=1. Avoid evaluating the undefined product 0 * E1(0).
        integral = exp1(np.where(k == 0, 1, k))
        first_term = (1 - k) * exponential
        second_term = k**2 * integral
        tau = first_term + second_term
        return tau

    def interface(self, angle):
        """2. Air-to-material transmittance averaged up to the given angle."""
        # Analytical calctav formula of Stern/Allen, used in the original code.
        # This is the Fresnel integral; its derivation is provided in math.md.
        alpha = angle * np.pi / 180      # Convert degrees to radians.
        sine = np.sin(alpha)
        cosine = np.cos(alpha)
        n2 = self.n**2

        # Algebraic abbreviations to make the antiderivative easier to read.
        n_plus = n2 + 1
        n_minus = n2 - 1
        A = (self.n + 1)**2 / 2
        K = -(n2 - 1)**2 / 4              # Fresnel auxiliary variable, distinct from absorption k.
        B = n_plus / 2 - sine**2 + cosine * np.sqrt(n2 - sine**2)

        # s polarization: evaluate the antiderivative at B and A, then subtract.
        Fs_B = K**2 / (6 * B**3) + K / B - B / 2
        Fs_A = K**2 / (6 * A**3) + K / A - A / 2
        Ts = Fs_B - Fs_A

        # p polarization: five terms of the antiderivative.
        qA = 2 * n_plus * A - n_minus**2  # Denominator evaluated at A.
        qB = 2 * n_plus * B - n_minus**2  # Denominator evaluated at B.
        Tp1 = -2 * n2 * (B - A) / n_plus**2
        Tp2 = -2 * n2 * n_plus * np.log(B / A) / n_minus**2
        Tp3 = n2 * (1 / B - 1 / A) / 2
        Tp4 = 16 * n2**2 * (n2**2 + 1) * np.log(qB / qA) / (n_plus**3 * n_minus**2)
        Tp5 = 16 * n2**3 * (1 / qB - 1 / qA) / n_plus**3
        Tp = Tp1 + Tp2 + Tp3 + Tp4 + Tp5

        # Average both polarizations and apply angular normalization.
        transmission = (Ts + Tp) / (2 * sine**2)
        return transmission

    def single_layer(self, tau):
        """3. Reflectance and transmittance of a layer with two surfaces."""
        t_alpha = self.t_alpha           # Cached effective illumination of the first layer.
        r_alpha = 1 - t_alpha             # Fraction reflected at that interface.
        t12 = self.t12                    # Cached air-to-material hemispherical average.
        r12 = 1 - t12                     # Air-to-material reflectance.
        t21 = t12 / self.n**2             # Material-to-air transmission by optical reciprocity.
        r21 = 1 - t21                     # Internal material-to-air reflectance.

        # Each round trip multiplies the light by r21² * tau².
        # The reflection series is 1 + q + q² + ... = 1/(1-q).
        q = r21**2 * tau**2
        denominator = 1 - q

        # First layer: transmittance and reflectance with 40° illumination.
        Ta = t_alpha * tau * t21 / denominator
        Ra = r_alpha + r21 * tau * Ta

        # Interior layer: transmittance and reflectance under diffuse illumination.
        t = t12 * tau * t21 / denominator
        r = r12 + r21 * tau * t
        return r, t, Ra, Ta

    def spectra(self, parameters):
        """4. Stack the layers for one block of leaves using Stokes' equations."""
        tau = self.absorption(parameters)
        r, t, Ra, Ta = self.single_layer(tau)
        N = parameters[..., 0, None]

        # Stokes coefficients derived from a layer under diffuse illumination.
        radicand = (1 + r + t) * (1 + r - t) * (1 - r + t) * (1 - r - t)
        D = np.sqrt(np.maximum(radicand, 0))
        a = (1 + r**2 - t**2 + D) / (2 * r)
        inverse_b = 2 * t / (1 - r**2 + t**2 + D)

        # The interior stack contains N-1 layers; N may be non-integer.
        # Divide the usual equations by b**(2*(N-1)) to avoid overflow.
        power = inverse_b**(N - 1)
        conservative = r + t >= 1 - 1e-14
        denominator = np.where(conservative, 1, a**2 - power**2)
        R_stack = a * (1 - power**2) / denominator
        T_stack = power * (a**2 - 1) / denominator

        # With no absorption, Stokes has a 0/0 limit: use its exact solution.
        T_zero = np.divide(t, t + (N - 1) * r,
                           out=np.ones_like(t), where=conservative)
        R_stack = np.where(conservative, 1 - T_zero, R_stack)
        T_stack = np.where(conservative, T_zero, T_stack)

        # Combine the first layer and the stack through their multiple reflections.
        denominator = 1 - R_stack * r
        R = Ra + Ta * R_stack * t / denominator
        T = Ta * T_stack / denominator
        spectra = {"reflectance": R, "transmittance": T, "absorptance": 1 - R - T}
        return {name: spectra[name] for name in self.outputs}

    def forward(self, *, batch_size=256, output_dir=None):
        """Return a DataFrame: LUT rows contain traits followed by spectral bands.

        LUT bands use float32 and names such as reflectance_400.
        output_dir stores the underlying arrays in a new folder.
        """
        if not self.is_lut:
            spectra = self.spectra(self.parameters.to_numpy()[0])
            return pd.DataFrame({"wavelength_nm": self.wavelength_nm, **spectra})

        folder = None if output_dir is None else Path(output_dir)
        if folder is not None:
            folder.mkdir(parents=True, exist_ok=False)
            self.parameters.to_csv(folder / "parameters.csv", index=False)
            np.save(folder / "wavelength_nm.npy", self.wavelength_nm)

        result = {}
        shape = (self.n_samples, len(self.wavelength_nm))
        for name in self.outputs:
            if folder is None:
                result[name] = np.empty(shape, dtype="float32")
            else:
                result[name] = np.lib.format.open_memmap(
                    folder / f"{name}.npy", mode="w+", dtype="float32", shape=shape)

        parameters = self.parameters.to_numpy()
        for start in range(0, self.n_samples, batch_size):
            stop = start + batch_size
            spectra = self.spectra(parameters[start:stop])
            for name in self.outputs:
                result[name][start:stop] = spectra[name]

        if folder is not None:
            for name in self.outputs:
                result[name].flush()

        columns = dict(self.parameters.items())
        for name in self.outputs:
            columns.update({f"{name}_{wavelength}": result[name][:, band]
                            for band, wavelength in enumerate(self.wavelength_nm)})
        return pd.DataFrame(columns, copy=False)

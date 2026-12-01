# PROSPECT-PRO: what we calculate, where light travels, and how we obtain the numbers

[Code](prospect.py) · [Runnable example](example.py)

This explanation follows **one leaf at 550 nm**, using the values in `example.py`. At every step, we will keep the same order: **quantity sought → physical meaning and unit → equation → numerical substitution → interpretation → next step**. The expanded equations contain the calculations; tables are reserved for identifying inputs, units, and correspondences.

A clarification about names: here we will use **transmissivity** for the proportion of radiation transmitted and **reflectivity** for the proportion reflected, as in the book's description of the layer model. In the code and other texts, these appear as *transmittance* and *reflectance*. They are dimensionless flux ratios. We will always specify **which system they refer to**: a surface, the interior of one layer, a complete layer, or the whole leaf. For the absorbed proportion, we will use **absorptance**.

## Before the equations: the four things we must distinguish

1. **Real leaf.** It has an epidermis, cells, chloroplasts, water, and air spaces. Light can be absorbed and change direction when it encounters different materials.
2. **Equivalent layer.** This is a PROSPECT simplification: absorbing material between two surfaces, with air on both sides. It does not necessarily correspond to a cell or anatomical tissue.
3. **Surface or interface.** This is the air–material boundary. In this model, it reflects or transmits; absorption is assigned to the material inside.
4. **Model leaf.** This is the set of `N` equivalent layers. `N` is an effective structural parameter, not an anatomical count or the nitrogen content. It can equal 1.5 without there physically being half a cell or a layer cut in half.

![Leaf cross-section and its representation by equivalent optical layers](images/00_leaf_to_layers.png)

*Figure 0. The anatomy helps explain the origin of the interactions. The layers on the right are an equivalent optical representation. Their drawn number is schematic and does not literally represent the example's `N = 1.5`. All illustrations are AI-generated teaching schematics; they are neither micrographs nor simulations of individual trajectories.*

When we say **reflected**, we mean radiation leaving on the incident side of the leaf. When we say **transmitted**, it leaves on the opposite side. We sum all outgoing directions on each side, that is, its hemisphere. We are not calculating what a camera observes from a single direction.

### What each law contributes and what PROSPECT actually uses

| Component | What it solves | Role in this explanation |
| --- | --- | --- |
| PROSPECT-PRO specific absorptions | Combine the contents of pigments, water, proteins, and CBC | Build the effective absorption of each layer |
| Beer–Lambert | Attenuation by absorption along an internal path | Its angular average gives PROSPECT's internal transmissivity |
| Snell | Direction of refraction when crossing a surface | Explains the geometry used by the Fresnel expressions |
| Fresnel and its average `tav` | Radiation reflected and transmitted at a surface | Give the entry, escape, and reflection coefficients of the interfaces |
| Allen's layer model and geometric series | All reflections inside one layer | Give the reflectivity and transmissivity of one complete layer |
| Stokes system | Combination of several layers | Gives the properties of the remaining stack and allows those of the whole leaf to be obtained |

**About the integrals:** they are indeed part of PROSPECT's foundations. The book presents the Beer–Lambert average in 9.5–9.6 and F.5, and the Fresnel average in appendix E. The program uses their already solved expressions and a special function, `exp1`; it does not perform numerical integration over a collection of rays. In the main explanation, we will use these computational expressions. The integrals appear in the derivations at the end, identified as the justification for those expressions, not as an additional model. [Book, chapter 9](https://doi.org/10.1017/9781108686457.009), [appendix E](https://doi.org/10.1017/9781108686457.018), [appendix F](https://doi.org/10.1017/9781108686457.019).

## Step 0. Set the leaf data

**What we obtain here:** the required inputs. We do not calculate any transmissivity or reflectivity yet. The contents apply to **the whole leaf**, expressed per unit area of one side; later, we will distribute their absorption among the equivalent layers.

| Input | Meaning | Unit | Value |
| --- | --- | --- | --- |
| `N` | Effective number of layers | Dimensionless | 1.5 |
| `Cab` | Chlorophyll a+b content | µg/cm² | 40 |
| `Car` | Carotenoid content | µg/cm² | 10 |
| `Ant` | Anthocyanin content | µg/cm² | 0.5 |
| `Cbrown` | Effective brown pigment content | Arbitrary units | 0 |
| `Cw` | Equivalent water thickness | cm | 0.015 |
| `Cprot` | Protein mass per unit leaf area | g/cm² | 0.001 |
| `Ccbc` | Mass of other carbon-based constituents, CBC | g/cm² | 0.009 |
| $\lambda$ | Wavelength studied | nm | 550 |

`Cw = 0.015 cm` is equivalent to spreading the leaf's water in a 0.15 mm film over that same area. It is neither leaf thickness nor water percentage. CBC includes constituents such as cellulose, lignin, and other carbohydrates: it does not mean elemental carbon. In PROSPECT-PRO, proteins and CBC together represent dry matter; we do not add a total content `Cm` again.

We also read the 550 nm row of [dataSpec_PRO.txt](dataSpec_PRO.txt):

| Symbol | Column | Quantity | Unit | Value |
| --- | --- | --- | --- | --- |
| $n$ | `nrefrac` | Effective refractive index of the material relative to air | Dimensionless | 1.4739 |
| $K_{ab}$ | `SAC_CHL` | Specific absorption coefficient of chlorophylls | cm²/µg | 0.00930939 |
| $K_{ar}$ | `SAC_CAR` | Specific absorption coefficient of carotenoids | cm²/µg | 0.00418898 |
| $K_{ant}$ | `SAC_ANT` | Specific absorption coefficient of anthocyanins | cm²/µg | 0.0681398 |
| $K_{brown}$ | `SAC_BROWN` | Specific coefficient of brown pigments | Inverse of the unit of `Cbrown` | 0.3511 |
| $K_w$ | `SAC_EWT` | Absorption coefficient per equivalent water thickness | cm⁻¹ | 0.000588 |
| $K_{prot}$ | `SAC_PROT` | Specific absorption coefficient of proteins | cm²/g | 0 |
| $K_{cbc}$ | `SAC_CBC` | Specific absorption coefficient of CBC | cm²/g | 2.68222 |

These are spectral constants of this model version, not new parameters to fit in this simulation. They change with wavelength. `SAC_LMA` is in the original file, but the PRO calculation does not use it.

## Step 1. Calculate the combined absorption and the effective absorption of ONE layer

### 1.1. What we want to obtain and why “absorption” has several names

We seek **a single value combining the absorption of all constituents** at 550 nm. First, we will obtain the sum for the contents of the whole leaf, $k_{\mathrm{total}}$. Then we will divide it by `N` to obtain $k$, the **effective absorption coefficient of the normalized layer** used by PROSPECT.

In this code, **$k$ is dimensionless**. Its physical meaning is that of an **absorption optical thickness**: it measures the attenuation accumulated along a perpendicular path through an equivalent layer. “Optical thickness” does not mean geometric thickness in millimeters. We are not changing variables: we are clarifying the unit and meaning of the number that the code and literature often call the *absorption coefficient*.

To avoid ambiguity:

- $K_i$: a constituent's **specific** coefficient, read from the table, with units that cancel those of its content.
- $\kappa$: the symbol we will reserve, when explaining Beer–Lambert, for a coefficient **per unit length**, for example cm⁻¹.
- $k$: effective absorption of **one normalized layer**, dimensionless, calculated by PROSPECT. It is neither $\kappa$ in cm⁻¹ nor an absorbed percentage.

The book starts with a coefficient per unit length and a distance, then normalizes the layer. The implementation using contents per unit area already constructs the dimensionless product. You should not multiply it by the physical leaf thickness again. This difference in notation explains why “coefficient” and “optical thickness” seemed contradictory in the earlier explanation. [Book, p. 266, equations 9.5–9.7](https://doi.org/10.1017/9781108686457.009).

![Constituent absorption and its distribution among equivalent layers](images/01_absorption.png)

*Figure 1. We add the constituents' contributions and distribute that absorption among the equivalent layers. The absorption curves in the image are illustrative, not measured data. We have not yet calculated how much light leaves: $k$ is neither a transmissivity nor an absorptance.*

### 1.2. Equation for combined absorption

$$
\begin{aligned}
k_{\mathrm{total}}={}&C_{ab}K_{ab}+C_{ar}K_{ar}+C_{ant}K_{ant}\\
&+C_{brown}K_{brown}+C_wK_w\\
&+C_{prot}K_{prot}+C_{cbc}K_{cbc}.
\end{aligned}
$$

Here, $C_i$ is the content of the indicated constituent in **the whole leaf**, with the units from step 0; $K_i$ is its specific coefficient at 550 nm, read from the file. $k_{\mathrm{total}}$ is the dimensionless sum we have just defined. The subscripts correspond to chlorophylls, carotenoids, anthocyanins, brown pigments, water, proteins, and CBC, respectively. All these data are needed, even if some contributions are zero.

**Substitute the data into the same equation:**

$$
\begin{aligned}
k_{\mathrm{total}}={}&40(0.00930939)+10(0.00418898)\\
&+0.5(0.0681398)+0(0.3511)\\
&+0.015(0.000588)+0.001(0)+0.009(2.68222)\\
={}&0.37237560+0.04188980+0.03406990\\
&+0+0.00000882+0+0.02413998\\
={}&\boxed{0.47248410}.
\end{aligned}
$$

The result has no units. For example, the chlorophyll product combines µg/cm² with cm²/µg; the units cancel. The water term combines cm with cm⁻¹. The zero for proteins belongs to **this 550 nm row**; it does not mean there are no proteins or no absorption at other wavelengths.

### 1.3. Equation for the absorption of one layer

$$
k=\frac{k_{\mathrm{total}}}{N}.
$$

$k$ is the dimensionless effective coefficient of **one layer**; $k_{\mathrm{total}}$ is the preceding sum for the whole leaf; $N$ is the effective number of layers, also dimensionless. This distribution is an assumption of the equivalent representation: we are not measuring the chemistry of each cell.

**Substitution and result:**

$$
k=\frac{0.47248410}{1.5}=\boxed{0.31498940}.
$$

This number is the input to the next step. It does not mean “31.499% absorption.” To turn it into a transmissivity, we must apply the attenuation law and PROSPECT's angular treatment. The biochemical composition belongs to PROSPECT-PRO; the construction of absorption per layer comes from the core of PROSPECT. [Féret and colleagues, PROSPECT-PRO](https://doi.org/10.1016/j.rse.2020.112173).

## Step 2. Calculate the INTERNAL transmissivity of ONE layer: $\tau$

### 2.1. What exactly $\tau$ is

The Greek letter **$\tau$, “tau,”** represents the **internal transmissivity of one layer**. It is not an unusual T or the transmission of the whole leaf. It is the proportion of radiation reaching the opposite surface after crossing **only the material inside**, relative to the radiation already inside and starting that passage.

It is **dimensionless**, between 0 and 1. For example, $\tau=0.6$ would mean that 60% of the reference internal flux reaches the other end. It does not include the difficulty of entering from air or escaping back into air. Those two crossings will be calculated later.

![Perpendicular and oblique paths inside one layer](images/02_internal_transmittance.png)

*Figure 2. The paths begin after entry and end before escape. The oblique path is longer. The surfaces are drawn as boundaries of the interior; their Fresnel coefficients are not applied yet. The transmissivity $\tau$ will be an average of paths, not that of a single ray.*

### 2.2. First: what Beer–Lambert says for ONE path

We want to understand attenuation by absorption before averaging directions. For a material with a constant linear coefficient:

$$
T_{\mathrm{ray}}=\frac{\Phi_{\mathrm{out}}}{\Phi_{\mathrm{in}}}
=\exp(-\kappa\ell).
$$

$T_{\mathrm{ray}}$ is the dimensionless transmissivity **along that internal path**. $\Phi_{\mathrm{in}}$ and $\Phi_{\mathrm{out}}$ are the fluxes at its beginning and end, expressed in the same unit, for example W for a fixed band. $\kappa$ is the linear absorption coefficient, in cm⁻¹ if the path length $\ell$ is in cm. Their product $\kappa\ell$ has no units. This is the Beer–Lambert law for absorption along the path considered.

For the perpendicular path through our equivalent layer, PROSPECT has already incorporated that product in the number $k$. Therefore:

$$
T_{\mathrm{ray}}(0)=e^{-k}.
$$

$0$ indicates perpendicular incidence **inside the material**; $k$ is the dimensionless result from step 1. We do not need to know a physical thickness and a coefficient in cm⁻¹ separately to run PROSPECT.

**Substitution:**

$$
T_{\mathrm{ray}}(0)=e^{-0.31498940}=\boxed{0.72979661}.
$$

This is the transmissivity of a single perpendicular internal path: 72.980%. **It is not $\tau$ yet**, because the model also considers inclined paths.

If the path makes an angle $\theta$ with the perpendicular, its length increases by the geometric factor $1/\cos\theta$:

$$
T_{\mathrm{ray}}(\theta)=\exp\left(-\frac{k}{\cos\theta}\right).
$$

$\theta$ is an **internal** angle measured from the normal—the line perpendicular to the surface—not the external illumination angle. The cosine has no units. $T_{\mathrm{ray}}$ and $k$ retain their previous meanings.

**Example for the same material and an internal path at 60°:**

$$
T_{\mathrm{ray}}(60^\circ)
=\exp\left(-\frac{0.31498940}{0.5}\right)
=e^{-0.62997880}
=\boxed{0.53260309}.
$$

The path is twice as long and transmits less: 53.260%. This example explains the geometry; it does not add a 60° angle to the model's inputs.

### 2.3. Then: the equation for $\tau$ used by PROSPECT

Inside the layer, PROSPECT treats radiation as diffuse: there are contributions from many directions. Its internal transmissivity calculation corresponds to an average weighted by the flux crossing the surface. **Averaging all those exponentials does not simply give $e^{-k}$.** The analytical result of the average is:

$$
\boxed{\tau=(1-k)e^{-k}+k^2E_1(k)}.
$$

- $\tau$: **internal transmissivity of one layer**, dimensionless; the result sought.
- $k$: dimensionless effective coefficient of that layer, 0.31498940.
- $e^{-k}$: dimensionless attenuation exponential.
- $E_1(k)$: a mathematical function called the **exponential integral**, dimensionless for this argument; calculated by `scipy.special.exp1(k)`. It is not a transmissivity, a leaf trait, or a new parameter.

**This is indeed a PROSPECT equation.** It appears in the book as equation 9.6 using $\Gamma(0,k)$, and in the original 1990 paper as equation 11. For $k>0$, $\Gamma(0,k)$ and $E_1(k)$ are the same function. The factors $1-k$ and $k^2$ arise from solving the angular average of Beer–Lambert; they are not added as two separate physical processes. Derivation A shows this algebraic connection. [Book, p. 266](https://doi.org/10.1017/9781108686457.009), [Jacquemoud and Baret, 1990](https://www.ipgp.fr/~jacquemoud/publications/jacquemoud1990.pdf).

**First calculate the required function:**

$$
E_1(0.31498940)=0.86982411.
$$

This evaluates a special function, just as we evaluate a logarithm or sine. In Python, it is obtained with `exp1(0.31498940)`; it is not chosen or estimated.

**Now substitute into the PROSPECT equation and work through the operations:**

$$
\begin{aligned}
\tau
&=(1-0.31498940)e^{-0.31498940}
 +(0.31498940)^2E_1(0.31498940)\\
&=(0.68501060)(0.72979661)
 +(0.09921832)(0.86982411)\\
&=0.49991841+0.08630249\\
&=\boxed{0.58622090}.
\end{aligned}
$$

**Result:** the internal transmissivity of **one layer**, averaged under the model's angular assumption, is 0.58622090, or 58.622%. Of 100 units starting an internal passage under that assumption, 58.622 reach the opposite surface and 41.378 are absorbed along the way. These 100 units are not the ones arriving from outside at the whole leaf.

**Next use:** we will multiply by $\tau$ each time the flux crosses the material in the equations for one layer. This is a model of averaged fluxes; the arrows in the illustrations explain paths, but the program does not track each photon's angle.

## Step 3. Calculate transmissivities and reflectivities of ONE surface

### 3.1. What we seek before calculating

We now move to the boundary between **air and material**. We need to know what proportion crosses that boundary and what proportion is reflected there. The surface has zero thickness in this idealization and does not absorb: all radiation reaching it is divided between transmission and reflection.

The quantities in this step are **dimensionless and refer only to one interface**. They are not yet properties of an entire layer:

- $t_\alpha$: air→material transmissivity for the initial effective illumination.
- $r_\alpha$: reflectivity of that same surface under the same illumination.
- $t_{12},r_{12}$: air→material transmissivity and reflectivity for diffuse light.
- $t_{21},r_{21}$: material→air transmissivity and reflectivity for internal diffuse light.

The indices indicate **1 = air, 2 = material**. They do not number layers. Reflected radiation remains in the medium it came from; transmitted radiation crosses into the other medium.

![Normal, surface roughness, and incident directions](images/03_surface_angles.png)

*Figure 3a. The normal is perpendicular to the surface. All incident angles are measured from it. The microscopic roughness of the real surface is represented approximately by a set of directions over an equivalent surface. 40° is the limit of that set, not the direction of a single ray.*

### 3.2. What Snell and Fresnel do

**Snell** determines the refracted direction on entering the material. For air with index 1:

$$
\sin\theta_t=\frac{\sin\theta_i}{n}.
$$

$\theta_i$ is the external incident angle; $\theta_t$ is the angle inside the material; both are measured from the normal. $n=1.4739$ is the dimensionless relative index. Angles can be expressed in degrees when explaining them; NumPy's trigonometric functions take radians.

**Geometric example for an external direction at 40°:**

$$
\theta_t=\arcsin\left(\frac{\sin40^\circ}{1.4739}\right)
=\arcsin\left(\frac{0.64278761}{1.4739}\right)
\approx25.8562^\circ.
$$

The ray bends toward the normal on entering. This calculation explains one direction; it does not by itself provide PROSPECT's average transmissivity.

**Fresnel** determines how much is reflected and transmitted. To understand this without all the angular expressions, first consider perpendicular incidence:

$$
R_F(0)=\left(\frac{n-1}{n+1}\right)^2,
\qquad T_F(0)=1-R_F(0).
$$

$R_F(0)$ is the reflectivity of **one surface** at normal incidence; $T_F(0)$ is its transmissivity; both are dimensionless. The 1 is the index of air. These are not the leaf's $R,T$.

**Substitution:**

$$
\begin{aligned}
R_F(0)&=\left(\frac{1.4739-1}{1.4739+1}\right)^2
=\left(\frac{0.4739}{2.4739}\right)^2
=0.03669519,\\
T_F(0)&=1-0.03669519=0.96330481.
\end{aligned}
$$

Thus, an ideal flat interface reflects approximately 3.670% and transmits 96.330% in that direction. However, PROSPECT represents a real rough surface through an average of directions. This is why the coefficient we use next is slightly different. Perpendicular incidence explains Fresnel; it does not replace `interface(40)`.

### 3.3. What 40°, 90°, and `tav` mean

Imagine several rays reaching the same point from different inclinations. The set of all inclinations between the normal and 40°, around it, forms a cone. **Averaging over that cone** means calculating one coefficient that represents how much crosses the surface for that light distribution, weighting each direction's contribution to the flux.

Why do this? Even when the leaf is illuminated head-on, its surface cells do not form a perfectly flat mirror. The book explains that PROSPECT approximately represents this roughness effect through an equivalent angular distribution. PROSPECT-4/5 introduced the effective value of 40°, inherited by this implementation. For the diffuse condition, all directions on one side are considered, up to 90°. [Book, §9.1.1, p. 266](https://doi.org/10.1017/9781108686457.009).

The function in the literature is called $t_{\mathrm{av}}$ or `tav`. **It is a function for average Fresnel transmission**, not a new integral that the user must supply. Our `interface(angle)` method evaluates its analytical expression `calctav`.

$$
t_\alpha=t_{\mathrm{av}}(40^\circ,1,n),
\qquad t_{12}=t_{\mathrm{av}}(90^\circ,1,n).
$$

In $t_{\mathrm{av}}(\alpha,n_1,n_2)$, $\alpha$ is the maximum angle, $n_1$ the index of the incident medium, and $n_2$ that of the destination medium. The result is a dimensionless surface transmissivity. Here, air has index 1 and the material has index $n$.

**Substitute the arguments:**

$$
\begin{aligned}
t_\alpha&=t_{\mathrm{av}}(40^\circ,1,1.4739)=0.96178611,\\
t_{12}&=t_{\mathrm{av}}(90^\circ,1,1.4739)=0.91207405.
\end{aligned}
$$

To make the origin of these results clear, the last operation in `calctav` is:

$$
t_{\mathrm{av}}=\frac{S_s+S_p}{2\sin^2\alpha}.
$$

$S_s$ and $S_p$ are the **algebraic results of the Fresnel average for the two polarizations, before normalization**. They are not two independent transmissivities or leaf parameters. $\alpha$ is the maximum angle. All terms in the ratio are dimensionless. Derivation B calculates $S_s$ and $S_p$ with the same operations as `interface`, substituting the numbers into each equation.

**Final substitution for both conditions:**

$$
\begin{aligned}
t_\alpha
&=\frac{0.3920247750+0.4027489329}{2\sin^2 40^\circ}\\
&=\frac{0.7947737079}{0.8263518223}
=\boxed{0.96178611},\\[6pt]
t_{12}
&=\frac{0.8600616800+0.9640864193}{2\sin^2 90^\circ}\\
&=\frac{1.8241480993}{2}
=\boxed{0.91207405}.
\end{aligned}
$$

**Interpretation:** of 100 units reaching the surface from air under the initial condition, 96.179 cross into the material. Under the diffuse distribution, 91.207 cross. They still have to pass through the material and get through the other surface.

### 3.4. Escape from the material and calculate the reflections

![Air-to-material and material-to-air directions and their coefficients](images/04_surface_directions.png)

*Figure 3b. At entry, the reflected part stays in the air. At escape, the reflected part stays inside the material. An arrow crossing a boundary represents a surface transmissivity, not the transmissivity of the whole layer.*

For hemispherical diffuse illumination, optical reciprocity relates transmission in the two directions:

$$
t_{21}=\frac{t_{12}}{n^2}.
$$

$t_{21}$ is the transmissivity of **one material→air interface**; $t_{12}$ is that of air→material under a diffuse distribution; $n$ is the relative index. All three quantities are dimensionless. This relationship uses hemispherical averages: it does not mean dividing the transmission of an individual ray or an arbitrary cone by $n^2$. [Book, equation 9.4](https://doi.org/10.1017/9781108686457.009).

**Substitution:**

$$
t_{21}=\frac{0.91207405}{(1.4739)^2}
=\frac{0.91207405}{2.17238121}
=\boxed{0.41984991}.
$$

Why is it considerably smaller? From the material, some directions cannot escape into the air: they undergo total internal reflection. The average escape coefficient already includes this effect. We will not add another loss for it later.

Because the ideal surface does not absorb, each reflectivity is the complement of its transmissivity:

$$
r_\alpha=1-t_\alpha,\qquad r_{12}=1-t_{12},\qquad r_{21}=1-t_{21}.
$$

$r_\alpha$ and $r_{12}$ are external reflectivities: radiation stays in the air. $r_{21}$ is internal reflectivity: radiation stays in the material. All are dimensionless and depend on the stated angular condition.

**Substitution:**

$$
\begin{aligned}
r_\alpha&=1-0.96178611=\boxed{0.03821389},\\
r_{12}&=1-0.91207405=\boxed{0.08792595},\\
r_{21}&=1-0.41984991=\boxed{0.58015009}.
\end{aligned}
$$

Of 100 diffuse units reaching a surface **from the material**, about 41.985 escape into the air and 58.015 return inward. We now have all the surface coefficients needed to solve a complete layer.

## Step 4. Calculate transmissivity and reflectivity of ONE COMPLETE LAYER

**Goal:** combine its two surfaces and its interior. We now calculate a proportion from the air on one side to the air on the other, including internal reflections.

We will obtain two pairs, all dimensionless:

- **$T_a,R_a$**: transmissivity and reflectivity of a complete layer under the leaf's initial illumination.
- **$t,r$**: transmissivity and reflectivity of that same complete layer when it receives diffuse light, including light that can return from below.

Uppercase and lowercase letters distinguish illumination conditions here. They do not mean that $t$ always refers to a surface: **from now on, $t$ without subscripts refers to an entire layer**. Surface coefficients retain their subscripts, such as $t_{21}$.

![Transmission, internal reflection, and round-trip paths inside one layer](images/05_single_layer_paths.png)

*Figure 4. Each panel represents a different flux contribution. For direct transmission: enter, cross material, and escape. For reflection after entering: cross, reflect at the lower surface, cross again, and escape upward. An additional round trip contains two internal reflections and two passages through the material.*

### 4.1. Calculate the factor for one internal round trip

We seek $q$, the **dimensionless factor for one additional round trip inside the material of one layer**. It is not the final transmissivity of the layer.

$$
q=r_{21}\tau r_{21}\tau=r_{21}^{\,2}\tau^2.
$$

$r_{21}$ is the internal reflectivity of one surface, from step 3; $\tau$ is the internal transmissivity per passage, from step 2. One round trip encounters each process twice. All factors are dimensionless.

**Substitution:**

$$
q=(0.58015009)^2(0.58622090)^2
=\boxed{0.11566536}.
$$

After one additional round trip, 11.567% of the contribution that started it remains. Escape can occur without that round trip, after one, after two, and so on. To sum the contributions, we use the geometric series:

$$
1+q+q^2+\cdots=\frac{1}{1-q}=\frac{1}{d},
\qquad d=1-q.
$$

$1$ represents zero additional round trips; $q$ represents one; $q^2$ represents two. $d$ is an algebraic abbreviation for the denominator, not a measured property. $1/d$ is a summation multiplier, not a transmissivity, so it can exceed 1. The series converges here because $q<1$.

**Substitution:**

$$
\begin{aligned}
d&=1-0.11566536=0.88433464,\\
\frac{1}{d}&=\frac{1}{0.88433464}=1.13079366.
\end{aligned}
$$

The entry, absorption, and escape coefficients will still multiply this sum. We are not creating energy. This treatment of multiple reflections is Allen's layer model incorporated into PROSPECT. [Book, equations 9.1–9.2](https://doi.org/10.1017/9781108686457.009).

### 4.2. Transmissivity of the first layer: $T_a$

**Quantity sought:** $T_a$, the dimensionless transmissivity of **the entire first layer**. The reference flux arrives from outside at its upper surface. The transmitted flux ends in the air beneath its lower surface.

$$
T_a=\frac{t_\alpha\tau t_{21}}{1-r_{21}^2\tau^2}
=\frac{t_\alpha\tau t_{21}}{d}.
$$

$t_\alpha$ is the entry transmissivity; $\tau$ the internal transmissivity; $t_{21}$ the escape transmissivity; $r_{21}$ allows internal reflections, and $d$ sums them as in 4.1. All are previous dimensionless results.

**Substitution and operations:**

$$
\begin{aligned}
T_a
&=\frac{(0.96178611)(0.58622090)(0.41984991)}{0.88433464}\\
&=\frac{0.23671941}{0.88433464}\\
&=\boxed{0.26768080}.
\end{aligned}
$$

The numerator is **enter → cross once → escape underneath**. The denominator includes escape after additional round trips. If 100 units reach the first layer, it transmits 26.768 downward. When we add the remaining stack, it will receive this light and can return some of it.

### 4.3. Reflectivity of the first layer: $R_a$

**Quantity sought:** $R_a$, the dimensionless reflectivity of **the entire first layer**. It counts light returning to the air above without having visited the stack of other layers yet.

There are two contributions: immediate reflection at the first surface and return after entering the material.

$$
\begin{aligned}
R_a
&=r_\alpha+\frac{t_\alpha\tau r_{21}\tau t_{21}}{d}\\
&=r_\alpha+r_{21}\tau T_a.
\end{aligned}
$$

$r_\alpha$ is the immediate external reflection. In the second term, $t_\alpha$ allows entry; the first $\tau$ crosses the material downward; $r_{21}$ reflects at the lower surface; the second $\tau$ crosses upward; $t_{21}$ allows escape through the upper surface. $d$ adds the round trips. $T_a$ lets us write the same factors compactly: reusing it **does not mean a ray exits underneath and reappears above**.

**Substitution:**

$$
\begin{aligned}
R_a
&=0.03821389
 +(0.58015009)(0.58622090)(0.26768080)\\
&=0.03821389+0.09103720\\
&=\boxed{0.12925109}.
\end{aligned}
$$

The layer reflects 12.925% of its incident radiation: approximately 3.821% directly at the surface and 9.104% after entering and escaping upward again. The remainder can be transmitted or absorbed.

### 4.4. The same layer under diffuse illumination: $t$ and $r$

**Quantities sought:** transmissivity $t$ and reflectivity $r$ of **one complete layer under diffuse light**, both dimensionless. They will be needed to build the stack and treat light returning to the first layer from below.

The physics is the same; the incident condition changes and now uses $t_{12},r_{12}$:

$$
t=\frac{t_{12}\tau t_{21}}{d},
\qquad r=r_{12}+r_{21}\tau t.
$$

$t_{12},r_{12}$ are the external surface coefficients for diffuse light; $t_{21},r_{21}$ are those for escape and internal reflection; $\tau$ remains the internal transmissivity; $d$ is the same denominator. $t,r$ are the results for the **layer**, not its surface.

**Substitution for transmissivity:**

$$
\begin{aligned}
t
&=\frac{(0.91207405)(0.58622090)(0.41984991)}{0.88433464}\\
&=\frac{0.22448404}{0.88433464}\\
&=\boxed{0.25384512}.
\end{aligned}
$$

**Substitution for reflectivity:**

$$
\begin{aligned}
r
&=0.08792595+(0.58015009)(0.58622090)(0.25384512)\\
&=0.08792595+0.08633174\\
&=\boxed{0.17425769}.
\end{aligned}
$$

The equivalent layer is symmetric under the diffuse condition: the same $r,t$ apply when it is illuminated from below. This does not claim that both sides of a real leaf are anatomically identical.

**What we take to the next step:** $r,t$ to build the remaining stack. We keep $R_a,T_a$ to incorporate the first layer with its external illumination at the end.

## Step 5. Calculate the properties of the STACK of the other $N-1$ layers

**Quantities sought:** $R_{\mathrm{stack}}$ and $T_{\mathrm{stack}}$, dimensionless reflectivity and transmissivity of **the entire remaining stack**. Their reference flux is what reaches the top of that stack from the air. They do not yet refer to all the external radiation that reached the leaf.

The stack contains the layers left after separating the first. With `N = 1.5`, its effective number is 0.5. We do not cut a material layer in half: the Stokes solution is extended to a continuous structure parameter. The illustrations show a schematic stack to explain the paths, not an anatomical count for the example.

![First layer separated from the remaining stack](images/06_remaining_stack.png)

*Figure 5. The bracket encloses only the remaining stack. Its reflection and transmission already include all its internal reflections. The first layer is outside this calculation.*

### 5.1. Why Stokes auxiliary quantities appear

For many layers, we do not enumerate every reflection. The analytical stacking solution summarizes multiple reflections through combinations of $r$ and $t$. We will calculate $D,a,b$ and then a power. **These are mathematical auxiliary quantities**, all dimensionless. They are not measured, are not new constituents, and must not be interpreted as percentages.

First, we calculate the square root of the discriminant:

$$
D=\sqrt{(1+r+t)(1+r-t)(1-r+t)(1-r-t)}.
$$

$r$ and $t$ are the properties of one diffuse layer from step 4.4. $D$ is the square root of an algebraic combination used in the Stokes solution. It is neither a thickness nor an absorption.

**Substitute and evaluate the four factors first:**

$$
\begin{aligned}
1+r+t&=1+0.17425769+0.25384512=1.42810281,\\
1+r-t&=1+0.17425769-0.25384512=0.92041257,\\
1-r+t&=1-0.17425769+0.25384512=1.07958743,\\
1-r-t&=1-0.17425769-0.25384512=0.57189719.
\end{aligned}
$$

Each factor is dimensionless and serves only to evaluate the square root. Therefore:

$$
\begin{aligned}
D&=\sqrt{(1.42810281)(0.92041257)(1.07958743)(0.57189719)}\\
&=\sqrt{0.81155469}=\boxed{0.90086331}.
\end{aligned}
$$

The other two auxiliary quantities in the Stokes formulation are:

$$
a=\frac{1+r^2-t^2+D}{2r},
\qquad b=\frac{1-r^2+t^2+D}{2t}.
$$

$a,b$ are dimensionless combinations of the same $r,t,D$. They allow stacking to be expressed using powers. The formulation uses values that can exceed 1 because they are neither transmissivities nor reflectivities.

**Substitutions:**

$$
\begin{aligned}
a&=\frac{1+(0.17425769)^2-(0.25384512)^2+0.90086331}
 {2(0.17425769)}\\
&=\boxed{5.35641124},\\[4pt]
b&=\frac{1-(0.17425769)^2+(0.25384512)^2+0.90086331}
 {2(0.25384512)}\\
&=\boxed{3.81125088}.
\end{aligned}
$$

These are expressions for the layer system, not absorption laws. The book develops stacking in §8.1.1 and §9.1.2. Notation varies between sources; here we use the form equivalent to the reference code. [Book, chapter 8](https://doi.org/10.1017/9781108686457.008).

### 5.2. Number of layers in the stack and the power used by the code

The current code calculates `inverse_b`, the inverse of $b$, to avoid very large growing powers. The same Stokes solution can be written using that inverse:

$$
m=N-1,\qquad b_{\mathrm{inv}}=\frac{1}{b},
\qquad p=b_{\mathrm{inv}}^{\,m}.
$$

$m$ is the effective number of layers in the remaining stack. $b_{\mathrm{inv}}$ is the auxiliary quantity named `inverse_b` in Python; $p$ is named `power`. All three are dimensionless. None is a transmissivity on its own.

**Substitutions:**

$$
\begin{aligned}
m&=1.5-1=0.5,\\
b_{\mathrm{inv}}&=\frac{1}{3.81125088}=0.26238105,\\
p&=(0.26238105)^{0.5}=\boxed{0.51223144}.
\end{aligned}
$$

The power 0.5 belongs to the mathematical continuation of the model for real-valued `N`. It does not represent the thickness of an anatomical piece.

### 5.3. Reflectivity and transmissivity of the stack

We now turn the auxiliary quantities into the two optical properties sought:

$$
R_{\mathrm{stack}}=\frac{a(1-p^2)}{a^2-p^2},
\qquad
T_{\mathrm{stack}}=\frac{p(a^2-1)}{a^2-p^2}.
$$

$R_{\mathrm{stack}}$ is the stack's reflectivity; $T_{\mathrm{stack}}$ is its transmissivity. $a$ comes from 5.1 and $p$ from 5.2. All are dimensionless. The expressions are the Stokes solution written using the inverse power; they are obtained from the formulation with $b^{N-1}$ by dividing numerator and denominator by $b^{2(N-1)}$.

**First, the common denominator:**

$$
\begin{aligned}
a^2-p^2&=(5.35641124)^2-(0.51223144)^2\\
&=28.69114142-0.26238105\\
&=28.42876037.
\end{aligned}
$$

This is a dimensionless auxiliary quantity, not a flux fraction.

**Substitute into each property:**

$$
\begin{aligned}
R_{\mathrm{stack}}
&=\frac{5.35641124\,[1-(0.51223144)^2]}{28.42876037}\\
&=\boxed{0.13897864},\\[5pt]
T_{\mathrm{stack}}
&=\frac{0.51223144\,[(5.35641124)^2-1]}{28.42876037}\\
&=\boxed{0.49894097}.
\end{aligned}
$$

**Interpretation:** of 100 units reaching the stack, 13.898 return upward and 49.894 pass through it downward; the rest are absorbed in it. These are not 100 units delivered directly from outside the leaf: there was a first layer before the stack. Combining the two parts will resolve precisely that.

## Step 6. Calculate reflectivity and transmissivity of THE WHOLE LEAF

**Quantities sought:** $R$ and $T$, both dimensionless. The reference flux is now once again **the external radiation reaching the whole leaf**. $R$ leaves upward; $T$ leaves underneath all the layers.

We have two parts already solved: the first layer and the remaining stack. Each includes its own reflections. The reflections between the two parts remain to be included.

![Paths between the first layer and the stack, and outgoing light from the leaf](images/07_whole_leaf_paths.png)

*Figure 6. To return from the stack to the outside: $T_a$ crosses the first layer downward; $R_{\mathrm{stack}}$ returns light from the stack; $t$ allows it to cross the first layer upward. Light that does not escape can be reflected downward with $r$ and return to the stack. These reflections between parts differ from the internal reflections of one layer.*

### 6.1. Reflectivity of the whole leaf

$$
R=R_a+\frac{T_aR_{\mathrm{stack}}t}{1-R_{\mathrm{stack}}r}.
$$

- $R$: reflectivity of **the whole leaf**, the final result.
- $R_a$: reflectivity of the first layer under the initial illumination; light that did not visit the stack.
- $T_a$: downward transmissivity of the first layer under that initial illumination.
- $R_{\mathrm{stack}}$: reflectivity of the stack, returning light toward the first layer.
- $t$: transmissivity of the first layer for diffuse light returning from below and escaping upward.
- $r$: reflectivity of that layer for diffuse light arriving from below; returns it toward the stack.

All are dimensionless and come from steps 4 and 5. The product $R_{\mathrm{stack}}r$ is the factor for one round trip **between the two parts**. Its geometric series explains the denominator. This is the PROSPECT combination presented in equation 9.8 of the book.

**Substitute into the denominator:**

$$
\begin{aligned}
1-R_{\mathrm{stack}}r
&=1-(0.13897864)(0.17425769)\\
&=1-0.02421810\\
&=0.97578190.
\end{aligned}
$$

This is a dimensionless denominator. It refers to reflections between the parts, not to passage through the material.

**Complete substitution for reflectivity:**

$$
\begin{aligned}
R&=0.12925109+
\frac{(0.26768080)(0.13897864)(0.25384512)}{0.97578190}\\
&=0.12925109+\frac{0.00944352}{0.97578190}\\
&=0.12925109+0.00967790\\
&=\boxed{0.13892899}.
\end{aligned}
$$

The leaf returns **13.893%** of its incident radiation upward. Some comes from the first layer; the additional contribution visited the lower stack and returned.

### 6.2. Transmissivity of the whole leaf

$$
T=\frac{T_aT_{\mathrm{stack}}}{1-R_{\mathrm{stack}}r}.
$$

$T$ is the transmissivity of **the whole leaf**. $T_a$ allows passage through the first layer downward; $T_{\mathrm{stack}}$ through the stack; the denominator sums additional round trips between both parts. The other variables retain their meanings from 6.1. All are dimensionless.

**Substitution:**

$$
\begin{aligned}
T&=\frac{(0.26768080)(0.49894097)}{0.97578190}\\
&=\frac{0.13355692}{0.97578190}\\
&=\boxed{0.13687169}.
\end{aligned}
$$

The leaf transmits **13.687%** of the initial external radiation downward. The product in the numerator already includes each part's own reflections; the denominator includes reflections between them.

Notice the distinction that prevents confusion: **$t_{21}$ crosses one surface; $\tau$ crosses only material; $t$ or $T_a$ cross a complete layer; $T_{\mathrm{stack}}$ crosses the stack; $T$ crosses the whole leaf.** They cannot be interchanged even though all are dimensionless.

## Step 7. Calculate absorptance of THE WHOLE LEAF and obtain the final row

**Quantity sought:** $A_{\mathrm{leaf}}$, the absorptance of the whole leaf. It is the proportion of external radiation absorbed inside the complete system. It has no units and is neither the effective coefficient $k$ nor the logarithmic absorbance of a spectrophotometer.

![Balance of incident, reflected, transmitted, and absorbed radiation](images/08_energy_balance.png)

*Figure 7. The three proportions refer to the same 100 external units. The illustration represents an optical balance; it does not assign all absorbed energy to photosynthesis, heat, or fluorescence.*

By energy conservation in this model:

$$
A_{\mathrm{leaf}}=1-R-T.
$$

$1$ represents all the normalized incident flux; $R$ is the final reflectivity; $T$ is the final transmissivity. $A_{\mathrm{leaf}}$ is the remaining fraction. All terms are dimensionless.

**Substitution and result:**

$$
\begin{aligned}
A_{\mathrm{leaf}}
&=1-0.13892899-0.13687169\\
&=\boxed{0.72419932}.
\end{aligned}
$$

**Check at the precision shown:**

$$
\begin{aligned}
R+T+A_{\mathrm{leaf}}
&=0.13892899+0.13687169+0.72419932\\
&=1.00000000.
\end{aligned}
$$

These three variables are the leaf's optical outputs: 13.893% reflected, 13.687% transmitted, and 72.420% absorbed. This balance does not calculate what proportion of the absorbed radiation ends up in photosynthesis, thermal dissipation, or fluorescence.

The output row contains `wavelength_nm = 550`, `reflectance = 0.13892899`, `transmittance = 0.13687169`, and `absorptance = 0.72419932`. To build the spectrum, the same operations are performed with each row of coefficients, from 400 to 2500 nm: 2101 wavelengths.

You can check this exact leaf with:

```python
from prospect import Prospect

leaf = Prospect(N=1.5, Cab=40, Car=10, Ant=0.5, Cbrown=0,
                Cw=0.015, Cprot=0.001, Ccbc=0.009)
spectrum = leaf.forward()
print(spectrum.loc[spectrum["wavelength_nm"] == 550])
```

The numbers in the explanation are rounded. The program retains more digits during the operations; repeating them on a calculator with only eight decimal places may change the last decimal.

## Derivation A. Why the PROSPECT formula contains $(1-k)$ and $k^2$

This derivation **justifies step 2**. It introduces neither another model nor another leaf parameter. To run the calculation, we simply use the expression for $\tau$ from 2.3 directly. Here, we explain why that expression differs from the exponential for a single path.

### A.1. The Beer–Lambert average

**Quantity sought:** the same dimensionless internal transmissivity $\tau$. We start with the internal paths from 2.2 and average them under PROSPECT's isotropic assumption.

“Isotropic” means equal radiance in all directions. However, directions do not contribute equally to the flux crossing a surface: projection onto it matters. That weighting leads to:

$$
\tau=2\int_0^1\mu\exp(-k/\mu)\,d\mu,
\qquad \mu=\cos\theta.
$$

- $\tau$: internal transmissivity of one layer, dimensionless.
- $k$: dimensionless effective absorption of that layer.
- $\theta$: angle of a path inside the material relative to the normal.
- $\mu$: dimensionless cosine of that angle; ranges from 0 for a grazing direction to 1 for a perpendicular direction.
- $2\mu$: normalized flux weight; comes from combining the angular distribution with projection onto the surface.
- $d\mu$: integration element. It is neither a property nor an input of the leaf.

The integral symbol means **continuously summing the contributions of all those directions**. It does not mean the program must launch rays one by one. This is the average presented in F.5 of the book, expressed using the cosine of the angle. [Appendix F, pp. 452–454](https://doi.org/10.1017/9781108686457.019).

**The same average with our numbers is:**

$$
\tau=2\int_0^1\mu\exp(-0.31498940/\mu)\,d\mu
=0.58622090.
$$

The result is dimensionless. It can be evaluated using the closed expression that follows; this line identifies which average the number represents, without adding an integration routine to the code.

### A.2. Two algebraic steps to solve that average

With the change of variable $u=1/\mu$, the average can be written as $2E_3(k)$, using functions called generalized exponential integrals:

$$
E_j(k)=\int_1^\infty\frac{e^{-ku}}{u^j}\,du,
\qquad \tau=2E_3(k).
$$

$u$ is a dimensionless auxiliary integration variable. $j$ is the integer order of the function, not the number of layers. $E_j$ is a dimensionless mathematical function of the already known $k$. Here, we need only orders 1, 2, and 3. These letters do not describe three different physical fluxes.

The numerical evaluation of the average, written this way, is:

$$
\tau=2E_3(0.31498940)
=2(0.29311045)
=0.58622090.
$$

To reach the `exp1` function used by the code, we apply integration by parts. This mathematical operation relates consecutive orders:

$$
E_2(k)=e^{-k}-kE_1(k),
\qquad 2E_3(k)=e^{-k}-kE_2(k).
$$

$E_1,E_2,E_3$ are the functions above; $k$ remains the layer's dimensionless absorption. The expressions are mathematical identities, not new physical laws or terms to calibrate.

**Numerical substitution into those identities:**

$$
\begin{aligned}
E_2(0.31498940)
&=0.72979661-(0.31498940)(0.86982411)\\
&=0.45581123,\\[4pt]
2E_3(0.31498940)
&=0.72979661-(0.31498940)(0.45581123)\\
&=0.58622090.
\end{aligned}
$$

Now we substitute **the equation for $E_2$ into the one for $2E_3$**, still using symbols:

$$
\begin{aligned}
\tau=2E_3(k)
&=e^{-k}-k\big[e^{-k}-kE_1(k)\big]\\
&=e^{-k}-ke^{-k}+k^2E_1(k)\\
&=(1-k)e^{-k}+k^2E_1(k).
\end{aligned}
$$

The variables keep their previous definitions. **This is exactly where $1-k$ and $k^2$ appear:** from solving and rearranging the average of the Beer–Lambert exponentials. They are not additional absorption, additional reflection, or two kinds of photons.

**With numbers, that same rearrangement is:**

$$
\begin{aligned}
\tau
&=0.72979661-0.31498940\,[0.72979661-0.31498940(0.86982411)]\\
&=(1-0.31498940)(0.72979661)
 +(0.31498940)^2(0.86982411)\\
&=0.49991841+0.08630249\\
&=0.58622090.
\end{aligned}
$$

### A.3. Exactly which function SciPy evaluates

Order 1 can also be written using the usual definition of `exp1`:

$$
E_1(k)=\int_k^\infty\frac{e^{-v}}{v}\,dv=\Gamma(0,k).
$$

$v$ is another dimensionless integration variable. $\Gamma(0,k)$ is the upper incomplete gamma function with first argument zero. For $k>0$, it is the same function as $E_1(k)$; the book identifies this in F.9. It should not be confused with regularized versions or the lower incomplete gamma function in other libraries.

**Substitution:**

$$
E_1(0.31498940)=\Gamma(0,0.31498940)=0.86982411.
$$

That is why the book can show gamma and Python call `exp1` without changing the PROSPECT equation. The integral explains the function; the SciPy call evaluates it.

## Derivation B. How the numbers for `tav` are obtained without hiding them in a table

This derivation **justifies and evaluates step 3**. Its goal is to calculate a surface transmissivity. The long expressions are the analytical solution of a Fresnel average, used in `calctav`; they are not new biophysical traits. The numerical calculation shown here is for the same 550 nm.

### B.1. Fresnel for one direction and both polarizations

**Quantity sought:** $T_F(n,\theta_i)$, the dimensionless transmissivity of an air→material interface for one particular direction. For unpolarized light, both polarizations are averaged:

$$
\begin{aligned}
R_s&=\left(\frac{\cos\theta_i-n\cos\theta_t}
 {\cos\theta_i+n\cos\theta_t}\right)^2,\\
R_p&=\left(\frac{n\cos\theta_i-\cos\theta_t}
 {n\cos\theta_i+\cos\theta_t}\right)^2,\\
T_F&=1-\frac{R_s+R_p}{2}.
\end{aligned}
$$

$R_s,R_p$ are surface reflectivities for the two orientations of the electric field relative to the plane of incidence; they are energy fractions, not amplitudes. $\theta_i$ is the external angle, $\theta_t$ the refracted angle calculated with Snell, and $n$ the relative index. All reflectivities and transmissivities are dimensionless. The letters $s,p$ do not describe leaf constituents.

**Substitution for the external 40° ray from 3.2, with $\theta_t\approx25.8562^\circ$:**

$$
\begin{aligned}
R_s&=\left(\frac{\cos40^\circ-1.4739\cos25.8562^\circ}
 {\cos40^\circ+1.4739\cos25.8562^\circ}\right)^2
\approx0.07170727,\\
R_p&=\left(\frac{1.4739\cos40^\circ-\cos25.8562^\circ}
 {1.4739\cos40^\circ+\cos25.8562^\circ}\right)^2
\approx0.01275878,\\
T_F&\approx1-\frac{0.07170727+0.01275878}{2}
=0.95776698.
\end{aligned}
$$

This is the transmissivity of **that ray**, approximately 95.777%. It differs from the average transmissivity of the whole cone, 96.179%. Confusing them would mean confusing a directional value with an average.

### B.2. Which average `calctav` solves

**Quantity sought:** $t_{\mathrm{av}}(\alpha,1,n)$, the dimensionless surface transmissivity for the incident angular distribution.

$$
t_{\mathrm{av}}(\alpha,1,n)
=\frac{2}{\sin^2\alpha}
\int_0^\alpha T_F(n,\theta)\sin\theta\cos\theta\,d\theta.
$$

$\alpha$ is the angular limit; $\theta$ covers the external directions from the normal; $n$ is the relative index; $T_F$ comes from Fresnel. The product $\sin\theta\cos\theta$ expresses angular weighting and flux projection. The outside factor normalizes the average. During calculation, angles are expressed in radians.

**The two substitutions corresponding to our case are:**

$$
\begin{aligned}
t_\alpha
&\approx\frac{2}{(0.64278761)^2}
\int_0^{0.69813170}T_F(1.4739,\theta)\sin\theta\cos\theta\,d\theta\\
&=0.96178611,\\[4pt]
t_{12}
&\approx2\int_0^{1.57079633}T_F(1.4739,\theta)\sin\theta\cos\theta\,d\theta\\
&=0.91207405.
\end{aligned}
$$

The limits 0.69813170 and 1.57079633 are 40° and 90° converted to radians, rounded for display. The element $d\theta$ also corresponds to radians. Next, we will not approximate the integral by summing angles: **we will evaluate its analytical expression**, as the code does. The average is described in E.51, and its solution is attributed to the work of Stern and Allen. [Book, appendix E](https://doi.org/10.1017/9781108686457.018), [Stern, 1964](https://doi.org/10.1364/AO.3.000111), [Allen, 1973](https://doi.org/10.1364/JOSA.63.000664).

### B.3. Auxiliary quantities common to 40° and 90°

**What we calculate:** algebraic abbreviations for evaluating the average. None is a new leaf property. To avoid confusing them with absorption, we will use $A_F,K_F,B_F$ for the `A`, `K`, `B` variables in the `interface` method.

$$
n_2=n^2,\qquad n_+=n_2+1,\qquad n_-=n_2-1.
$$

$n$ comes from the table; $n_2,n_+,n_-$ are dimensionless auxiliary numbers, called `n2`, `n_plus`, `n_minus` in Python. The subscript signs simply identify addition and subtraction.

**Substitution:**

$$
\begin{aligned}
n_2&=(1.4739)^2=2.17238121,\\
n_+&=2.17238121+1=3.17238121,\\
n_-&=2.17238121-1=1.17238121.
\end{aligned}
$$

We calculate two more auxiliary quantities, independent of angle:

$$
A_F=\frac{(n+1)^2}{2},\qquad
K_F=-\frac{n_-^2}{4}.
$$

$A_F$ and $K_F$ are dimensionless. $A_F$ **is not absorptance**, and $K_F$ **is not the absorption coefficient** from step 1. Their names come from abbreviating the Fresnel solution.

**Substitution:**

$$
\begin{aligned}
A_F&=\frac{(1.4739+1)^2}{2}=3.060090605,\\
K_F&=-\frac{(1.17238121)^2}{4}=-0.3436194254.
\end{aligned}
$$

A negative $K_F$ does not represent negative absorption: it is an algebraic term of the function being evaluated.

### B.4. The auxiliary quantity that depends on angle

**What we calculate:** $B_F$, the evaluation endpoint of the analytical expression for each cone.

$$
B_F=\frac{n_+}{2}-\sin^2\alpha
+\cos\alpha\sqrt{n_2-\sin^2\alpha}.
$$

$B_F$ is dimensionless; $n_+,n_2$ come from B.3 and $\alpha$ is 40° or 90°. In Python, it is converted to radians before calculating sine and cosine.

**For 40°:**

$$
\begin{aligned}
B_F(40^\circ)
&=\frac{3.17238121}{2}-(0.64278761)^2\\
&\quad+0.76604444\sqrt{2.17238121-(0.64278761)^2}\\
&=2.1890580229.
\end{aligned}
$$

**For 90°, cosine is zero and sine is one:**

$$
B_F(90^\circ)=\frac{3.17238121}{2}-1+0
=0.5861906050.
$$

These are two auxiliary evaluation quantities, not two transmissivities.

### B.5. Algebraic contribution of the $s$ polarization

**What we calculate:** $S_s$, the first polarization's contribution to the average before final normalization. To obtain it, we evaluate an antiderivative—an expression whose change between two endpoints gives the integral:

$$
F_s(x)=\frac{K_F^2}{6x^3}+\frac{K_F}{x}-\frac{x}{2},
\qquad S_s=F_s(B_F)-F_s(A_F).
$$

$x$ is a dimensionless algebraic argument; it is not a distance. It is replaced by $A_F$ and $B_F$. $F_s$ and $S_s$ are dimensionless mathematical results. $S_s$ corresponds to `Ts` in the code and is not yet a normalized physical transmissivity.

**Endpoint common to both angles:**

$$
\begin{aligned}
F_s(A_F)
&=\frac{(-0.3436194254)^2}{6(3.0600906050)^3}
 +\frac{-0.3436194254}{3.0600906050}
 -\frac{3.0600906050}{2}\\
&=-1.6416491533.
\end{aligned}
$$

**The 40° endpoint and its difference:**

$$
\begin{aligned}
F_s(B_F(40^\circ))
&=\frac{(-0.3436194254)^2}{6(2.1890580229)^3}
 +\frac{-0.3436194254}{2.1890580229}
 -\frac{2.1890580229}{2}\\
&=-1.2496243783,\\
S_s(40^\circ)&=-1.2496243783-(-1.6416491533)\\
&=0.3920247750.
\end{aligned}
$$

**The 90° endpoint and its difference:**

$$
\begin{aligned}
F_s(B_F(90^\circ))
&=\frac{(-0.3436194254)^2}{6(0.5861906050)^3}
 +\frac{-0.3436194254}{0.5861906050}
 -\frac{0.5861906050}{2}\\
&=-0.7815874733,\\
S_s(90^\circ)&=-0.7815874733-(-1.6416491533)\\
&=0.8600616800.
\end{aligned}
$$

Negative antiderivative values do not describe negative energy. Only their difference enters the average.

### B.6. Auxiliary quantities for the $p$ polarization

**What we calculate:** two dimensionless denominators that simplify the second part of the solution:

$$
q_A=2n_+A_F-n_-^2,
\qquad q_B=2n_+B_F-n_-^2.
$$

$q_A,q_B$ are called `qA`, `qB` in Python. They are not the factor $q$ for internal round trips from step 4; their subscripts indicate the endpoint at which the expression is evaluated. The other symbols come from B.3–B.4.

**Substitution:**

$$
\begin{aligned}
q_A&=2(3.17238121)(3.0600906050)-(1.17238121)^2\\
&=18.0410701708,\\
q_B(40^\circ)&=2(3.17238121)(2.1890580229)-(1.17238121)^2\\
&=12.5145753774,\\
q_B(90^\circ)&=2(3.17238121)(0.5861906050)-(1.17238121)^2\\
&=2.3447624200.
\end{aligned}
$$

### B.7. The five terms of the $p$ polarization, worked out

**What we calculate:** the five terms $P_1$ through $P_5$ of the analytical expression, called `Tp1` through `Tp5` in Python. All are dimensionless auxiliary quantities. None separately represents an optical path or a transmissivity; their signs and magnitudes can differ from those of a physical fraction. All logarithm arguments are dimensionless; $\ln$ is the natural logarithm, `np.log`.

**First term:**

$$
P_1=-\frac{2n_2(B_F-A_F)}{n_+^2}.
$$

$n_2,n_+,A_F,B_F$ are the auxiliary quantities already defined. The expression is evaluated once for each angle.

$$
\begin{aligned}
P_1(40^\circ)
&=-\frac{2(2.17238121)(2.1890580229-3.0600906050)}{(3.17238121)^2}\\
&=0.3760362354,\\
P_1(90^\circ)
&=-\frac{2(2.17238121)(0.5861906050-3.0600906050)}{(3.17238121)^2}\\
&=1.0680152063.
\end{aligned}
$$

**Second term:**

$$
P_2=-\frac{2n_2n_+}{n_-^2}\ln\left(\frac{B_F}{A_F}\right).
$$

In addition to the preceding auxiliary quantities, $n_-$ comes from B.3. The ratio in the logarithm compares algebraic endpoints, not light intensities.

$$
\begin{aligned}
P_2(40^\circ)
&=-\frac{2(2.17238121)(3.17238121)}{(1.17238121)^2}
\ln\left(\frac{2.1890580229}{3.0600906050}\right)\\
&=3.3591064440,\\
P_2(90^\circ)
&=-\frac{2(2.17238121)(3.17238121)}{(1.17238121)^2}
\ln\left(\frac{0.5861906050}{3.0600906050}\right)\\
&=16.5717958430.
\end{aligned}
$$

**Third term:**

$$
P_3=\frac{n_2}{2}\left(\frac{1}{B_F}-\frac{1}{A_F}\right).
$$

Only $n_2,A_F,B_F$ are involved, all dimensionless and already obtained.

$$
\begin{aligned}
P_3(40^\circ)
&=\frac{2.17238121}{2}
\left(\frac{1}{2.1890580229}-\frac{1}{3.0600906050}\right)\\
&=0.1412371301,\\
P_3(90^\circ)
&=\frac{2.17238121}{2}
\left(\frac{1}{0.5861906050}-\frac{1}{3.0600906050}\right)\\
&=1.4980111416.
\end{aligned}
$$

**Fourth term:**

$$
P_4=\frac{16n_2^2(n_2^2+1)}{n_+^3n_-^2}
\ln\left(\frac{q_B}{q_A}\right).
$$

$q_A,q_B$ are the denominators from B.6; the rest are auxiliary quantities from B.3. The whole term remains dimensionless.

$$
\begin{aligned}
P_4(40^\circ)
&=\frac{16(2.17238121)^2[(2.17238121)^2+1]}
 {(3.17238121)^3(1.17238121)^2}
 \ln\left(\frac{12.5145753774}{18.0410701708}\right)\\
&=-3.5993911116,\\[4pt]
P_4(90^\circ)
&=\frac{16(2.17238121)^2[(2.17238121)^2+1]}
 {(3.17238121)^3(1.17238121)^2}
 \ln\left(\frac{2.3447624200}{18.0410701708}\right)\\
&=-20.0801108573.
\end{aligned}
$$

**Fifth term:**

$$
P_5=\frac{16n_2^3}{n_+^3}
\left(\frac{1}{q_B}-\frac{1}{q_A}\right).
$$

These are the same dimensionless auxiliary quantities. This last term completes the analytical evaluation of the $p$ polarization.

$$
\begin{aligned}
P_5(40^\circ)
&=\frac{16(2.17238121)^3}{(3.17238121)^3}
\left(\frac{1}{12.5145753774}-\frac{1}{18.0410701708}\right)\\
&=0.1257602350,\\
P_5(90^\circ)
&=\frac{16(2.17238121)^3}{(3.17238121)^3}
\left(\frac{1}{2.3447624200}-\frac{1}{18.0410701708}\right)\\
&=1.9063750857.
\end{aligned}
$$

We add the five terms:

$$
S_p=P_1+P_2+P_3+P_4+P_5.
$$

$S_p$, called `Tp` in the code, is the dimensionless contribution of the second polarization before normalization. It is not yet the interface transmissivity.

$$
\begin{aligned}
S_p(40^\circ)
&=0.3760362354+3.3591064440+0.1412371301\\
&\quad-3.5993911116+0.1257602350\\
&=0.4027489329,\\[4pt]
S_p(90^\circ)
&=1.0680152063+16.5717958430+1.4980111416\\
&\quad-20.0801108573+1.9063750857\\
&=0.9640864193.
\end{aligned}
$$

Small differences that may appear when adding only the printed digits are due to rounding. Cancellation between terms with opposite signs is part of the analytical formula.

### B.8. Finally obtain the physical transmissivity of the surface

**Quantity sought:** the dimensionless average transmissivity $t_{\mathrm{av}}$. We now combine both polarizations and normalize the angular interval:

$$
t_{\mathrm{av}}=\frac{S_s+S_p}{2\sin^2\alpha}.
$$

$S_s$ comes from B.5; $S_p$ from B.7; $\alpha$ is the incident limit. The result is now a flux fraction for **one air→material interface**.

**Complete substitutions:**

$$
\begin{aligned}
t_\alpha
&=\frac{0.3920247750+0.4027489329}{2(0.6427876097)^2}\\
&=\frac{0.7947737079}{0.8263518223}
=\boxed{0.96178611},\\[5pt]
t_{12}
&=\frac{0.8600616800+0.9640864193}{2(1)^2}\\
&=\frac{1.8241480993}{2}
=\boxed{0.91207405}.
\end{aligned}
$$

We have returned to the results from step 3. No new physical properties have been introduced: we have simply worked through how `interface` evaluates the Fresnel average.

## How to follow these steps in Python

| Mathematical step | Part of `prospect.py` | Result passed to the next step |
| --- | --- | --- |
| 0. Inputs and spectral constants | `Prospect.__init__` | Traits, refractive index, and specific coefficients |
| 1–2. Absorption and internal transmissivity | `absorption` | `tau` for one layer |
| 3. Surfaces | `interface(40)` and `interface(90)` | `t_alpha` and `t12`; their complements and the reverse direction are calculated in `single_layer` |
| 4. Complete layer | `single_layer` | `Ra`, `Ta`, `r`, `t` |
| 5–7. Stack, leaf, and balance | `spectra` | Leaf reflectivity, transmissivity, and absorptance |
| Presentation of the result | `forward` | Spectral table for one leaf with fixed traits |

This is the order for **understanding the mathematical dependencies**. During execution, `__init__` calculates and stores surface transmissivities before calling `absorption`: they depend only on the refractive index, so they can be prepared once. No equation changes. The additional methods for sampling multiple leaves and creating LUTs are not needed to follow this example.

## Scope of the example and reading in Obsidian

The example uses positive, moderate absorption and `N = 1.5`. The code also handles the limit without absorption, where internal transmissivity equals one, and uses a conservative expression for the stack. The auxiliary quantities `inverse_b` and `power` from step 5 avoid raising a number greater than one to large powers. They are a rearrangement of the same Stokes equations.

The numerical agreement checks that we have followed the program. Assessing how closely this simulated leaf resembles a particular real leaf requires experimental measurements.

Equations are delimited by `$$` on separate lines; symbols within the text use `$`. This is the mathematical syntax that Obsidian should interpret in Reading view or Live Preview. Source mode shows the LaTeX text. Images are linked using relative paths: keep the `images` folder alongside this file. The figures have English labels and explanatory captions. The [illustration prompts](images/prompts.md) let you review how they were generated with the built-in image model.

## References: who contributes what

The names Beer–Lambert, Snell, and Fresnel refer to the optical laws used. These were not discovered by the authors of PROSPECT. The layer formulas, stacking, and constituent calibration have the following sources:

1. **Féret, J.-B., Berger, K., de Boissieu, F. and Malenovský, Z. (2021).** PROSPECT-PRO: separation of dry matter into proteins and CBC, and their coefficients. [Article, DOI 10.1016/j.rse.2020.112173](https://doi.org/10.1016/j.rse.2020.112173).
2. **Féret, J.-B., Gitelson, A. A., Noble, S. D. and Jacquemoud, S. (2017).** PROSPECT-D: representation of pigments, including anthocyanins, and the underlying constants. [Article, DOI 10.1016/j.rse.2017.03.004](https://doi.org/10.1016/j.rse.2017.03.004).
3. **Féret, J.-B. and de Boissieu, F. (2024).** Description of the R implementation `prospect`, used as the code reference. [JOSS, DOI 10.21105/joss.06027](https://joss.theoj.org/papers/10.21105/joss.06027).
4. **Jacquemoud, S. and Baret, F. (1990).** The PROSPECT model: connecting absorption, interfaces, and layers. Equation 11 gives the expression for $\tau$ and attributes it to Allen and colleagues. [DOI 10.1016/0034-4257(90)90100-Z](https://doi.org/10.1016/0034-4257(90)90100-Z); [text hosted by the author](https://www.ipgp.fr/~jacquemoud/publications/jacquemoud1990.pdf).
5. **Allen, W. A., Gausman, H. W., Richardson, A. J. and Thomas, J. R. (1969).** Interaction of isotropic light with a compact leaf layer. [DOI 10.1364/JOSA.59.001376](https://doi.org/10.1364/JOSA.59.001376).
6. **Stern, F. (1964).** Isotropic transmission between dielectrics and the relationship between propagation directions. [DOI 10.1364/AO.3.000111](https://doi.org/10.1364/AO.3.000111).
7. **Allen, W. A. (1973).** Integration of transmission through a dielectric surface; reference for `calctav`. [DOI 10.1364/JOSA.63.000664](https://doi.org/10.1364/JOSA.63.000664).
8. **Stokes, G. G. (1862).** Reflection and transmission of a stack of plates. [DOI 10.1098/rspl.1860.0119](https://doi.org/10.1098/rspl.1860.0119).
9. **Allen, W. A., Gausman, H. W. and Richardson, A. J. (1970).** Generalized layer model applied to leaves. [DOI 10.1364/JOSA.60.000542](https://doi.org/10.1364/JOSA.60.000542).
10. **Jacquemoud, S. and Ustin, S. L. (2019).** *Leaf Optical Properties*. Cambridge University Press. [Book, DOI 10.1017/9781108686457](https://doi.org/10.1017/9781108686457). Material read for this explanation: all of chapter 9, pp. 265–291; all of appendices D–F, pp. 439–454; and the beginning of chapter 8, pp. 229–235, including the section on layers and Stokes. These are the page numbers printed in the book, not the PDF viewer's counter.

**Connecting with your earlier documents.** Topics 2–10 from the earlier notes were retrieved and reviewed, especially [Topic 9 · Detailed PROSPECT](https://drive.google.com/file/d/1jnXEYmKMzOA9E_oESOODwYwhS8kSmvYJ/view) and [Topic 8 · Model Review](https://drive.google.com/file/d/1Lrwlon1ODDDK07gmJZSgtqOg93by6QBN/view). They provide teaching support and context; the equations in this guide are checked against the book, papers, and reference code. The 2019 book explains the core of PROSPECT; the specific separation of proteins and CBC comes from the later PROSPECT-PRO work [1].

**The same letter can change between sources.** In equation 9.3 of the book, $t_{12}$ corresponds to our $t_\alpha$: air→material entry under the initial cone. In this guide, we reserve $t_{12}$ for diffuse entry over 90°, as the code does. Equation 9.8 of the book combines the first layer and the stack, just like our step 6. It is important to compare the path and angular condition as well as the letter.

**A difference you will find when checking the book.** In the PDF consulted, equation 9.15 on p. 268 contains an inconsistent sign in the discriminant. Here, we retain the factored expression from the reference code in step 5.1, checked algebraically and numerically. That line of the book should not be copied verbatim into the program.

For PROSPECT-PRO, the [full March 2020 preprint](https://arxiv.org/abs/2003.11961) was consulted, not the 2021 published version. The original 1990 text, the PROSPECT-D manuscript, and the JOSS article were also consulted. Attributions of the earlier work were checked against PROSPECT and accessible primary metadata or abstracts; this does not claim that all those historical papers were read in full.

The reference source code is the [R package by Féret and de Boissieu](https://github.com/jbferet/prospect), version 2.0.1, commit `9719d36f440d11f4bde859a7ad8784ad11b5a2ed`; it was checked against [MATLAB](https://gitlab.com/jbferet/prospect_pro_matlab/-/tree/master), commit `720a8bd57b40a49d38da44f8d595ef009ebf95ca`. The index and coefficients in `dataSpec_PRO.txt` are preserved unchanged. Its SHA-256 is `cb2da8cef652ef90e666aef302689936d4ddf817c7908484a3fd06e1467fd3a5`.

For `Ant`, we use µg/cm², following PROSPECT-D and the R API; older MATLAB comments state nmol/cm² for the same numbers. No invented conversion is applied. Credit is retained for **Wout Verhoef, Christiaan van der Tol and Joris Timmermans** for optimizations from FLUSPECT, and for **Frédéric Baret** for the brown pigment coefficient. License: [GPL-3.0-only](LICENSE).

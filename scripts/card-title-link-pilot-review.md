# Taxi destination card pilot — manual visual review

Reviewed run [49054806763](https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/49054806763), artifact 16651072670, candidate commit `c0dfbf15514a85cac44e7a2ed0476a435e0ca2b2`.

- Full validation and inventory passed.
- Ordinary comparison passed; both capture modes passed all 48 real navigation checks, all sampled hit points, 72 exact metadata comparisons and 72 repeat capture checks.
- LCD-neutral comparison passed 32/36. Four remaining cases at 1365px (Haifa and Ein Bokek, hover and focus) were reviewed against original screenshots and amplified pixel differences. The image transform, geometry, source, text and measured styles are identical. Differences are concentrated in image rasterization during hover and rounded focus-outline edge pixels.
- The user approved proceeding after this targeted visual review. No general change to the pixel thresholds is authorized.

The raw LCD-neutral check remains strict and publishes its original outcome. This review applies only to the four cases above and the reviewed taxi-card implementation, not to later groups. Any other failure must be investigated separately.

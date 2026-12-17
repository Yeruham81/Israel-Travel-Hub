# Taxi destination card pilot — manual visual review

Reviewed run [49054806763](https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/49054806763), artifact 16651072670, candidate commit `c0dfbf15514a85cac44e7a2ed0476a435e0ca2b2`.

- Full validation and inventory passed.
- Ordinary comparison passed; both capture modes passed all 48 real navigation checks, all sampled hit points, 72 exact metadata comparisons and 72 repeat capture checks.
- LCD-neutral comparison passed 32/36. Four remaining cases at 1365px (Haifa and Ein Bokek, hover and focus) were reviewed against original screenshots and amplified pixel differences. The image transform, geometry, source, text and measured styles are identical. Differences are concentrated in image rasterization during hover and rounded focus-outline edge pixels.
- The user approved proceeding after this targeted visual review. No general change to the pixel thresholds is authorized.

The raw LCD-neutral check remains strict and publishes its original outcome. This review applies only to the four cases above and the reviewed taxi-card implementation, not to later groups. Any other failure must be investigated separately.

## Reproducible acceptance

Run [49057400113](https://github.com/Yeruham81/Israel-Travel-Hub/actions/runs/49057400113) reproduced exactly the four reviewed differences. The audit now records their raw result as failed and their separate manual-review status as accepted only for the original two source blobs, the exact destinations, the 1365px LCD-neutral comparison and the two specified states, within the measured per-case maxima. Geometry, CSS metadata, repeat capture and navigation checks still must pass. A larger deviation, a change in either taxi-card source blob, or any other failing case remains a failure. The shared raster threshold and the icon-card checks are unchanged.

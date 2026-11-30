# Rendering the hub hero film

The hero on the hub page is a pre-rendered film, made in Blender (Cycles) from the scripts in
`hero/blender/`. Every model is built by script. Textures and sky maps are CC0 files from
Poly Haven, kept in `hero/assets/` (not in git, about 61 MB).

## What you need

- Blender 4.5 LTS (https://www.blender.org/download/lts/4-5/).
- An NVIDIA GPU. RTX cards use OptiX; older cards use CUDA. The scripts choose by themselves.
- ffmpeg, for the interpolation step only.
- This folder: `hero/blender/` and `hero/assets/`, side by side as in the repo.

## Render chapter 1

Run from the repo root (or the folder that holds `hero/`). Each shot is 108 frames
(4.5 s at 24 fps). `--step 2` renders every other frame (54 frames for each shot).

```
blender -b --factory-startup -P hero/blender/film_ch1.py -- --shot 1853 --step 2
blender -b --factory-startup -P hero/blender/film_ch1.py -- --shot 1854 --step 2
```

Frames land in `hero/frames/ch1/<shot>/`. If a render stops, run the same command again: it
skips frames that are already on disk.

On a fast GPU (RTX 4090), drop `--step 2` to render all 108 frames of each shot and skip the
interpolation step below.

## Interpolate to 24 fps (only after `--step 2`)

Output frames are numbered 0001, 0002 and so on with no gaps, whatever the step.

```
ffmpeg -framerate 12 -start_number 1 -i hero/frames/ch1/1854/%04d.png -vf "minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1" -start_number 1 hero/frames/ch1/1854-24/%04d.png
```

## Grade

```
blender -b --factory-startup -P hero/blender/grade_seq.py -- hero/frames/ch1/1854-24 hero/frames/ch1/1854-graded monochrome
```

## Time per frame (1080p, 128 samples, measured or estimated)

| GPU | Per frame | Chapter 1 (2 x 54 frames) |
|---|---|---|
| GTX 1650 4 GB (owner's laptop) | about 5 to 6 min | about 10 h |
| RTX 4060 8 GB | about 45 s (estimate) | about 1.5 h |
| RTX 4090 24 GB | about 12 s (estimate) | about 25 min |

The scene build takes a few minutes before the first frame on any machine.

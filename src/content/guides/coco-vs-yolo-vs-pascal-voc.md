---
title: COCO vs YOLO vs Pascal VOC formats
description: How the COCO, YOLO and Pascal VOC annotation formats store a bounding box, when to use each one, and the mistakes that break conversion.
date: 2026-12-09
service: /services/custom-annotation/
serviceLabel: Dataset cleanup and format conversion
---
All three formats can describe the same box. They differ in where the numbers start, what they measure, and how files are organized.

## The same box in three formats

Take an image 640 pixels wide and 480 high. A box starts at (100, 120) and is 200 wide and 160 high.

| Format | Stored values | Meaning |
| --- | --- | --- |
| COCO | `100, 120, 200, 160` | left, top, width, height in pixels |
| YOLO | `0.3125, 0.4167, 0.3125, 0.3333` | center x, center y, width, height as fractions |
| Pascal VOC | `100, 120, 300, 280` | left, top, right, bottom in pixels |

## Which to choose

**COCO** keeps the whole dataset in one JSON file. It supports masks and keypoints, so it is a good master copy.

**YOLO** uses one text file per image. Choose it if you train YOLO models. Class names live in a separate file.

**Pascal VOC** uses one XML file per image. It is easy to read by eye and suits older detection code.

If unsure, store COCO and export the others.

## Mistakes that break conversion

- **Class numbers shift.** COCO IDs often start at 1 and may skip numbers. YOLO must start at 0 with no gaps.
- **Images resized after labeling.** Pixel formats become wrong. YOLO fractions survive a plain resize, but not a crop or padding.
- **Rotated photos.** Phone images can carry a rotation flag that some tools apply and others ignore.
- **Empty images.** An image with no objects is useful training data. In YOLO it needs an empty text file or none at all, depending on your trainer.

After any conversion, draw the boxes on twenty random images and look at them. It takes a minute and catches nearly all of these.

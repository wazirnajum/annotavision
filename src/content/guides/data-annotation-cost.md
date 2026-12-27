---
title: What drives data annotation cost
description: Why two annotation quotes for the same images can differ, how label type, density and review affect price, and how to lower your cost.
date: 2026-12-09
service: /services/image-annotation/
serviceLabel: Image annotation
---
Annotation is priced on human time. To predict a quote, estimate how long one item takes and how many times a person looks at it.

## Label type

A box takes two clicks. A polygon takes one click for each bend in the outline, so a bicycle costs far more than a book. Ask whether your model needs outlines. If it only counts objects, boxes are enough.

## Density

A price per image hides the number of objects in it. A crowded shelf can hold a hundred products. If density varies, ask for a price per label.

## Review

One pass is cheapest. A second reviewer adds time and removes many errors. For rare or safety-related classes you may want two people to label independently and a third to settle differences. You can review those classes heavily and the easy ones lightly.

## Unclear rules

This is the hidden cost. If guidelines change halfway, finished work is redone. Spend an hour on ten difficult examples before you start.

## Ways to pay less

1. **Remove near-duplicates.** Consecutive video frames teach the model little.
2. **Pre-label with a model**, then have people correct it. Check that correction is really faster, because bad pre-labels are slower than none.
3. **Label in rounds.** Train on the first batch and choose the next from what the model gets wrong.
4. **Drop classes you will not use.**

## Comparing quotes

Send every vendor the same fifty items and compare the results, then the price. Ask each whether the quote includes review, corrections, format conversion and the written guideline.

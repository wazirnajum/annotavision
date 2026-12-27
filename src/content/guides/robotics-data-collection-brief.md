---
title: How to write a robotics data brief
description: A one-page brief for robotics data collection, covering task, camera, variety, success rules and labels, with an example you can copy.
date: 2026-12-09
service: /robotics-data-collection/
serviceLabel: Robotics data collection
---
Most problems in a robot dataset start before filming. The operator did not know when the task ended, or every clip used the same cup. A one-page brief prevents both.

## Define the task by its start and end

"Clear the table" can mean ten things. Write the state before and the state after: "Start: one cup and one plate on the table, tray empty. End: both on the tray, hands out of frame." Anyone can now decide whether a clip is complete.

## Say what counts as success

Decide in advance whether a task still succeeds if the cup wobbles, is put down twice, or needs a second hand. Decide too whether you want failures. They are useful for some training methods, but only if they are labeled.

## Match the camera to your robot

Choose the view closest to the one your robot will have. Head and chest cameras suit humanoids. Wrist views suit arms. Then fix the resolution, frame rate and field of view. A wide lens keeps hands in frame but bends straight edges, so ask for calibration if you plan to undistort the video.

## Set quotas for variety

Without quotas, people film what is convenient. List what should vary and by how much: rooms, surfaces, object types, lighting, operators, left or right hand. Quotas also tell you which combinations you can hold back for testing.

## Choose labels last

Labels cost time, so ask only for what the model will read.

| Training goal | Useful labels |
| --- | --- |
| Pretraining on human video | Task name, clip quality |
| Imitation of one task | Success, start and end frames |
| Vision-language-action | Instruction text, step captions |
| Hand-object reasoning | Hand and object boxes, contact frames |

## An example brief

- **Task:** move a cup from table to tray.
- **Start and end:** cup upright on table; cup upright on tray, hand released.
- **Camera:** head-mounted, 1080p, 30 frames per second.
- **Variety:** five cup types, four rooms, three operators, both hands.
- **Reject if:** the hand leaves the frame while holding the cup.
- **Labels:** reach, grasp, move and place segments, plus success.

Try it on twenty clips. If you and the collector disagree on any of them, change the brief before filming more.

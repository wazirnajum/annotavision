export const METHODS = [
  { id: 'box', label: 'Bounding boxes', unit: 'label', service: 'image-annotation' },
  { id: 'polygon', label: 'Polygons or masks', unit: 'label', service: 'image-annotation' },
  { id: 'keypoints', label: 'Keypoint skeletons', unit: 'label', service: 'image-annotation' },
  { id: 'track', label: 'Video object tracks', unit: 'frame', service: 'video-annotation' },
  { id: 'cuboid', label: '3D cuboids', unit: 'label', service: 'lidar-3d-point-cloud-annotation' },
  { id: 'text', label: 'Text labels or rankings', unit: 'item', service: 'text-annotation-rlhf' },
  { id: 'audio', label: 'Audio transcription', unit: 'minute', service: 'audio-annotation' },
  { id: 'robot-video', label: 'Robot-learning video collection', unit: 'hour of footage', service: 'egocentric-video' },
] as const;
export type MethodId = (typeof METHODS)[number]['id'];
export const REVIEW = [
  { id: 'single', label: 'One annotator', factor: 1 },
  { id: 'second', label: 'Annotator plus second reviewer', factor: 1.3 },
  { id: 'consensus', label: 'Two annotators plus a tiebreaker', factor: 2.2 },
] as const;
export type ReviewId = (typeof REVIEW)[number]['id'];
/**
 * Your price per unit in US dollars. While a rate is null the estimator shows
 * "quote within 24 hours" instead of a number. Set rates only once you are sure of them.
 */
export const RATES: Record<MethodId, number | null> = { box: null, polygon: null, keypoints: null, track: null, cuboid: null, text: null, audio: null, 'robot-video': null };

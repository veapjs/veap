export function isGroupSegment(segment: string): boolean {
  return /^\(.+\)$/.test(segment);
}

export function isDynamicSegment(segment: string): boolean {
  return /^\[[^[\].]+\]$/.test(segment);
}

export function isCatchAllSegment(segment: string): boolean {
  return /^\[\.\.\..+\]$/.test(segment);
}

export function isOptionalCatchAllSegment(segment: string): boolean {
  return /^\[\[\.\.\..+\]\]$/.test(segment);
}

export function isParallelSlot(segment: string): boolean {
  return /^@.+$/.test(segment);
}

export function extractParamName(segment: string): string {
  if (isOptionalCatchAllSegment(segment)) {
    return segment.slice(5, -2);
  }
  if (isCatchAllSegment(segment)) {
    return segment.slice(4, -1);
  }
  if (isDynamicSegment(segment)) {
    return segment.slice(1, -1);
  }
  return segment;
}

export function segmentMatchesUrlPart(
  segment: string,
  urlPart: string,
): boolean {
  if (isGroupSegment(segment)) {
    return false;
  }
  if (isDynamicSegment(segment)) {
    return urlPart.length > 0;
  }
  if (isCatchAllSegment(segment) || isOptionalCatchAllSegment(segment)) {
    return false;
  }
  return segment === urlPart;
}

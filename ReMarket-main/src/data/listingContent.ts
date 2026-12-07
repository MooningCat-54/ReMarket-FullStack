const PRODUCT_DETAILS_MARKER = '\n\n---REMARKET_PRODUCT_DETAILS---\n';

export interface ParsedListingContent {
  description: string;
  details: string[];
}

export function combineListingContent(description: string, details: string[]): string {
  const cleanDescription = description.trim();
  const cleanDetails = details.map((detail) => detail.trim()).filter(Boolean);

  if (cleanDetails.length === 0) return cleanDescription;
  return `${cleanDescription}${PRODUCT_DETAILS_MARKER}${cleanDetails.join('\n')}`;
}

export function parseListingContent(content: string): ParsedListingContent {
  const markerIndex = content.indexOf(PRODUCT_DETAILS_MARKER);
  if (markerIndex === -1) return { description: content, details: [] };

  const description = content.slice(0, markerIndex).trim();
  const details = content
    .slice(markerIndex + PRODUCT_DETAILS_MARKER.length)
    .split('\n')
    .map((detail) => detail.trim())
    .filter(Boolean);

  return { description, details };
}

import type { CityName, Destination, DestinationCategory } from '../types/smarttour';

export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export interface ScoredDestination {
  destination: Destination;
  score: number;
  contentScore: number;
  popularityScore: number;
  interactionBoost: number;
  reasons: string[];
}

/**
 * Hybrid Content-Based + Popularity + Session Interaction Recommender
 * Uses cold-start fallback (popularity + category affinity) when no interaction history exists.
 */
export function recommendDestinations(
  destinations: Destination[],
  selectedInterests: DestinationCategory[],
  preferredCity: CityName | 'All',
  savedIds: string[],
  viewedCounts: Record<string, number>
): ScoredDestination[] {
  const hasHistory = savedIds.length > 0 || Object.keys(viewedCounts).length > 0;

  return destinations
    .map((dest) => {
      const reasons: string[] = [];

      // Content-based component (0..1)
      let contentScore = 0.25;
      if (selectedInterests.includes(dest.category)) {
        contentScore += 0.5;
        reasons.push(`Matches ${dest.category}`);
      }
      if (preferredCity !== 'All' && dest.city === preferredCity) {
        contentScore += 0.25;
        reasons.push(`Located in ${dest.city}`);
      }
      contentScore = Math.min(1, contentScore);

      // Popularity component (0..1)
      const popularityScore = dest.referencePopularity / 100;

      // Session behavioral interaction component (0..1)
      const views = viewedCounts[dest.id] ?? 0;
      const sameCitySaved = destinations.some(
        (d) => savedIds.includes(d.id) && d.city === dest.city && d.id !== dest.id
      );
      const sameCategorySaved = destinations.some(
        (d) =>
          savedIds.includes(d.id) && d.category === dest.category && d.id !== dest.id
      );

      let interactionBoost = 0;
      if (savedIds.includes(dest.id)) {
        interactionBoost += 0.35;
        reasons.push('Saved in your shortlist');
      } else {
        if (sameCategorySaved) {
          interactionBoost += 0.3;
          reasons.push('Similar to your saved category');
        }
        if (sameCitySaved) {
          interactionBoost += 0.25;
          reasons.push('Near another saved place');
        }
      }
      if (views > 0) {
        interactionBoost += Math.min(0.2, views * 0.08);
      }
      interactionBoost = Math.min(1, interactionBoost);

      // Weighted hybrid blend (cold-start shifts weight to content + popularity)
      const wContent = hasHistory ? 0.45 : 0.6;
      const wPop = hasHistory ? 0.25 : 0.4;
      const wInter = hasHistory ? 0.3 : 0.0;

      const total = wContent * contentScore + wPop * popularityScore + wInter * interactionBoost;
      if (reasons.length === 0) {
        reasons.push('High heritage popularity (cold-start recommendation)');
      }

      return {
        destination: dest,
        score: Number((total * 100).toFixed(1)),
        contentScore: Number((contentScore * 100).toFixed(0)),
        popularityScore: Number((popularityScore * 100).toFixed(0)),
        interactionBoost: Number((interactionBoost * 100).toFixed(0)),
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score);
}

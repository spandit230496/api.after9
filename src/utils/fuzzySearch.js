// High-Performance Fuzzy & Elastic-Style Search Matcher for Nocturnal Catalog
// Supports typo-tolerance (Levenshtein Distance), Token Matching, and Field Relevance Scoring.

export class FuzzySearch {
  /**
   * Calculate Levenshtein Distance between two words
   */
  static levenshtein(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;

    const matrix = [];
    for (let i = 0; i <= b.length; i++) matrix[i] = [i];
    for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        if (b.charAt(i - 1) === a.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }
    return matrix[b.length][a.length];
  }

  /**
   * Check if target contains query with typo tolerance
   */
  static isFuzzyMatch(word, query) {
    const w = word.toLowerCase().trim();
    const q = query.toLowerCase().trim();

    if (w.includes(q)) return { match: true, score: 1.0 };
    if (q.includes(w)) return { match: true, score: 0.8 };

    // Prefix match
    if (w.startsWith(q)) return { match: true, score: 0.9 };

    // Max allowed edits based on query length
    const maxDistance = q.length <= 3 ? 0 : q.length <= 6 ? 1 : 2;
    const distance = this.levenshtein(w, q);

    if (distance <= maxDistance) {
      return { match: true, score: Math.max(0.4, 1 - distance * 0.25) };
    }

    return { match: false, score: 0 };
  }

  /**
   * Score an item against search tokens with field boost weights:
   * Title weight: 4.0, SKU weight: 3.0, Category: 2.0, Tags: 2.0, Description: 1.0
   */
  static scoreItem(item, query) {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return 1.0;

    let totalScore = 0;

    const title = (item.title || item.name || '').toLowerCase();
    const sku = (item.sku || '').toLowerCase();
    const category = typeof item.category === 'object' ? (item.category?.name || '') : (item.category || '');
    const desc = (item.description || '').toLowerCase();
    const tags = Array.isArray(item.tags) ? item.tags.join(' ').toLowerCase() : '';

    const titleWords = title.split(/\s+/);
    const catWords = category.toLowerCase().split(/\s+/);

    for (const token of tokens) {
      let tokenMatched = false;

      // 1. Direct Title & Prefix match (Highest boost)
      if (title.includes(token)) {
        totalScore += 4.0;
        tokenMatched = true;
      } else {
        for (const tw of titleWords) {
          const res = this.isFuzzyMatch(tw, token);
          if (res.match) {
            totalScore += 3.0 * res.score;
            tokenMatched = true;
            break;
          }
        }
      }

      // 2. SKU Match
      if (sku.includes(token)) {
        totalScore += 3.5;
        tokenMatched = true;
      }

      // 3. Category Match
      if (category.toLowerCase().includes(token)) {
        totalScore += 2.5;
        tokenMatched = true;
      } else {
        for (const cw of catWords) {
          const res = this.isFuzzyMatch(cw, token);
          if (res.match) {
            totalScore += 2.0 * res.score;
            tokenMatched = true;
            break;
          }
        }
      }

      // 4. Tags Match
      if (tags.includes(token)) {
        totalScore += 2.0;
        tokenMatched = true;
      }

      // 5. Description Match
      if (desc.includes(token)) {
        totalScore += 1.0;
        tokenMatched = true;
      }

      if (!tokenMatched) {
        // Penalty for missing token
        totalScore -= 0.5;
      }
    }

    return totalScore;
  }

  /**
   * Filter and rank items by relevance
   */
  static search(items, query) {
    if (!query || !query.trim()) return items;

    const scored = items
      .map((item) => ({ item, score: this.scoreItem(item, query.trim()) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score);

    return scored.map((entry) => entry.item);
  }
}

import { esClient, isElasticsearchConnected } from '../config/elasticsearch.js';
import { FuzzySearch } from '../utils/fuzzySearch.js';
import { logger } from '../config/logger.js';

const INDEX_NAME = 'after9_products';

export class ElasticsearchService {
  /**
   * Initialize Index with custom analyzers and field boost mappings
   */
  static async initIndex() {
    if (!esClient) return;

    try {
      const exists = await esClient.indices.exists({ index: INDEX_NAME });
      if (!exists) {
        await esClient.indices.create({
          index: INDEX_NAME,
          body: {
            settings: {
              analysis: {
                analyzer: {
                  autocomplete: {
                    type: 'custom',
                    tokenizer: 'standard',
                    filter: ['lowercase', 'edge_ngram_filter'],
                  },
                },
                filter: {
                  edge_ngram_filter: {
                    type: 'edge_ngram',
                    min_gram: 2,
                    max_gram: 15,
                  },
                },
              },
            },
            mappings: {
              properties: {
                id: { type: 'keyword' },
                title: {
                  type: 'text',
                  boost: 4.0,
                  fields: {
                    autocomplete: { type: 'text', analyzer: 'autocomplete' },
                    keyword: { type: 'keyword' },
                  },
                },
                sku: { type: 'keyword', boost: 3.5 },
                categoryName: { type: 'text', boost: 2.5 },
                categorySlug: { type: 'keyword' },
                description: { type: 'text', boost: 1.0 },
                tags: { type: 'keyword', boost: 2.0 },
                price: { type: 'float' },
                mrp: { type: 'float' },
                stock: { type: 'integer' },
                isNightDrop: { type: 'boolean' },
                isFeatured: { type: 'boolean' },
                isActive: { type: 'boolean' },
                imageUrl: { type: 'keyword', index: false },
                createdAt: { type: 'date' },
              },
            },
          },
        });
        logger.info(`🔍 Elasticsearch index '${INDEX_NAME}' initialized successfully.`);
      }
    } catch (err) {
      logger.warn(`Elasticsearch index initialization error: ${err.message}`);
    }
  }

  /**
   * Index or Update a single Product document in Elasticsearch
   */
  static async indexProduct(product) {
    if (!esClient) return;

    try {
      const categoryName = typeof product.category === 'object' ? product.category?.name : (product.category || 'General');
      const categorySlug = typeof product.category === 'object' ? product.category?.slug : '';

      await esClient.index({
        index: INDEX_NAME,
        id: product.id,
        document: {
          id: product.id,
          title: product.title || product.name,
          sku: product.sku || '',
          categoryName,
          categorySlug,
          description: product.description || '',
          tags: product.tags || [],
          price: Number(product.price) || 0,
          mrp: Number(product.mrp || product.price) || 0,
          stock: Number(product.stock) || 0,
          isNightDrop: Boolean(product.isNightDrop),
          isFeatured: Boolean(product.isFeatured),
          isActive: Boolean(product.isActive ?? true),
          imageUrl: product.imageUrl || product.image || '',
          createdAt: product.createdAt || new Date().toISOString(),
        },
        refresh: true,
      });
    } catch (err) {
      logger.warn(`Elasticsearch indexing error for product ${product.id}: ${err.message}`);
    }
  }

  /**
   * Delete a Product from Elasticsearch index
   */
  static async deleteProduct(productId) {
    if (!esClient) return;

    try {
      await esClient.delete({
        index: INDEX_NAME,
        id: productId,
        refresh: true,
      });
    } catch (err) {
      logger.warn(`Elasticsearch delete error: ${err.message}`);
    }
  }

  /**
   * Query Elasticsearch with multi_match fuzzy DSL query
   */
  static async searchProducts(query, { category, isNightDrop, minPrice, maxPrice, limit = 20 } = {}) {
    if (esClient) {
      try {
        const mustQueries = [];
        const filterQueries = [{ term: { isActive: true } }];

        if (query && query.trim()) {
          mustQueries.push({
            multi_match: {
              query: query.trim(),
              fields: [
                'title^4.0',
                'title.autocomplete^2.5',
                'sku^3.5',
                'categoryName^2.5',
                'tags^2.0',
                'description^1.0',
              ],
              fuzziness: 'AUTO',
              prefix_length: 2,
              max_expansions: 50,
              operator: 'or',
            },
          });
        } else {
          mustQueries.push({ match_all: {} });
        }

        if (category && category !== 'all' && category !== 'ALL') {
          filterQueries.push({
            bool: {
              should: [
                { term: { categorySlug: category } },
                { match: { categoryName: category } },
              ],
            },
          });
        }

        if (isNightDrop !== undefined) {
          filterQueries.push({ term: { isNightDrop } });
        }

        if (minPrice !== undefined || maxPrice !== undefined) {
          const range = {};
          if (minPrice !== undefined) range.gte = Number(minPrice);
          if (maxPrice !== undefined) range.lte = Number(maxPrice);
          filterQueries.push({ range: { price: range } });
        }

        const response = await esClient.search({
          index: INDEX_NAME,
          size: limit,
          query: {
            bool: {
              must: mustQueries,
              filter: filterQueries,
            },
          },
        });

        const hits = response.hits?.hits || [];
        return hits.map((h) => ({
          ...h._source,
          _score: h._score,
        }));
      } catch (err) {
        logger.warn(`Elasticsearch search execution error (${err.message}). Falling back to local engine.`);
      }
    }

    return null;
  }
}

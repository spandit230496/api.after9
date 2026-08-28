import { Client } from '@elastic/elasticsearch';
import { logger } from './logger.js';
import dotenv from 'dotenv';
dotenv.config();

const esNode = process.env.ELASTICSEARCH_NODE || process.env.ELASTICSEARCH_URL || 'http://localhost:9200';
const esApiKey = process.env.ELASTICSEARCH_API_KEY || null;
const esUsername = process.env.ELASTICSEARCH_USERNAME || null;
const esPassword = process.env.ELASTICSEARCH_PASSWORD || null;

let esClient = null;
let isElasticsearchConnected = false;

try {
  const clientOptions = {
    node: esNode,
    maxRetries: 2,
    requestTimeout: 3000,
  };

  if (esApiKey) {
    clientOptions.auth = { apiKey: esApiKey };
  } else if (esUsername && esPassword) {
    clientOptions.auth = { username: esUsername, password: esPassword };
  }

  esClient = new Client(clientOptions);

  // Check connection status asynchronously
  esClient
    .ping()
    .then(() => {
      isElasticsearchConnected = true;
      logger.info(`🔍 Connected to Elasticsearch Cluster at ${esNode}`);
    })
    .catch((err) => {
      isElasticsearchConnected = false;
      logger.warn(`🔍 Elasticsearch node (${esNode}) offline or unreachable (${err.message}). Using high-speed in-memory fuzzy search engine fallback.`);
    });
} catch (err) {
  logger.warn(`Could not initialize Elasticsearch client: ${err.message}`);
}

export { esClient, isElasticsearchConnected };

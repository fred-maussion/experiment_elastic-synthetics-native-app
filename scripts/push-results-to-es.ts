const fs = require('fs');
const path = require('path');
const { Client } = require('@elastic/elasticsearch');
const dotenv = require('dotenv');

dotenv.config();

const { ELASTIC_CLOUD_ID, ELASTIC_API_KEY, PLAYWRIGHT_RESULTS_PATH, ELASTIC_INDEX_NAME } = process.env;

const DEFAULT_RESULTS_PATH = '../playwright-report/results.json';
const DEFAULT_INDEX_NAME = 'playwright-tests';

const resultsPath = path.resolve(__dirname, PLAYWRIGHT_RESULTS_PATH || DEFAULT_RESULTS_PATH);
const indexName = ELASTIC_INDEX_NAME || DEFAULT_INDEX_NAME;

const log = {
  info: (message: string) => console.log(`[INFO] ${message}`),
  success: (message: string) => console.log('\x1b[32m%s\x1b[0m', `[SUCCESS] ${message}`),
  warn: (message: string) => console.warn('\x1b[33m%s\x1b[0m', `[WARN] ${message}`),
  error: (message: string, error?: any) => {
    console.error('\x1b[31m%s\x1b[0m', `[ERROR] ${message}`);
    if (error) {
      console.error(error);
    }
  },
};

interface TestRun {
  duration: number;
}

interface TestCase {
  expectedStatus: 'passed' | 'failed' | 'timedOut' | 'skipped';
  results: TestRun[];
}

interface Spec {
  title: string;
  ok: boolean;
  tests: TestCase[];
}

interface TestSuite {
  title: string;
  file: string;
  specs: Spec[];
  suites?: TestSuite[];
}

interface ProjectConfig {
  name: string;
}

interface ReportConfig {
  projects?: ProjectConfig[];
}

interface PlaywrightReport {
  config: ReportConfig;
  suites: TestSuite[];
}

async function createIndexTemplate(client: typeof Client) {
  log.info('🔧 Creating index template (if it does not exist)...');
  try {
    await client.indices.putIndexTemplate({
      name: 'playwright-tests-template',
      index_patterns: [`${indexName}*`],
      template: {
        mappings: {
          properties: {
            '@timestamp': { type: 'date' },
            'project_name': { type: 'keyword' },
            'test.title': { type: 'text', fields: { keyword: { type: 'keyword' } } },
            'test.status': { type: 'keyword' },
            'test.duration_ms': { type: 'long' },
            'test.file': { type: 'keyword' },
            'test.suite': { type: 'keyword' },
          },
        },
      },
    });
    log.success('✅ Index template is up to date.');
  } catch (err) {
    log.error('Failed to create index template.', err);
    throw err;
  }
}

function prepareBulkBody(report: PlaywrightReport): any[] {
  const body: any[] = [];
  const projectName = report.config?.projects?.[0]?.name || 'default';

  const extractTestsFromSuite = (suite: TestSuite) => {
    for (const spec of suite.specs || []) {
      for (const test of spec.tests || []) {
        // Le premier résultat contient les informations de la seule exécution
        const result = test.results[0];
        if (!result) continue; // Ignorer s'il n'y a pas de résultat

        const doc = {
          '@timestamp': new Date().toISOString(),
          'project_name': projectName,
          test: {
            title: spec.title,
            status: test.expectedStatus,
            duration_ms: result.duration,
            file: suite.file,
            suite: suite.title,
          },
        };
        body.push({ index: { _index: indexName } });
        body.push(doc);
      }
    }

    for (const nestedSuite of suite.suites || []) {
      extractTestsFromSuite(nestedSuite);
    }
  };

  for (const topLevelSuite of report.suites || []) {
    extractTestsFromSuite(topLevelSuite);
  }

  return body;
}

async function sendBulkRequest(client: typeof Client, body: any[]) {
  log.info(`📤 Sending bulk request with ${body.length / 2} documents...`);
  
  try {
    const response = await client.bulk({
      refresh: true,
      body,
    });

    if (response.errors) {
      log.error('Errors occurred during bulk insert.');
      const erroredDocuments = response.items.filter((item: any) => item.index?.error);
      erroredDocuments.forEach((item: any) => {
        log.error(`Failed to index document. Reason:`, item.index.error);
      });
    } else {
      log.success(`✅ Successfully pushed ${response.items.length} documents to index "${indexName}".`);
    }
  } catch (err) {
    log.error('Failed to send bulk request.', err);
    throw err;
  }
}

async function main() {
  log.info('🚀 Starting script...');

  if (!ELASTIC_CLOUD_ID || !ELASTIC_API_KEY) {
    log.error('Cloud ID or API Key is missing. Check your .env file.');
    process.exit(1);
  }

  const client = new Client({
    cloud: { id: ELASTIC_CLOUD_ID },
    auth: { apiKey: ELASTIC_API_KEY },
  });

  await client.ping()
    .then(() => log.success('🔌 Successfully connected to Elasticsearch.'))
    .catch((err: any) => {
      log.error('Elasticsearch cluster is down or unreachable.', err);
      process.exit(1);
    });

  if (!fs.existsSync(resultsPath)) {
    log.error(`Results file not found at: ${resultsPath}`);
    process.exit(1);
  }
  log.info(`📁 Found results file at: ${resultsPath}`);
  
  const rawData = fs.readFileSync(resultsPath, 'utf-8');
  const report: PlaywrightReport = JSON.parse(rawData);
  log.success('✅ JSON parsed successfully.');

  await createIndexTemplate(client);
  const body = prepareBulkBody(report);

  if (body.length === 0) {
    log.warn('⚠️ No test results found to push. Exiting.');
    return;
  }
  
  await sendBulkRequest(client, body);
}

main().catch((error) => {
  log.error('A fatal error stopped the script.', error);
  process.exit(1);
});


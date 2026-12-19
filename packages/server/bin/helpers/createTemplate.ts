import fs from 'node:fs';
import path from 'node:path';

import { DEFAULT } from '@/utils/constants';

import { APP_PATH } from '../../src/utils/constants/appPath';

interface CreateTemplateOptions {
  apiType: 'full' | 'graphql-playground' | 'graphql' | 'rest-playground' | 'rest' | 'ws';
  baseUrl: string;
  port: number;
  staticPath: string;
  withTypescript: boolean;
}

export const createTemplate = (options: CreateTemplateOptions) => {
  const language = options.withTypescript ? 'ts' : 'js';
  const templatePath = path.join(
    import.meta.dirname,
    '..',
    `templates/${language}/${options.apiType}`
  );

  let mockServerConfig = fs.readFileSync(`${templatePath}/mock-server.config.${language}`, 'utf8');

  if (options.staticPath !== '/') {
    mockServerConfig = mockServerConfig.replace(
      `port: ${DEFAULT.PORT}`,
      `port: ${DEFAULT.PORT},\n\u0020\u0020\u0020\u0020staticPath: '${options.staticPath}'`
    );
  }

  const baseUrl = options.baseUrl === '/' ? '' : `, baseUrl: '${options.baseUrl}'`;
  mockServerConfig = mockServerConfig.replace(
    `port: ${DEFAULT.PORT}`,
    `port: ${options.port}${baseUrl}`
  );

  fs.writeFileSync(`${APP_PATH}/mock-server.config.${language}`, mockServerConfig);
};

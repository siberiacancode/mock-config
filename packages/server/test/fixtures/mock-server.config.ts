import { mock } from '../../index';
import { healthResponse } from './health-response';

export default mock({
  configs: [{ kind: 'rest', method: 'get', path: '/health', data: healthResponse }]
});

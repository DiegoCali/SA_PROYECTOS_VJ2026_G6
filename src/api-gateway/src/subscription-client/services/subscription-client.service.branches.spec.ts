import { SubscriptionClientService } from './subscription-client.service';

describe('SubscriptionClientService — branches', () => {
  it('constructor admite client undefined', () => {
    const service = new SubscriptionClientService(undefined as never);
    expect(service).toBeDefined();
  });
});

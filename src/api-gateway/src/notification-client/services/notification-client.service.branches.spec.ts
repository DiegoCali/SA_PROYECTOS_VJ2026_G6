import { NotificationClientService } from './notification-client.service';

describe('NotificationClientService — branches', () => {
  it('constructor admite client undefined', () => {
    const service = new NotificationClientService(undefined as never);
    expect(service).toBeDefined();
  });
});

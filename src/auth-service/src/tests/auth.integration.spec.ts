import * as grpc from '@grpc/grpc-js';
import * as protoLoader from '@grpc/proto-loader';
import { join } from 'path';

const PROTO_PATH = join(__dirname, '../../../protobufs/auth.proto');
const GRPC_URL = process.env.GRPC_URL || 'localhost:50051';  // ← CAMBIADO a localhost

let authClient: any;

beforeAll(async () => {
  console.log('📁 Loading proto from:', PROTO_PATH);
  console.log('🔗 Connecting to:', GRPC_URL);
  
  const packageDefinition = await protoLoader.load(PROTO_PATH, {
    keepCase: false,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  
  const proto = grpc.loadPackageDefinition(packageDefinition) as any;
  authClient = new proto.auth.AuthService(
    GRPC_URL,
    grpc.credentials.createInsecure()
  );
  
  console.log('✅ gRPC client created');
});

describe('Auth Service - Integration Tests', () => {
  let testEmail: string;
  let accessToken: string;
  let userId: string;

  test('RegisterUser - should register a new user', (done) => {
    testEmail = `test-${Date.now()}@example.com`;
    
    authClient.RegisterUser({
      name: 'Test User',
      email: testEmail,
      password: 'Test123456!'
    }, (error: any, response: any) => {
      if (error) {
        console.error('❌ Register error:', error);
        done(error);
        return;
      }
      console.log('📝 Register response:', response);
      expect(response.success).toBe(true);
      expect(response.userId).toBeDefined();
      expect(response.accessToken).toBeDefined();
      userId = response.userId;
      accessToken = response.accessToken;
      console.log('✅ User registered:', userId);
      done();
    });
  });

  test('Login - should login with valid credentials', (done) => {
    authClient.Login({
      email: testEmail,
      password: 'Test123456!'
    }, (error: any, response: any) => {
      if (error) {
        console.error('❌ Login error:', error);
        done(error);
        return;
      }
      expect(response.success).toBe(true);
      expect(response.accessToken).toBeDefined();
      accessToken = response.accessToken;
      console.log('✅ Login successful');
      done();
    });
  });

  test('ValidateToken - should validate token', (done) => {
    authClient.ValidateToken({
      token: accessToken
    }, (error: any, response: any) => {
      if (error) {
        console.error('❌ Validate error:', error);
        done(error);
        return;
      }
      expect(response.isValid).toBe(true);
      expect(response.userId).toBe(userId);
      console.log('✅ Token validated');
      done();
    });
  });
});
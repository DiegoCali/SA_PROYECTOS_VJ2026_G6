import dotenv from 'dotenv';

dotenv.config();

export default {
    DB_HOST: process.env.DB_HOST || 'localhost',
    DB_PORT: parseInt(process.env.DB_PORT || '5432'),
    DB_USER: process.env.DB_USER || 'postgres',
    DB_PASSWORD: process.env.DB_PASSWORD || 'password',
    DB_NAME: process.env.DB_NAME || 'catalog_service_db',
    PORT: parseInt(process.env.PORT || '8080'),
    ENV: process.env.ENV || 'local'
};
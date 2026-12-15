import 'dotenv/config';

function required(name: string): string {
    const value = process.env[name];
    if(!value) {
        throw new Error(`Missing environment variable ${name}`)
    } 
    return value;
}

export const config = {
    databaseUrl: required('DATABASE_URL'),
    jwtSecret : required('JWT_SECRET'),
    port : Number(process.env.PORT ?? 4000),
    timezone : process.env.APP_TIMEZONE ?? 'Asia/Karachi',
    ip: process.env.IP_ADDRESS ?? '0.0.0.0'
};
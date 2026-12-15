import { readFileSync } from "fs";
import path from 'path';
import { pool } from "./pool";

async function main() {
    for(const file of ['Schema.sql', 'Seed.sql']) {
        await pool.query(readFileSync(path.join(__dirname, file), 'utf8'));
        console.log(`Applied ${file}`)
    }

    await pool.end();
}

main().catch((err) => {console.log(err); process.exit(1)});
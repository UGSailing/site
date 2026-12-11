#!/usr/bin/env node
/**
 * Pull public content from the live site (ugentsailing.be) into the local database.
 *
 * Reads the public ZenStack REST API of the live site and writes straight to Postgres
 * with Prisma, so the local Next.js server does NOT need to be running. Only the
 * database (and `pnpm run db:generate` having been run once) is required.
 *
 * Media files are downloaded to `public/<filepath>` (e.g. public/uploads/foo.jpg) so
 * the filepaths stored in the DB resolve locally exactly like they do in production.
 *
 * Usage:
 *   node scripts/pull-prod-data.mjs [--clean] [--no-media] [--source https://ugentsailing.be]
 *
 *   --clean     Delete all local content (events, partners, boards, media rows, ...) before
 *               importing, so the local DB becomes an exact mirror. Auth tables (users,
 *               accounts, sessions, roles) are never touched.
 *   --no-media  Skip downloading media files (DB rows are still imported).
 *   --source    Base URL to pull from (default: $SOURCE_URL or https://ugentsailing.be).
 *
 * Users are not exposed by the public API, so `media.uploadedById` is set to null.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import prismaPkg from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

const { PrismaClient } = prismaPkg;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = path.join(ROOT, 'public');

// ---------- args / env ----------
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => {
    const i = args.indexOf(name);
    return i !== -1 ? args[i + 1] : undefined;
};

dotenv.config({ path: path.join(ROOT, '.env.local'), quiet: true });

const SOURCE = (opt('--source') || process.env.SOURCE_URL || 'https://ugentsailing.be').replace(/\/$/, '');
const CLEAN = flag('--clean');
const MEDIA = !flag('--no-media');

if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set (expected in .env.local or the environment).');
    process.exit(1);
}
// Inside docker, the DB is reachable under the compose service name (same as src/prisma/index.ts)
if (process.env.DB_HOST) {
    process.env.DATABASE_URL = process.env.DATABASE_URL.replace(/@([^:/]+)/, `@${process.env.DB_HOST}`);
}

// ---------- model config ----------
// Order matters: parents before children. `delegate` is the Prisma client property,
// `table` the SQL table (for resetting autoincrement sequences).
const MODELS = [
    { api: 'media',               delegate: 'media',               table: null },
    { api: 'position',            delegate: 'position',            table: 'positions' },
    { api: 'board',               delegate: 'board',               table: 'boards' },
    { api: 'boardMember',         delegate: 'boardMember',         table: 'boardmembers' },
    { api: 'boardMemberYear',     delegate: 'boardMemberYear',     table: 'boardmember_year' },
    { api: 'boardMemberPosition', delegate: 'boardMemberPosition', table: 'boardmember_position' },
    { api: 'partner',             delegate: 'partner',             table: 'partners' },
    { api: 'vacancy',             delegate: 'vacancy',             table: 'vacancies' },
    { api: 'event',               delegate: 'event',               table: 'events' },
    { api: 'news',                delegate: 'news',                table: 'news' },
];

// ---------- fetching ----------
async function fetchJson(url) {
    const res = await fetch(url, { headers: { Accept: 'application/vnd.api+json' } });
    if (!res.ok) throw new Error(`GET ${url} -> ${res.status} ${res.statusText}`);
    return res.json();
}

async function fetchAll(model) {
    const rows = [];
    const limit = 100; // requested page size; the server may return fewer
    let offset = 0;
    for (;;) {
        const body = await fetchJson(`${SOURCE}/api/model/rest/${model}?page[offset]=${offset}&page[limit]=${limit}`);
        for (const item of body.data) rows.push({ id: item.id, ...item.attributes });
        if (!body.links?.next || body.data.length === 0) break;
        // Advance by what was actually returned, so a server-side cap below `limit` doesn't skip rows
        offset += body.data.length;
    }
    return rows;
}

// ---------- media files ----------
async function downloadMedia(rows) {
    let downloaded = 0, skipped = 0;
    const failed = [];
    const queue = [...rows];
    const worker = async () => {
        for (let m; (m = queue.shift()); ) {
            const rel = m.filepath.replace(/^\/+/, '');
            const dest = path.join(PUBLIC_DIR, rel);
            if (!dest.startsWith(PUBLIC_DIR + path.sep)) { failed.push(`${m.filepath} (unsafe path)`); continue; }
            let fh;
            try {
                // Open once and do the size check + write through the same handle, so the file
                // can't be swapped (e.g. for a symlink) between checking and writing.
                await fs.mkdir(path.dirname(dest), { recursive: true });
                const { O_RDWR, O_CREAT, O_NOFOLLOW } = fs.constants;
                fh = await fs.open(dest, O_RDWR | O_CREAT | O_NOFOLLOW, 0o644);
                const { size } = await fh.stat();
                if (size === m.size) { skipped++; continue; }
                const res = await fetch(`${SOURCE}/${rel.split('/').map(encodeURIComponent).join('/')}`);
                if (!res.ok) throw new Error(`HTTP ${res.status}`);
                const buf = Buffer.from(await res.arrayBuffer());
                if (typeof m.size === 'number' && buf.length !== m.size) {
                    throw new Error(`size mismatch: got ${buf.length} bytes, expected ${m.size}`);
                }
                await fh.truncate(0);
                await fh.write(buf, 0, buf.length, 0);
                downloaded++;
            } catch (e) {
                failed.push(`${m.filepath} (${e.message})`);
            } finally {
                await fh?.close();
            }
        }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
    console.log(`  media files: ${downloaded} downloaded, ${skipped} already present, ${failed.length} failed`);
    for (const f of failed) console.warn(`    ! ${f}`);
}

// ---------- main ----------
async function main() {
    console.log(`Pulling from ${SOURCE}`);
    const data = {};
    for (const m of MODELS) {
        data[m.api] = await fetchAll(m.api);
        console.log(`  ${m.api}: ${data[m.api].length}`);
    }

    // Users aren't public, so we can't keep the uploader link.
    for (const row of data.media) row.uploadedById = null;

    if (MEDIA) await downloadMedia(data.media);

    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
    try {
        await prisma.$transaction(async (tx) => {
            if (CLEAN) {
                // children first
                for (const m of [...MODELS].reverse()) await tx[m.delegate].deleteMany({});
                console.log('  cleaned local content tables');
            }
            for (const m of MODELS) {
                for (const row of data[m.api]) {
                    const { id, ...rest } = row;
                    if (m.api === 'media') {
                        // filepath is unique: drop a local row that uses the same file under another
                        // id (the file itself is overwritten by production's copy anyway). Rows that
                        // pointed at it get their link cleared (ON DELETE SET NULL).
                        await tx.media.deleteMany({ where: { filepath: row.filepath, NOT: { id } } });
                    }
                    await tx[m.delegate].upsert({ where: { id }, create: row, update: rest });
                }
            }
            // We inserted explicit ids, so bump the autoincrement sequences past them.
            for (const m of MODELS) {
                if (!m.table) continue;
                await tx.$executeRawUnsafe(
                    `SELECT setval(pg_get_serial_sequence('"${m.table}"', 'id'), COALESCE(MAX(id), 1), MAX(id) IS NOT NULL) FROM "${m.table}"`
                );
            }
        }, { timeout: 120_000, maxWait: 10_000 });
    } finally {
        await prisma.$disconnect();
    }
    console.log('Done.');
}

main().catch((e) => {
    console.error(e);
    process.exit(1);
});

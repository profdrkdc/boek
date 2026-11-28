import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Source of truth = de mappen public/audio/<TAAL> en public/video/<TAAL>.
 * Dit script genereert src/data/media.json, dat door App.tsx geïmporteerd wordt.
 * Zo verdwijnt een verwijderde asset automatisch uit de build.
 *
 * Optionele curation: public/media-meta.json met
 *   { "<bestandsnaam>": { "title": "...", "duration": "06:09" } }
 * ontbrekende velden worden afgeleid uit de bestandsnaam.
 */

const PUBLIC_DIR = path.resolve(__dirname, './public');
const META_FILE = path.join(PUBLIC_DIR, 'media-meta.json');
const OUTPUT_FILE = path.resolve(__dirname, './src/data/media.json');

const LANGS = ['nl', 'en'];
const MEDIA_DIRS = {
    audio: 'audio',
    video: 'video',
};

let meta = {};
if (fs.existsSync(META_FILE)) {
    try {
        meta = JSON.parse(fs.readFileSync(META_FILE, 'utf-8'));
    } catch (err) {
        console.warn(`media-meta.json kon niet geparseerd worden (${err.message}); curation genegeerd.`);
    }
}

function titleFromFilename(file) {
    const base = file.replace(/\.[^.]+$/, '');
    const fromMeta = meta[file]?.title;
    if (fromMeta) return fromMeta;
    return base.replace(/_/g, ' ').trim();
}

function idFor(lang, type, file) {
    const seed = `${lang}/${type}/${file}`;
    let hash = 0;
    for (let i = 0; i < seed.length; i++) {
        hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
    }
    return `${type === 'video' ? 'vid' : 'aud'}-${hash.toString(16).padStart(8, '0')}`;
}

function listMedia(lang, type) {
    const dir = path.join(PUBLIC_DIR, MEDIA_DIRS[type], lang.toUpperCase());
    if (!fs.existsSync(dir)) {
        console.warn(`Map niet gevonden (overgeslagen): ${dir}`);
        return [];
    }

    const extensions = type === 'audio' ? ['.m4a', '.mp3', '.ogg', '.wav'] : ['.mp4', '.webm', '.mov'];
    const files = fs
        .readdirSync(dir)
        .filter((f) => extensions.includes(path.extname(f).toLowerCase()))
        .sort((a, b) => a.localeCompare(b, 'nl'));

    return files.map((file) => {
        const item = {
            id: idFor(lang, type, file),
            title: titleFromFilename(file),
            type,
            url: `/${MEDIA_DIRS[type]}/${lang.toUpperCase()}/${file}`,
        };
        const duration = meta[file]?.duration;
        if (duration) item.duration = duration;
        return item;
    });
}

const output = {};

for (const lang of LANGS) {
    const items = [...listMedia(lang, 'audio'), ...listMedia(lang, 'video')];
    output[lang] = items;
    console.log(`${lang}: ${items.length} media-items`);
}

const outputDir = path.dirname(OUTPUT_FILE);
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

fs.writeFileSync(OUTPUT_FILE, JSON.stringify(output, null, 2));
console.log(`Media-index gegenereerd: ${OUTPUT_FILE}`);
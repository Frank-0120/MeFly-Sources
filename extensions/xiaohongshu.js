/**
 * MeFly 解析扩展：小红书视频解析
 * 用法：工具箱 → 视频解析 → 管理扩展 → 粘贴脚本导入，或从本地文件导入（.js）
 */
const DESKTOP_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchText(url, headers, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { headers, signal: controller.signal });
        const text = await res.text();
        if (!res.ok) throw new Error('页面请求失败（' + res.status + '）');
        return { text, finalUrl: res.url || url };
    } catch (e) {
        if (e && e.name === 'AbortError') throw new Error('解析超时，请检查网络后重试');
        throw e instanceof Error ? e : new Error('网络请求失败');
    } finally {
        clearTimeout(timer);
    }
}

function unescapeUrl(u) {
    return u.replace(/\\u002F/g, '/').replace(/\\\//g, '/').replace(/\\u0026/g, '&').replace(/&amp;/g, '&');
}

function findDeep(root, pred, depth = 0) {
    if (!root || typeof root !== 'object' || depth > 12) return null;
    if (Array.isArray(root)) {
        for (const item of root) {
            const r = findDeep(item, pred, depth + 1);
            if (r) return r;
        }
        return null;
    }
    const hit = pred(root);
    if (hit) return hit;
    for (const k of Object.keys(root)) {
        const r = findDeep(root[k], pred, depth + 1);
        if (r) return r;
    }
    return null;
}

function extractJsonAfter(html, marker) {
    const idx = html.indexOf(marker);
    if (idx < 0) return null;
    const start = html.indexOf('{', idx);
    if (start < 0) return null;
    let depth = 0;
    let inStr = false;
    let esc = false;
    for (let i = start; i < html.length; i += 1) {
        const ch = html[i];
        if (inStr) {
            if (esc) esc = false;
            else if (ch === '\\') esc = true;
            else if (ch === '"') inStr = false;
            continue;
        }
        if (ch === '"') inStr = true;
        else if (ch === '{') depth += 1;
        else if (ch === '}') {
            depth -= 1;
            if (depth === 0) {
                try {
                    return JSON.parse(html.slice(start, i + 1));
                } catch {
                    return null;
                }
            }
        }
    }
    return null;
}

function resolutionLabel(w, h) {
    if (!w || !h) return '原画';
    const short = Math.min(w, h);
    if (short >= 2160) return '4K';
    if (short >= 1080) return '1080P';
    if (short >= 720) return '720P';
    if (short >= 480) return '480P';
    return short + 'P';
}

module.exports = {
    platform: 'xiaohongshu',
    name: '小红书视频解析',
    match: ['xiaohongshu.com', 'xhslink.com'],
    async resolve({ url }) {
        const inputUrl = url;
        const headers = { 'User-Agent': DESKTOP_UA };
        const page = await fetchText(inputUrl, Object.assign({}, headers, { Referer: 'https://www.xiaohongshu.com/' }));
        const finalUrl = page.finalUrl;
        const noteId = (finalUrl.match(/(?:explore|discovery\/item|note)\/([0-9a-f]{16,})/) || [])[1]
            || (inputUrl.match(/(?:explore|discovery\/item|note)\/([0-9a-f]{16,})/) || [])[1]
            || '';
        let html = page.text;
        if (html.indexOf('__INITIAL_STATE__') < 0 && noteId) {
            try {
                const alt = await fetchText('https://www.xiaohongshu.com/explore/' + noteId, Object.assign({}, headers, { Referer: 'https://www.xiaohongshu.com/' }));
                html = alt.text;
            } catch {
                // 继续解析已有页面
            }
        }
        const rawState = extractJsonAfter(html, '__INITIAL_STATE__');
        if (!rawState) throw new Error('小红书解析失败：可能是图文笔记或需要登录查看');
        const found = findDeep(rawState, obj => {
            const note = obj.note || obj.noteDetail || obj;
            const video = note.video;
            if (!video) return null;
            const media = video.media || {};
            const streams = media.stream || {};
            const h264 = streams.h264 || streams.h265 || streams.av1 || [];
            const first = h264.find(x => x && (x.masterUrl || x.master_url || (x.backupUrls && x.backupUrls[0]) || (x.backup_urls && x.backup_urls[0])));
            const url2 = unescapeUrl(String((first && (first.masterUrl || first.master_url || (first.backupUrls && first.backupUrls[0]) || (first.backup_urls && first.backup_urls[0]))) || ''));
            if (!url2) return null;
            const imgList = note.imageList || [];
            const cover = unescapeUrl(String((imgList[0] && (imgList[0].urlDefault || imgList[0].url)) || (video.image && video.image.firstFrame) || ''));
            return {
                title: String(note.title || note.desc || '小红书视频'),
                cover,
                url: url2,
                w: first ? first.width : video.width,
                h: first ? first.height : video.height,
                dur: (video.capa && video.capa.duration) || (note.video && note.video.duration),
            };
        });
        if (!found) throw new Error('小红书解析失败：没有找到视频流（可能是图文笔记）');
        return {
            platform: '小红书',
            title: found.title.slice(0, 60) || '小红书视频',
            cover: found.cover,
            videoUrl: found.url,
            resolution: resolutionLabel(Number(found.w), Number(found.h)),
            durationSec: Math.round(Number(found.dur) || 0),
            headers: { 'User-Agent': DESKTOP_UA, Referer: 'https://www.xiaohongshu.com/' },
        };
    },
};

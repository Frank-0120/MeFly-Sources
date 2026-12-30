/**
 * MeFly 解析扩展：抖音视频解析
 * 用法：工具箱 → 视频解析 → 管理扩展 → 粘贴脚本导入，或从本地文件导入（.js）
 */
const MOBILE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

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
    platform: 'douyin',
    name: '抖音视频解析',
    match: ['douyin.com', 'iesdouyin.com'],
    async resolve({ url }) {
        const inputUrl = url;
        const headers = { 'User-Agent': MOBILE_UA };
        let id = (inputUrl.match(/(?:video|note|modal_id=)\/?(\d{10,})/) || [])[1] || '';
        let finalUrl = inputUrl;
        if (!id) {
            const page = await fetchText(inputUrl, headers);
            finalUrl = page.finalUrl;
            id = (finalUrl.match(/(?:video|note|modal_id=)\/?(\d{10,})/) || [])[1]
                || (page.text.match(/(?:aweme_id|item_id|modal_id)"?\s*[:=]\s*"?(\d{10,})/) || [])[1]
                || '';
        }
        if (!id) throw new Error('没有从链接里识别出抖音作品编号');

        // 1) 公开 iteminfo 接口
        try {
            const api = await fetchText(
                'https://www.iesdouyin.com/web/api/v2/aweme/iteminfo/?item_ids=' + id,
                Object.assign({}, headers, { Referer: 'https://www.douyin.com/' }),
            );
            const json = JSON.parse(api.text);
            const item = json.item_list && json.item_list[0];
            if (item) {
                const video = item.video || {};
                const play = video.play_addr || video.play_addr_h264 || video.download_addr || {};
                let url2 = unescapeUrl(String((play.url_list && play.url_list[0]) || ''));
                if (url2) {
                    url2 = url2.replace('/playwm/', '/play/').replace('playwm', 'play');
                    const cover = unescapeUrl(String((video.cover && video.cover.url_list && video.cover.url_list[0]) || (video.dynamic_cover && video.dynamic_cover.url_list && video.dynamic_cover.url_list[0]) || ''));
                    return {
                        platform: '抖音',
                        title: String(item.desc || '抖音视频').slice(0, 80) || '抖音视频',
                        cover,
                        videoUrl: url2,
                        resolution: resolutionLabel(video.width, video.height),
                        durationSec: Math.round((Number(video.duration) || 0) / 1000),
                        headers: { 'User-Agent': MOBILE_UA, Referer: 'https://www.douyin.com/' },
                    };
                }
            }
        } catch {
            // 接口失效时继续尝试分享页
        }

        // 2) 分享页 _ROUTER_DATA
        const share = await fetchText('https://www.iesdouyin.com/share/video/' + id + '/', headers);
        const data = extractJsonAfter(share.text, '_ROUTER_DATA');
        const found = data
            ? findDeep(data, obj => {
                  const v = obj.video;
                  if (!v || typeof v !== 'object') return null;
                  const play = v.play_addr || v.play_addr_h264 || v.download_addr;
                  const u = play && play.url_list && play.url_list[0];
                  if (!u) return null;
                  return {
                      title: String(obj.desc || obj.title || ''),
                      url: unescapeUrl(String(u)),
                      cover: unescapeUrl(String((v.cover && v.cover.url_list && v.cover.url_list[0]) || '')),
                      w: v.width,
                      h: v.height,
                      dur: v.duration,
                  };
              })
            : null;
        if (found) {
            return {
                platform: '抖音',
                title: found.title.slice(0, 80) || '抖音视频',
                cover: found.cover,
                videoUrl: found.url.replace('/playwm/', '/play/').replace('playwm', 'play'),
                resolution: resolutionLabel(Number(found.w), Number(found.h)),
                durationSec: Math.round((Number(found.dur) || 0) / 1000),
                headers: { 'User-Agent': MOBILE_UA, Referer: 'https://www.douyin.com/' },
            };
        }
        throw new Error('抖音解析失败：链接可能已失效或作品不是公开视频');
    },
};

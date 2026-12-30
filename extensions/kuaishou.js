/**
 * MeFly 解析扩展：快手视频解析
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

module.exports = {
    platform: 'kuaishou',
    name: '快手视频解析',
    match: ['kuaishou.com', 'chenzhongtech', 'gifshow'],
    async resolve({ url }) {
        const inputUrl = url;
        const headers = { 'User-Agent': MOBILE_UA };
        const page = await fetchText(inputUrl, headers);
        const html = page.text;
        let finalUrl = page.finalUrl;
        let photoId = (finalUrl.match(/(?:short-video|photo|fw\/photo)\/([A-Za-z0-9_-]+)/) || [])[1]
            || (inputUrl.match(/(?:short-video|photo)\/([A-Za-z0-9_-]+)/) || [])[1]
            || '';
        if (!photoId) {
            const m = html.match(/(?:photoId|photo_id)"?\s*[:=]\s*"?([A-Za-z0-9_-]{6,})/);
            photoId = m ? m[1] : '';
        }
        let targetHtml = html;
        if (photoId && !/"srcNoMark"|"photoUrl"/.test(html)) {
            try {
                const alt = await fetchText('https://v.m.chenzhongtech.com/fw/photo/' + photoId, headers);
                targetHtml = alt.text;
                finalUrl = alt.finalUrl;
            } catch {
                // 保留原页面继续正则提取
            }
        }
        const candidates = [
            /"srcNoMark"\s*:\s*"([^"]+)"/,
            /"photoUrl"\s*:\s*"([^"]+)"/,
            /"mainMvUrls"\s*:\s*\[\s*\{\s*"url"\s*:\s*"([^"]+)"/,
            /"url"\s*:\s*"(https?:\\?\/\\?\/[^"]*?\.mp4[^"]*)"/,
        ];
        let videoUrl = '';
        for (const re of candidates) {
            const m = targetHtml.match(re);
            if (m && m[1]) {
                videoUrl = unescapeUrl(m[1]);
                break;
            }
        }
        if (!videoUrl) throw new Error('快手解析失败：没有找到无水印视频地址');
        const rawTitle = (targetHtml.match(/"caption"\s*:\s*"([^"]+)"/) || [])[1]
            || (targetHtml.match(/<title>([^<]+)<\/title>/) || [])[1]
            || '快手视频';
        const title = rawTitle.replace(/\\"/g, '"');
        const cover = unescapeUrl(
            (targetHtml.match(/"coverUrl"\s*:\s*"([^"]+)"/) || [])[1]
            || (targetHtml.match(/"coverUrls"\s*:\s*\[\s*\{\s*"url"\s*:\s*"([^"]+)"/) || [])[1]
            || '',
        );
        const durMs = Number((targetHtml.match(/"duration"\s*:\s*(\d+)/) || [])[1] || 0);
        return {
            platform: '快手',
            title: title.slice(0, 80) || '快手视频',
            cover,
            videoUrl,
            resolution: '原画',
            durationSec: durMs > 1000 ? Math.round(durMs / 1000) : Math.round(durMs),
            headers: { 'User-Agent': MOBILE_UA, Referer: finalUrl || 'https://www.kuaishou.com/' },
        };
    },
};

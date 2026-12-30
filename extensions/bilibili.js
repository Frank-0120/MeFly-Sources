/**
 * MeFly 解析扩展：B站视频解析
 * 取公开视频的 html5 单流 mp4 直链，下载时需要带 Referer 头。
 * 用法：工具箱 → 视频解析 → 管理扩展 → 粘贴脚本导入，或从本地文件导入（.js）
 */
const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Referer: 'https://www.bilibili.com/',
    Accept: 'application/json, text/plain, */*',
};

async function getJson(url, timeoutMs = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { headers: HEADERS, signal: controller.signal });
        if (!res.ok) throw new Error('网络请求失败（' + res.status + '）');
        const json = await res.json();
        if (json.code !== 0 || json.data == null) throw new Error(json.message || '接口返回异常（' + json.code + '）');
        return json.data;
    } catch (e) {
        if (e && e.name === 'AbortError') throw new Error('请求超时，请检查网络后重试');
        throw e instanceof Error ? e : new Error('网络请求失败');
    } finally {
        clearTimeout(timer);
    }
}

function cleanHtml(input) {
    const s = typeof input === 'string' ? input : '';
    return s
        .replace(/<[^>]+>/g, '')
        .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
        .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(parseInt(n, 10)))
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&#39;/g, "'")
        .replace(/&nbsp;/g, ' ')
        .replace(/\r/g, '')
        .trim();
}

async function fetchText(url, headers, timeoutMs = 15000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        const res = await fetch(url, { headers, signal: controller.signal });
        const text = await res.text();
        return { text, finalUrl: res.url || url };
    } finally {
        clearTimeout(timer);
    }
}

module.exports = {
    platform: 'bilibili',
    name: 'B站视频解析',
    match: ['bilibili.com', 'b23.tv'],
    async resolve({ url }) {
        const inputUrl = url;
        let bvid = (inputUrl.match(/BV[0-9A-Za-z]{10,12}/) || [])[0] || '';
        if (!bvid) {
            const page = await fetchText(inputUrl, { 'User-Agent': HEADERS['User-Agent'] });
            bvid = (page.finalUrl.match(/BV[0-9A-Za-z]{10,12}/) || [])[0]
                || (page.text.match(/BV[0-9A-Za-z]{10,12}/) || [])[0]
                || '';
        }
        if (!bvid) throw new Error('没有从链接里识别出 B站视频编号');

        const detail = await getJson('https://api.bilibili.com/x/web-interface/view?bvid=' + encodeURIComponent(bvid));
        const pages = (detail.pages || []).filter(p => typeof p.cid === 'number');
        const first = pages[0];
        const cid = first ? Number(first.cid) : Number(detail.cid || 0);
        if (!cid) throw new Error('B站视频没有可播放的分P');

        const data = await getJson(
            'https://api.bilibili.com/x/player/playurl?bvid=' + encodeURIComponent(bvid) + '&cid=' + cid + '&qn=64&fnval=1&fnver=0&fourk=0&platform=html5&high_quality=1',
        );
        const durl = (data.durl && data.durl[0]) || null;
        const videoUrl = (durl && (durl.url || (durl.backup_url && durl.backup_url[0]))) || '';
        if (!videoUrl) throw new Error('该视频暂不提供公开播放地址，可以到 B 站客户端观看');

        const cover = detail.pic ? (detail.pic.startsWith('//') ? 'https:' + detail.pic : detail.pic) : '';
        return {
            platform: 'B站',
            title: cleanHtml(detail.title) || 'B站视频',
            cover,
            videoUrl,
            resolution: '720P',
            durationSec: Math.round(Number(detail.duration) || Number(first && first.duration) || 0),
            headers: {
                Referer: 'https://www.bilibili.com/',
                'User-Agent': HEADERS['User-Agent'],
            },
        };
    },
};

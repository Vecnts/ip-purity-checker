const form = document.getElementById('form');
const input = document.getElementById('ip');
const result = document.getElementById('result');
const button = form.querySelector('button');
const historyBox = document.getElementById('history');
const historyList = document.getElementById('history-list');
const HISTORY_KEY = 'ip-purity-history';
const HISTORY_MAX = 8;

const HOSTING_WORDS = [
  'hosting', 'cloud', 'datacenter', 'data center', 'server', 'vps',
  'amazon', 'google', 'microsoft', 'azure', 'oracle', 'digitalocean',
  'linode', 'vultr', 'ovh', 'hetzner', 'alibaba', 'tencent', 'cloudflare',
  'akamai', 'fastly', 'leaseweb', 'contabo', 'scaleway', 'upcloud',
  'choopa', 'm247', 'datacamp', 'hostinger', 'namecheap', 'godaddy',
];
const RESIDENTIAL_WORDS = [
  'telecom', 'broadband', 'cable', 'fiber', 'fibre', 'communications',
  'internet', 'mobile', 'wireless', 'ntt', 'ocn', 'kddi', 'so-net',
  'charter', 'comcast', 'verizon', 'at&t', 'spectrum', 'cox', 'bt ',
  'deutsche telekom', 'orange', 'vodafone', 'telefonica', 'telstra',
  'china telecom', 'china unicom', 'china mobile', 'optage', 'jcom',
];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function isValidIp(ip) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    return ip.split('.').every((part) => Number(part) <= 255 && String(Number(part)) === String(Number(part)));
  }
  // IPv6：交给 URL 解析器校验，顺带挡住明显非法的写法
  if (ip.includes(':')) {
    try {
      new URL(`http://[${ip}]/`);
      return /^[0-9a-fA-F:]+$/.test(ip.replace(/::/g, ':'));
    } catch {
      return false;
    }
  }
  return false;
}

function judge(org) {
  const text = (org || '').toLowerCase();
  const hostingHit = HOSTING_WORDS.find((w) => text.includes(w));
  const residentialHit = RESIDENTIAL_WORDS.find((w) => text.includes(w));
  if (hostingHit && !residentialHit) {
    return {
      level: 'hosting', label: '机房 / 托管倾向',
      text: `运营商名称命中「${hostingHit}」，看起来是云服务/机房，纯净度通常偏低，注册类场景容易被标记。`,
    };
  }
  if (residentialHit && !hostingHit) {
    return {
      level: 'residential', label: '住宅宽带倾向',
      text: `运营商名称命中「${residentialHit}」，看起来是宽带/电信类，偏住宅属性，相对干净（仍不保证风控判定）。`,
    };
  }
  if (hostingHit && residentialHit) {
    return {
      level: 'unknown', label: '信号冲突',
      text: `运营商名称同时命中「${hostingHit}」和「${residentialHit}」，单靠名称判断不了，建议结合更多数据库交叉确认。`,
    };
  }
  return {
    level: 'unknown', label: '无法判断',
    text: '无法仅凭运营商名称判断类型，建议再结合其他数据库交叉确认。',
  };
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`接口返回 ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function queryPrimary(ip) {
  const url = ip ? `https://ipapi.co/${encodeURIComponent(ip)}/json/` : 'https://ipapi.co/json/';
  const data = await fetchJson(url);
  if (data.error) throw new Error(data.reason || '查询失败');
  return data;
}

async function querySecondary(ip) {
  // 第二数据源只做交叉核对，失败不影响主结果
  try {
    const url = ip ? `https://ipwho.is/${encodeURIComponent(ip)}` : 'https://ipwho.is/';
    const data = await fetchJson(url);
    return data && data.success !== false ? data : null;
  } catch {
    return null;
  }
}

function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

function renderHistory() {
  const items = loadHistory();
  historyBox.hidden = items.length === 0;
  historyList.innerHTML = items
    .map((ip) => `<button type="button" class="chip" data-ip="${escapeHtml(ip)}">${escapeHtml(ip)}</button>`)
    .join('');
}

function saveHistory(ip) {
  if (!ip) return;
  const items = [ip, ...loadHistory().filter((item) => item !== ip)].slice(0, HISTORY_MAX);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(items));
  } catch {
    // 隐私模式等场景存不下就算了，不影响查询
  }
  renderHistory();
}

historyList.addEventListener('click', (event) => {
  const chip = event.target.closest('[data-ip]');
  if (!chip) return;
  input.value = chip.dataset.ip;
  form.requestSubmit();
});

document.getElementById('clear-history').addEventListener('click', () => {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // 同上，忽略
  }
  renderHistory();
});

function crossCheck(primary, secondary) {
  if (!secondary) return '第二数据源（ipwho.is）无结果，未能交叉核对。';
  const notes = [];
  const primaryCountry = (primary.country_code || '').toUpperCase();
  const secondaryCountry = (secondary.country_code || '').toUpperCase();
  if (primaryCountry && secondaryCountry) {
    notes.push(primaryCountry === secondaryCountry
      ? `两源国家一致（${primaryCountry}）`
      : `两源国家不一致（${primaryCountry} / ${secondaryCountry}）`);
  }
  const primaryAsn = String(primary.asn || '').replace(/^AS/i, '');
  const secondaryAsn = String(secondary.connection?.asn || '');
  if (primaryAsn && secondaryAsn) {
    notes.push(primaryAsn === secondaryAsn
      ? `ASN 一致（AS${primaryAsn}）`
      : `ASN 不一致（AS${primaryAsn} / AS${secondaryAsn}）`);
  }
  const secondaryOrg = secondary.connection?.org || secondary.connection?.isp;
  if (secondaryOrg) notes.push(`第二源运营商：${secondaryOrg}`);
  const typeLabels = { hosting: '机房/托管', residential: '住宅', business: '商业', mobile: '移动网络' };
  const secondaryType = secondary.connection?.type;
  if (secondaryType) notes.push(`第二源网络类型：${typeLabels[secondaryType] || secondaryType}`);
  return notes.length ? `交叉核对：${notes.join('；')}。` : '第二数据源无可比字段。';
}

async function runQuery(ip) {
  button.disabled = true;
  button.textContent = '查询中…';
  try {
    const [primary, secondary] = await Promise.all([queryPrimary(ip), querySecondary(ip)]);
    const verdict = judge(primary.org);
    const place = [primary.country_name, primary.region, primary.city].filter(Boolean).join(' ');
    const coords = primary.latitude != null && primary.longitude != null
      ? `${primary.latitude}, ${primary.longitude}` : '-';
    const summary = [
      `IP: ${primary.ip}`,
      `归属地: ${place || '-'}`,
      `运营商: ${primary.org || '-'}`,
      `ASN: ${primary.asn || '-'}`,
      `判断: ${verdict.label}`,
    ].join('\n');

    result.hidden = false;
    result.innerHTML = `
      <p class="badge badge-${verdict.level}">${escapeHtml(verdict.label)}</p>
      <dl>
        <dt>IP</dt><dd>${escapeHtml(primary.ip)}${primary.version ? `（${escapeHtml(primary.version)}）` : ''}</dd>
        <dt>归属地</dt><dd>${escapeHtml(place || '-')}</dd>
        <dt>运营商</dt><dd>${escapeHtml(primary.org || '-')}</dd>
        <dt>ASN</dt><dd>${escapeHtml(primary.asn || '-')}</dd>
        <dt>网络段</dt><dd>${escapeHtml(primary.network || '-')}</dd>
        <dt>时区</dt><dd>${escapeHtml(primary.timezone || '-')}（UTC${escapeHtml(primary.utc_offset || '')}）</dd>
        <dt>坐标</dt><dd>${escapeHtml(coords)}</dd>
      </dl>
      <p class="verdict">${escapeHtml(verdict.text)}</p>
      <p class="cross">${escapeHtml(crossCheck(primary, secondary))}</p>
      <button type="button" id="copy-summary" class="ghost">复制结果摘要</button>`;

    document.getElementById('copy-summary').addEventListener('click', async (event) => {
      try {
        await navigator.clipboard.writeText(summary);
        event.target.textContent = '已复制';
      } catch {
        event.target.textContent = '复制失败，请手动选中';
      }
      setTimeout(() => { event.target.textContent = '复制结果摘要'; }, 2000);
    });

    saveHistory(primary.ip);
  } catch (err) {
    result.hidden = false;
    const message = err.name === 'AbortError' ? '查询超时' : err.message;
    result.innerHTML = `<p class="error">查询失败：${escapeHtml(message)}。接口可能限流，稍后再试。</p>`;
  } finally {
    button.disabled = false;
    button.textContent = '查询';
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const ip = input.value.trim();
  if (ip && !isValidIp(ip)) {
    result.hidden = false;
    result.innerHTML = '<p class="error">请输入合法的 IPv4 / IPv6 地址，或留空查本机出口。</p>';
    return;
  }
  runQuery(ip);
});

renderHistory();

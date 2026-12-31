const form = document.getElementById('form');
const input = document.getElementById('ip');
const result = document.getElementById('result');
const button = form.querySelector('button');

const HOSTING_WORDS = ['hosting', 'cloud', 'datacenter', 'data center', 'server', 'vps', 'amazon', 'google', 'microsoft', 'azure', 'digitalocean', 'linode', 'vultr', 'ovh', 'hetzner', 'alibaba', 'tencent'];
const RESIDENTIAL_WORDS = ['telecom', 'broadband', 'cable', 'fiber', 'fibre', 'communications', 'internet', 'mobile', 'wireless'];

function judge(org) {
  const text = (org || '').toLowerCase();
  if (HOSTING_WORDS.some((w) => text.includes(w))) {
    return '运营商看起来是云服务/机房，纯净度通常偏低，注册类场景容易被标记。';
  }
  if (RESIDENTIAL_WORDS.some((w) => text.includes(w))) {
    return '运营商看起来是宽带/电信类，偏住宅属性，相对干净（仍不保证风控判定）。';
  }
  return '无法仅凭运营商名称判断类型，建议再结合其他数据库交叉确认。';
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const ip = input.value.trim();
  if (ip && !/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)) {
    result.hidden = false;
    result.innerHTML = '<p class="error">请输入合法的 IPv4 地址，或留空查本机出口。</p>';
    return;
  }
  button.disabled = true;
  button.textContent = '查询中…';
  try {
    const url = ip ? `https://ipapi.co/${ip}/json/` : 'https://ipapi.co/json/';
    const res = await fetch(url);
    const data = await res.json();
    if (data.error) throw new Error(data.reason || '查询失败');
    result.hidden = false;
    result.innerHTML = `
      <dl>
        <dt>IP</dt><dd>${data.ip}</dd>
        <dt>归属地</dt><dd>${data.country_name || '-'} ${data.region || ''} ${data.city || ''}</dd>
        <dt>运营商</dt><dd>${data.org || '-'}</dd>
        <dt>ASN</dt><dd>${data.asn || '-'}</dd>
        <dt>时区</dt><dd>${data.timezone || '-'}</dd>
      </dl>
      <p class="verdict">${judge(data.org)}</p>`;
  } catch (err) {
    result.hidden = false;
    result.innerHTML = `<p class="error">查询失败：${err.message}。接口可能限流，稍后再试。</p>`;
  } finally {
    button.disabled = false;
    button.textContent = '查询';
  }
});

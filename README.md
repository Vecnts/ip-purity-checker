# ip-purity-checker

IP 纯净度自查小工具：输入 IPv4（或留空查本机出口），显示归属地、运营商、ASN，并按运营商类型粗判是住宅宽带还是机房 IP。

数据来自 [ipapi.co](https://ipapi.co) 公开接口。粗判仅供参考，公开数据库不能保证任何服务的风控判定结果。

## 本地预览

直接打开 `index.html`，或：

```bash
npx serve .
```

## 部署到 Vercel

Import 本仓库，Framework Preset 选 **Other**，默认设置部署。

# ip-purity-checker

IP 纯净度自查小工具：输入 IPv4 / IPv6（或留空查本机出口），显示归属地、运营商、ASN、网络段和时区，并按运营商类型粗判是住宅宽带还是机房 IP。

## 功能

- 支持 IPv4 与 IPv6，留空查当前出口 IP
- 双数据源交叉核对：主源 [ipapi.co](https://ipapi.co)，第二源 [ipwho.is](https://ipwho.is)，对比国家与 ASN 是否一致
- 三档判断徽标（住宅宽带倾向 / 机房托管倾向 / 无法判断），并说明命中的运营商关键词
- 一键复制结果摘要
- 最近查询历史（只存浏览器 localStorage，最多 8 条，可清空）
- 深色模式跟随系统，移动端自适应

粗判仅供参考，公开数据库不能保证任何服务的风控判定结果。

## 本地预览

直接打开 `index.html`，或：

```bash
npx serve .
```

## 部署到 Vercel

Import 本仓库，Framework Preset 选 **Other**，默认设置部署。

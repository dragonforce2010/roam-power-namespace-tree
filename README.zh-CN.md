# Roam Power Namespace Tree 命名空间树

**Logseq 风格的命名空间树（Project/Alpha/Specs）：显示在左侧栏和每个父页面上——展开、筛选、跳转，一键新建子页面。**

![Roam Power Namespace Tree](docs/media/hero.png)

▶ **[在 YouTube 看演示](https://youtu.be/b312nU-oXBc)** · [50 秒看完 10 个 Roam Power 插件](https://youtu.be/i9vgICCSAX0)

[English](README.md)

## 为什么用它

- **Roam 的文件夹。** 命名空间是 Roam 唯一的页面层级，现在可以像文件夹一样浏览。
- **如实呈现结构。** 只因子页面而存在的路径以斜体虚拟节点显示；数字表示下面有多少页面。
- **大图谱也流畅。** 只渲染展开的分支；筛选保留匹配项及其祖先；方向键导航。
- **页面上也有。** 父页面显示一行“3 个子页面 ▸”，可直接**新建子页面**。

## 安装

1. 在 Roam 左侧栏打开 **Roam Depot**。
2. 搜索 **Roam Power Namespace Tree**，点击 **Install**。
3. 设置位于 **Settings → Roam Power Namespace Tree**。

## 使用

1. 打开左侧栏：**命名空间**位于快捷方式下方。
2. 点击打开（Shift+点击：侧栏），▸ 展开，输入即可筛选。
3. 在父页面上展开子页面面板，新建子页面。

![demo](docs/media/demo.gif)

## 命令

- Namespace Tree: Refresh
- Namespace Tree: New child page of this page

## 设置

- 左侧栏显示树
- 命名空间页面上显示子页面
- 隐藏 roam/* 页面
- 隐藏匹配正则的标题
- 排序：字母（拼音）/ 最近编辑
- 界面语言

## 隐私与数据

只读，除非你主动新建子页面。

## 已知限制

- `1/2`、`11/30/2026` 这类标题和 URL 不会被当作命名空间。

## 质量

使用 Roam 自带的 React 与 Blueprint（不打包 UI 框架），提供 English 与简体中文界面，适配明暗主题。禁用后它添加的一切都会被移除。经过单元测试与真实 Roam graph 中的端到端测试。

## 许可

MIT © 2026 Michael Zhang (dragonforce2010)

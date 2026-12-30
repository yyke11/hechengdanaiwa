# 0人能合出奶蛙

十二级原创 3D 奶黄软陶物理掉落合成小游戏——纯前端零依赖、零构建、零外部 CDN，直接推送到 GitHub 即可开启 **GitHub Pages** 在线游玩。

<p align="center">
  <img src="./assets/preview.png" alt="0人能合出奶蛙封面" width="320" />
</p>

## 游戏特色

- **十二级原创奶蛙家族**：`奶豆豆 → 比耶小蛙 → 啾啾蛙 → 吱吱蛙 → 汪汪蛙 → 蹦蹦蛙 → 呆呆蛙 → 酷酷蛙 → 摸肚大蛙 → 哈哈大蛙 → 奶神大蛙 → 飞升神蛙`
- **双神飞升彩蛋**：两只 Lv.12「飞升神蛙」相撞会触发双重金白冲击环、28 颗粒子、强震屏并额外奖励 **+1024 分**，同时清出大片空间
- **物理手感优化**：6 子步碰撞解算、落稳自动停止持续旋转、2x–3x 高分屏 Retina 渲染、前 5 级优先分批加载 + 失败重试
- **声音体验**：内置无缝循环背景音乐 + Web Audio API 合成音效（投放气泡音、升调合成音、双神飞升和弦、晃动音效），一键静音并记忆偏好
- **全端操作**：
  - 手机端：触摸左右拖动瞄准、松手掉落（防误滚动）
  - 电脑端：鼠标移动瞄准点击掉落；也支持 `A/D` 或 `←/→` 移动、`空格/Enter` 掉落、`S` 晃动、`R` 重开

## 本地预览

直接双击 `index.html` 即可在浏览器运行，或用任意静态服务器打开：

```bash
python -m http.server 8080
# 打开 http://localhost:8080
```

## 三步发布到 GitHub Pages

1. 在 GitHub 新建一个公开仓库（例如 `lingren-naiwa`）。
2. 在本目录打开终端执行：

```bash
git init
git add .
git commit -m "init: 0人能合出奶蛙"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```

3. 打开仓库 **Settings → Pages → Build and deployment**：
   - **Source** 选 `Deploy from a branch`
   - **Branch** 选 `main`，目录选 `/ (root)`，点击 **Save**
   - 等待约 1 分钟即可获得在线地址：`https://<你的用户名>.github.io/<你的仓库名>/`

## 目录结构

```text
.
├── index.html          # 页面入口
├── style.css           # 响应式暖奶油界面样式
├── .nojekyll           # 禁用 Jekyll 加速静态资源托管
├── js/
│   ├── data.js         # 12 级角色配置与本地素材路径
│   ├── physics.js      # 物理碰撞、合成与双神飞升渲染引擎
│   ├── audio.js        # 循环 BGM + Web Audio 音效
│   └── app.js          # 输入交互、图鉴、存档与动画循环
└── assets/
    ├── sprites/        # 12 张高清透明底角色 PNG
    ├── audio/bgm.mp3   # 无缝循环背景音乐
    ├── icon.png        # 站点图标
    └── preview.png     # 封面预览图
```
